import crypto from 'crypto';
import { Router } from 'express';
import { getDatabase } from './db.ts';
import {
  clearSessionCookie,
  hashPassword,
  optionalAuth,
  requireAuth,
  sanitizeUser,
  setSessionCookie,
  signSessionToken,
  verifyPassword,
  verifySameOriginForCookieMutation,
  type AuthenticatedRequest,
} from './auth.ts';
import {
  computeLevelFromXp,
  ensureUserProgress,
  getEffectiveCurrentStreak,
  getPreviousDateKey,
  getTodayDateKey,
  recordLearningActivityAndRewards,
  STREAK_MILESTONES,
} from './gamification.ts';
import { DEMO_USER_EMAIL, ensureDemoUser } from './seed.ts';
import type { PuzzleDoc, QuizAnswerReview, TopicSlug } from './types.ts';

function isPlainString(val: unknown, maxLen = 300): val is string {
  return typeof val === 'string' && val.trim().length > 0 && val.length <= maxLen;
}

function getDailyPuzzleForDate(puzzles: PuzzleDoc[], dateKey: string): PuzzleDoc | null {
  if (puzzles.length === 0) return null;
  let hash = 0;
  for (let i = 0; i < dateKey.length; i++) {
    hash = (hash * 31 + dateKey.charCodeAt(i)) >>> 0;
  }
  return puzzles[hash % puzzles.length];
}

function sanitizePuzzleForClient(p: PuzzleDoc) {
  return {
    id: p._id,
    topicSlug: p.topicSlug,
    title: p.title,
    type: p.type,
    difficulty: p.difficulty,
    points: p.points,
    prompt: p.prompt,
    hint: p.hint,
    interactiveData: p.interactiveData,
  };
}

function verifyPuzzleSubmission(puzzle: PuzzleDoc, answer: unknown): boolean {
  const sol = puzzle.solution;
  switch (puzzle.type) {
    case 'pattern':
    case 'logic': {
      if (typeof answer !== 'string' || typeof sol !== 'string') return false;
      return answer.trim().toLowerCase() === sol.trim().toLowerCase();
    }
    case 'word': {
      if (typeof answer !== 'string' || typeof sol !== 'string') return false;
      return answer.trim().toUpperCase() === sol.trim().toUpperCase();
    }
    case 'sequence': {
      if (!Array.isArray(answer) || !Array.isArray(sol)) return false;
      if (answer.length !== sol.length) return false;
      return sol.every((item, idx) => String(answer[idx]) === String(item));
    }
    case 'matching': {
      if (!answer || typeof answer !== 'object' || Array.isArray(answer)) return false;
      if (!sol || typeof sol !== 'object' || Array.isArray(sol)) return false;
      const expectedMap = sol as Record<string, string>;
      const submittedMap = answer as Record<string, unknown>;
      const keys = Object.keys(expectedMap);
      return keys.every(
        (k) => typeof submittedMap[k] === 'string' && submittedMap[k] === expectedMap[k],
      );
    }
    case 'discovery': {
      if (!sol || typeof sol !== 'object') return false;
      const rule = sol as Record<string, unknown>;
      if (rule.type === 'product_match' && Array.isArray(rule.keys) && typeof rule.target === 'number') {
        if (!answer || typeof answer !== 'object' || Array.isArray(answer)) return false;
        const obj = answer as Record<string, unknown>;
        const [k1, k2] = rule.keys as [string, string];
        const v1 = Number(obj[k1]);
        const v2 = Number(obj[k2]);
        return Number.isFinite(v1) && Number.isFinite(v2) && Math.abs(v1 * v2 - rule.target) < 0.001;
      }
      if (rule.type === 'ratio_match') {
        if (!answer || typeof answer !== 'object' || Array.isArray(answer)) return false;
        const obj = answer as Record<string, unknown>;
        const num = Number(obj[String(rule.numerator)]);
        const den = Number(obj[String(rule.denominator)]);
        if (!Number.isFinite(num) || !Number.isFinite(den) || den === 0) return false;
        return Math.abs(num / den - Number(rule.target)) < 0.001;
      }
      if (rule.type === 'binary_target') {
        if (!Array.isArray(answer)) return false;
        const weights = (puzzle.interactiveData.weights as number[]) || [32, 16, 8, 4, 2, 1];
        if (answer.length !== weights.length) return false;
        const sum = weights.reduce((acc, w, idx) => acc + (answer[idx] ? w : 0), 0);
        return sum === Number(rule.target);
      }
      if (rule.type === 'exact_object' && rule.expected && typeof rule.expected === 'object') {
        if (!answer || typeof answer !== 'object' || Array.isArray(answer)) return false;
        const expected = rule.expected as Record<string, number>;
        const obj = answer as Record<string, unknown>;
        return Object.entries(expected).every(([k, v]) => Number(obj[k]) === v);
      }
      return false;
    }
    default:
      return false;
  }
}

export function createApiRouter(): Router {
  const router = Router();

  router.get('/health', async (_req, res) => {
    const db = await getDatabase();
    res.json({ status: 'ok', storage: db.mode });
  });

  // ================= AUTH =================
  router.post('/auth/register', async (req, res) => {
    if (!verifySameOriginForCookieMutation(req)) {
      res.status(403).json({ error: 'Cross-origin request blocked.' });
      return;
    }
    const { name, email, password, gradeLevel } = req.body ?? {};
    if (!isPlainString(name, 80) || name.trim().length < 2) {
      res.status(400).json({ error: 'Please enter your name (at least 2 characters).' });
      return;
    }
    if (!isPlainString(email, 160) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'Password must be at least 8 characters long.' });
      return;
    }

    const db = await getDatabase();
    const normalizedEmail = email.trim().toLowerCase();
    const existing = await db.users.findOne({ email: normalizedEmail });
    if (existing) {
      res.status(409).json({ error: 'An account with that email already exists.' });
      return;
    }

    const userId = crypto.randomUUID();
    const userDoc = {
      _id: userId,
      name: name.trim(),
      email: normalizedEmail,
      passwordHash: hashPassword(password),
      role: 'student' as const,
      avatarColor: '#5B4FE9',
      bio: 'Exploring concepts through puzzles and daily practice.',
      gradeLevel: isPlainString(gradeLevel, 60) ? gradeLevel.trim() : 'Independent Learner',
      dailyGoalMinutes: 15,
      isDemo: false,
      createdAt: new Date().toISOString(),
    };
    await db.users.insertOne(userDoc);
    await ensureUserProgress(db, userId);

    const token = signSessionToken(userId);
    setSessionCookie(req, res, token);
    res.status(201).json({ user: sanitizeUser(userDoc), token });
  });

  router.post('/auth/login', async (req, res) => {
    if (!verifySameOriginForCookieMutation(req)) {
      res.status(403).json({ error: 'Cross-origin request blocked.' });
      return;
    }
    const { email, password } = req.body ?? {};
    if (!isPlainString(email, 160) || typeof password !== 'string' || password.length === 0) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const db = await getDatabase();
    const user = await db.users.findOne({ email: email.trim().toLowerCase() });
    if (!user || !verifyPassword(password, user.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    await ensureUserProgress(db, user._id);
    const token = signSessionToken(user._id);
    setSessionCookie(req, res, token);
    res.json({ user: sanitizeUser(user), token });
  });

  router.post('/auth/demo', async (req, res) => {
    if (!verifySameOriginForCookieMutation(req)) {
      res.status(403).json({ error: 'Cross-origin request blocked.' });
      return;
    }
    const db = await getDatabase();
    let demoUser = await db.users.findOne({ email: DEMO_USER_EMAIL });
    if (!demoUser) {
      demoUser = await ensureDemoUser(db);
    }
    await ensureUserProgress(db, demoUser._id);
    const token = signSessionToken(demoUser._id);
    setSessionCookie(req, res, token);
    res.json({ user: sanitizeUser(demoUser), token });
  });

  router.post('/auth/logout', (req, res) => {
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  router.get('/auth/me', optionalAuth, async (req: AuthenticatedRequest, res) => {
    if (!req.user) {
      res.json({ user: null, progress: null });
      return;
    }
    const db = await getDatabase();
    const progress = await ensureUserProgress(db, req.user._id);
    const todayKey = getTodayDateKey(req.query.dateKey);
    const effectiveStreak = getEffectiveCurrentStreak(progress, todayKey);
    const levelInfo = computeLevelFromXp(progress.xp);
    res.json({
      user: sanitizeUser(req.user),
      progress: {
        ...progress,
        currentStreak: effectiveStreak,
        levelInfo,
      },
    });
  });

  router.put('/profile', requireAuth, async (req: AuthenticatedRequest, res) => {
    const { name, bio, gradeLevel, dailyGoalMinutes, avatarColor } = req.body ?? {};
    const updates: Record<string, unknown> = {};

    if (name !== undefined) {
      if (!isPlainString(name, 80) || name.trim().length < 2) {
        res.status(400).json({ error: 'Name must be between 2 and 80 characters.' });
        return;
      }
      updates.name = name.trim();
    }
    if (bio !== undefined) {
      if (typeof bio !== 'string' || bio.length > 280) {
        res.status(400).json({ error: 'Bio must be under 280 characters.' });
        return;
      }
      updates.bio = bio.trim();
    }
    if (gradeLevel !== undefined) {
      if (typeof gradeLevel !== 'string' || gradeLevel.length > 60) {
        res.status(400).json({ error: 'Track / grade level must be under 60 characters.' });
        return;
      }
      updates.gradeLevel = gradeLevel.trim();
    }
    if (dailyGoalMinutes !== undefined) {
      const mins = Number(dailyGoalMinutes);
      if (!Number.isFinite(mins) || mins < 5 || mins > 180) {
        res.status(400).json({ error: 'Daily goal must be between 5 and 180 minutes.' });
        return;
      }
      updates.dailyGoalMinutes = Math.round(mins);
    }
    if (avatarColor !== undefined) {
      const allowedColors = ['#5B4FE9', '#0284C7', '#EA580C', '#059669', '#7C3AED', '#0F172A'];
      if (typeof avatarColor !== 'string' || !allowedColors.includes(avatarColor)) {
        res.status(400).json({ error: 'Invalid avatar color choice.' });
        return;
      }
      updates.avatarColor = avatarColor;
    }

    const db = await getDatabase();
    await db.users.updateOne({ _id: req.user!._id }, { $set: updates });
    const updated = await db.users.findOne({ _id: req.user!._id });
    res.json({ user: updated ? sanitizeUser(updated) : null });
  });

  // ================= TOPICS =================
  router.get('/topics', optionalAuth, async (req: AuthenticatedRequest, res) => {
    const db = await getDatabase();
    const [topics, puzzles, questions] = await Promise.all([
      db.topics.find(),
      db.puzzles.find(),
      db.quizQuestions.find(),
    ]);

    const solvedPuzzleIds = new Set<string>();
    const quizAttemptsByTopic = new Map<string, number[]>();

    if (req.user) {
      const [pAttempts, qAttempts] = await Promise.all([
        db.puzzleAttempts.find({ userId: req.user._id, solved: true }),
        db.quizAttempts.find({ userId: req.user._id }),
      ]);
      for (const a of pAttempts) solvedPuzzleIds.add(a.puzzleId);
      for (const q of qAttempts) {
        const list = quizAttemptsByTopic.get(q.topicSlug) ?? [];
        list.push(q.scorePercent);
        quizAttemptsByTopic.set(q.topicSlug, list);
      }
    }

    const sorted = [...topics].sort((a, b) => a.order - b.order);
    const enriched = sorted.map((t) => {
      const topicPuzzles = puzzles.filter((p) => p.topicSlug === t.slug);
      const topicQuestions = questions.filter((q) => q.topicSlug === t.slug);
      const solvedCount = topicPuzzles.filter((p) => solvedPuzzleIds.has(p._id)).length;
      const quizScores = quizAttemptsByTopic.get(t.slug) ?? [];
      const bestQuizScore = quizScores.length > 0 ? Math.max(...quizScores) : null;

      return {
        id: t._id,
        slug: t.slug,
        title: t.title,
        tagline: t.tagline,
        description: t.description,
        accentColor: t.accentColor,
        imageUrl: t.imageUrl,
        totalPuzzles: topicPuzzles.length,
        solvedPuzzles: solvedCount,
        totalQuestions: topicQuestions.length,
        quizzesTaken: quizScores.length,
        bestQuizScore,
      };
    });

    res.json({ topics: enriched });
  });

  // ================= PUZZLES =================
  router.get('/puzzles', optionalAuth, async (req: AuthenticatedRequest, res) => {
    const db = await getDatabase();
    const topic = typeof req.query.topic === 'string' ? req.query.topic : '';
    const type = typeof req.query.type === 'string' ? req.query.type : '';
    const difficulty = typeof req.query.difficulty === 'string' ? req.query.difficulty : '';

    const allPuzzles = await db.puzzles.find();
    const filtered = allPuzzles.filter((p) => {
      if (topic && topic !== 'all' && p.topicSlug !== topic) return false;
      if (type && type !== 'all' && p.type !== type) return false;
      if (difficulty && difficulty !== 'all' && p.difficulty !== difficulty) return false;
      return true;
    });

    const attemptsByPuzzle = new Map<string, { solved: boolean; attemptsCount: number; explanation?: string }>();
    if (req.user) {
      const attempts = await db.puzzleAttempts.find({ userId: req.user._id });
      for (const a of attempts) {
        const prev = attemptsByPuzzle.get(a.puzzleId);
        if (!prev) {
          attemptsByPuzzle.set(a.puzzleId, {
            solved: a.solved,
            attemptsCount: a.attemptsCount,
          });
        } else {
          attemptsByPuzzle.set(a.puzzleId, {
            solved: prev.solved || a.solved,
            attemptsCount: Math.max(prev.attemptsCount, a.attemptsCount),
          });
        }
      }
    }

    res.json({
      puzzles: filtered.map((p) => {
        const status = attemptsByPuzzle.get(p._id);
        return {
          ...sanitizePuzzleForClient(p),
          solved: status?.solved ?? false,
          attemptsCount: status?.attemptsCount ?? 0,
          explanation: status?.solved ? p.explanation : undefined,
        };
      }),
    });
  });

  router.post('/puzzles/:id/attempt', requireAuth, async (req: AuthenticatedRequest, res) => {
    const puzzleId = String(req.params.id || '');
    const { answer, usedHint, dateKey: clientDateKey, isDailyChallenge } = req.body ?? {};
    const db = await getDatabase();
    const puzzle = await db.puzzles.findOne({ _id: puzzleId });
    if (!puzzle) {
      res.status(404).json({ error: 'Puzzle not found.' });
      return;
    }

    const userId = req.user!._id;
    const dateKey = getTodayDateKey(clientDateKey);
    const existingAttempt = await db.puzzleAttempts.findOne({ userId, puzzleId });
    const wasAlreadySolved = existingAttempt?.solved ?? false;
    const isCorrect = verifyPuzzleSubmission(puzzle, answer);

    const newAttemptsCount = (existingAttempt?.attemptsCount ?? 0) + 1;

    if (!isCorrect) {
      if (existingAttempt) {
        await db.puzzleAttempts.updateOne(
          { _id: existingAttempt._id },
          {
            $set: {
              attemptsCount: newAttemptsCount,
              usedHint: existingAttempt.usedHint || Boolean(usedHint),
              submittedAnswer: answer,
            },
          },
        );
      } else {
        await db.puzzleAttempts.insertOne({
          _id: crypto.randomUUID(),
          userId,
          puzzleId,
          topicSlug: puzzle.topicSlug,
          puzzleType: puzzle.type,
          difficulty: puzzle.difficulty,
          attemptsCount: 1,
          solved: false,
          usedHint: Boolean(usedHint),
          pointsEarned: 0,
          submittedAnswer: answer,
          completedAt: new Date().toISOString(),
          dateKey,
        });
      }

      res.json({
        correct: false,
        attemptsCount: newAttemptsCount,
        pointsAwarded: 0,
        message: 'Not quite there yet — inspect the clues or try a hint and experiment again.',
        hint: puzzle.hint,
      });
      return;
    }

    // Correct solution!
    const allPuzzles = await db.puzzles.find();
    const dailyPuzzle = getDailyPuzzleForDate(allPuzzles, dateKey);
    const solvedTodayDaily = Boolean(isDailyChallenge) || dailyPuzzle?._id === puzzle._id;

    let pointsToAward = 0;
    if (!wasAlreadySolved) {
      const hintAdjusted = usedHint ? Math.max(15, Math.round(puzzle.points * 0.85)) : puzzle.points;
      const dailyBonus = solvedTodayDaily ? 35 : 0;
      pointsToAward = hintAdjusted + dailyBonus;
    }

    if (existingAttempt) {
      await db.puzzleAttempts.updateOne(
        { _id: existingAttempt._id },
        {
          $set: {
            attemptsCount: newAttemptsCount,
            solved: true,
            usedHint: existingAttempt.usedHint || Boolean(usedHint),
            pointsEarned: Math.max(existingAttempt.pointsEarned, pointsToAward),
            submittedAnswer: answer,
            completedAt: new Date().toISOString(),
            dateKey,
          },
        },
      );
    } else {
      await db.puzzleAttempts.insertOne({
        _id: crypto.randomUUID(),
        userId,
        puzzleId,
        topicSlug: puzzle.topicSlug,
        puzzleType: puzzle.type,
        difficulty: puzzle.difficulty,
        attemptsCount: 1,
        solved: true,
        usedHint: Boolean(usedHint),
        pointsEarned: pointsToAward,
        submittedAnswer: answer,
        completedAt: new Date().toISOString(),
        dateKey,
      });
    }

    if (wasAlreadySolved) {
      const progress = await ensureUserProgress(db, userId);
      res.json({
        correct: true,
        alreadySolved: true,
        attemptsCount: newAttemptsCount,
        pointsAwarded: 0,
        explanation: puzzle.explanation,
        unlockedAchievements: [],
        newStreakMilestones: [],
        progress: {
          ...progress,
          currentStreak: getEffectiveCurrentStreak(progress, dateKey),
          levelInfo: computeLevelFromXp(progress.xp),
        },
      });
      return;
    }

    const rewardResult = await recordLearningActivityAndRewards(db, {
      userId,
      dateKey,
      kind: 'puzzle',
      title: puzzle.title,
      topicSlug: puzzle.topicSlug,
      basePoints: pointsToAward,
      minutesLearned: puzzle.difficulty === 'hard' ? 8 : puzzle.difficulty === 'medium' ? 5 : 3,
      isPatternPuzzle: puzzle.type === 'pattern',
      isDailyChallenge: solvedTodayDaily,
    });

    res.json({
      correct: true,
      alreadySolved: false,
      attemptsCount: newAttemptsCount,
      pointsAwarded: rewardResult.totalXpAwarded,
      basePoints: pointsToAward,
      explanation: puzzle.explanation,
      unlockedAchievements: rewardResult.unlockedAchievements,
      newStreakMilestones: rewardResult.newStreakMilestones,
      streakUpdated: rewardResult.streakUpdated,
      progress: {
        ...rewardResult.progress,
        levelInfo: computeLevelFromXp(rewardResult.progress.xp),
      },
    });
  });

  // ================= QUIZZES =================
  router.get('/quizzes', async (req, res) => {
    const db = await getDatabase();
    const topic = typeof req.query.topic === 'string' ? req.query.topic : 'all';
    const difficulty = typeof req.query.difficulty === 'string' ? req.query.difficulty : 'all';
    const limitRaw = Number(req.query.limit || 5);
    const limit = Number.isFinite(limitRaw) ? Math.min(20, Math.max(1, Math.round(limitRaw))) : 5;

    const allQuestions = await db.quizQuestions.find();
    let filtered = allQuestions.filter((q) => {
      if (topic !== 'all' && q.topicSlug !== topic) return false;
      if (difficulty !== 'all' && q.difficulty !== difficulty) return false;
      return true;
    });

    // Deterministic-friendly shuffle so repeated quizzes feel fresh
    filtered = [...filtered].sort(() => Math.random() - 0.5).slice(0, limit);

    res.json({
      questions: filtered.map((q) => ({
        id: q._id,
        topicSlug: q.topicSlug,
        questionType: q.questionType,
        difficulty: q.difficulty,
        prompt: q.prompt,
        options: q.options ?? [],
        points: q.points,
      })),
    });
  });

  router.post('/quizzes/check-question', async (req, res) => {
    const { questionId, answer } = req.body ?? {};
    if (typeof questionId !== 'string' || typeof answer !== 'string') {
      res.status(400).json({ error: 'Question ID and answer are required.' });
      return;
    }
    const db = await getDatabase();
    const q = await db.quizQuestions.findOne({ _id: questionId });
    if (!q) {
      res.status(404).json({ error: 'Question not found.' });
      return;
    }
    const isCorrect = answer.trim().toLowerCase() === q.correctAnswer.trim().toLowerCase();
    res.json({
      isCorrect,
      correctAnswer: q.correctAnswer,
      explanation: q.explanation,
    });
  });

  router.post('/quizzes/submit', requireAuth, async (req: AuthenticatedRequest, res) => {
    const {
      topicSlug = 'mixed',
      difficulty = 'all',
      answers,
      timeSpentSeconds = 0,
      timedMode = false,
      dateKey: clientDateKey,
    } = req.body ?? {};

    if (!Array.isArray(answers) || answers.length === 0 || answers.length > 30) {
      res.status(400).json({ error: 'Please submit at least one quiz answer.' });
      return;
    }

    const db = await getDatabase();
    const allQuestions = await db.quizQuestions.find();
    const questionMap = new Map(allQuestions.map((q) => [q._id, q]));

    const reviews: QuizAnswerReview[] = [];
    let correctCount = 0;
    let earnedQuestionPoints = 0;

    for (const item of answers) {
      if (!item || typeof item !== 'object') continue;
      const qId = String((item as Record<string, unknown>).questionId || '');
      const userAnswerRaw = String((item as Record<string, unknown>).answer ?? '').trim();
      const q = questionMap.get(qId);
      if (!q) continue;

      const isCorrect = userAnswerRaw.toLowerCase() === q.correctAnswer.trim().toLowerCase();
      if (isCorrect) {
        correctCount += 1;
        earnedQuestionPoints += q.points;
      }

      reviews.push({
        questionId: q._id,
        prompt: q.prompt,
        questionType: q.questionType,
        userAnswer: userAnswerRaw || '(No answer)',
        correctAnswer: q.correctAnswer,
        isCorrect,
        explanation: q.explanation,
      });
    }

    if (reviews.length === 0) {
      res.status(400).json({ error: 'No valid quiz questions matched your submission.' });
      return;
    }

    const totalQuestions = reviews.length;
    const scorePercent = Math.round((correctCount / totalQuestions) * 100);
    const speedBonus = timedMode && scorePercent >= 60 ? 20 : 0;
    const participationPoints = Math.max(15, earnedQuestionPoints + speedBonus);
    const dateKey = getTodayDateKey(clientDateKey);
    const safeTopic = (typeof topicSlug === 'string' ? topicSlug : 'mixed') as TopicSlug | 'mixed';
    const safeDiff = (['easy', 'medium', 'hard'].includes(String(difficulty))
      ? difficulty
      : 'all') as 'easy' | 'medium' | 'hard' | 'all';

    const attemptDoc = {
      _id: crypto.randomUUID(),
      userId: req.user!._id,
      topicSlug: safeTopic,
      difficulty: safeDiff,
      totalQuestions,
      correctCount,
      scorePercent,
      pointsEarned: participationPoints,
      timeSpentSeconds: Math.max(1, Math.round(Number(timeSpentSeconds) || 0)),
      timedMode: Boolean(timedMode),
      answers: reviews,
      completedAt: new Date().toISOString(),
      dateKey,
    };
    await db.quizAttempts.insertOne(attemptDoc);

    const topicLabel =
      safeTopic === 'mixed'
        ? 'Mixed Topics'
        : safeTopic
            .split('-')
            .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
            .join(' ');

    const rewardResult = await recordLearningActivityAndRewards(db, {
      userId: req.user!._id,
      dateKey,
      kind: 'quiz',
      title: `${topicLabel} Quiz (${scorePercent}%)`,
      topicSlug: safeTopic === 'mixed' ? undefined : safeTopic,
      basePoints: participationPoints,
      minutesLearned: Math.max(2, Math.round(attemptDoc.timeSpentSeconds / 60)),
      isPerfectQuiz: scorePercent === 100 && totalQuestions >= 3,
    });

    res.json({
      attemptId: attemptDoc._id,
      totalQuestions,
      correctCount,
      scorePercent,
      pointsAwarded: rewardResult.totalXpAwarded,
      basePoints: participationPoints,
      timeSpentSeconds: attemptDoc.timeSpentSeconds,
      reviews,
      unlockedAchievements: rewardResult.unlockedAchievements,
      newStreakMilestones: rewardResult.newStreakMilestones,
      streakUpdated: rewardResult.streakUpdated,
      progress: {
        ...rewardResult.progress,
        levelInfo: computeLevelFromXp(rewardResult.progress.xp),
      },
    });
  });

  // ================= DASHBOARD =================
  router.get('/dashboard', requireAuth, async (req: AuthenticatedRequest, res) => {
    const db = await getDatabase();
    const userId = req.user!._id;
    const todayKey = getTodayDateKey(req.query.dateKey);

    const [
      progress,
      topics,
      allPuzzles,
      puzzleAttempts,
      quizAttempts,
      dailyDocs,
      achievements,
      userAchievements,
    ] = await Promise.all([
      ensureUserProgress(db, userId),
      db.topics.find(),
      db.puzzles.find(),
      db.puzzleAttempts.find({ userId }),
      db.quizAttempts.find({ userId }),
      db.dailyActivity.find({ userId }),
      db.achievements.find(),
      db.userAchievements.find({ userId }),
    ]);

    const solvedIds = new Set(puzzleAttempts.filter((a) => a.solved).map((a) => a.puzzleId));
    const effectiveStreak = getEffectiveCurrentStreak(progress, todayKey);
    const levelInfo = computeLevelFromXp(progress.xp);

    // Daily Challenge puzzle
    const dailyPuzzle = getDailyPuzzleForDate(allPuzzles, todayKey);
    const todayDoc = dailyDocs.find((d) => d.dateKey === todayKey);

    // Continue learning: pick up to 3 unsolved puzzles across different categories
    const continuePuzzles: Array<ReturnType<typeof sanitizePuzzleForClient>> = [];
    const seenTopics = new Set<string>();
    for (const p of allPuzzles) {
      if (!solvedIds.has(p._id) && !seenTopics.has(p.topicSlug)) {
        seenTopics.add(p.topicSlug);
        continuePuzzles.push(sanitizePuzzleForClient(p));
        if (continuePuzzles.length === 3) break;
      }
    }
    if (continuePuzzles.length < 3) {
      for (const p of allPuzzles) {
        if (!solvedIds.has(p._id) && !continuePuzzles.some((c) => c.id === p._id)) {
          continuePuzzles.push(sanitizePuzzleForClient(p));
          if (continuePuzzles.length === 3) break;
        }
      }
    }

    // Recent activities compiled from dailyDocs sorted descending
    const recentActivities = dailyDocs
      .flatMap((d) => d.activities || [])
      .sort((a, b) => (a.timestamp < b.timestamp ? 1 : -1))
      .slice(0, 8);

    // 14-day calendar strip
    const dailyMap = new Map(dailyDocs.map((d) => [d.dateKey, d]));
    const streakCalendar: Array<{
      dateKey: string;
      active: boolean;
      pointsEarned: number;
      puzzlesSolved: number;
      quizzesTaken: number;
    }> = [];
    for (let i = 13; i >= 0; i--) {
      const k = getPreviousDateKey(todayKey, i);
      const doc = dailyMap.get(k);
      streakCalendar.push({
        dateKey: k,
        active: Boolean(doc && (doc.puzzlesSolved > 0 || doc.quizzesTaken > 0)),
        pointsEarned: doc?.pointsEarned ?? 0,
        puzzlesSolved: doc?.puzzlesSolved ?? 0,
        quizzesTaken: doc?.quizzesTaken ?? 0,
      });
    }

    const unlockedMap = new Map(userAchievements.map((u) => [u.achievementSlug, u.unlockedAt]));
    const unlockedBadges = achievements
      .filter((a) => unlockedMap.has(a.slug))
      .map((a) => ({
        ...a,
        id: a._id,
        unlockedAt: unlockedMap.get(a.slug),
      }));

    const overallCompletionPercent =
      allPuzzles.length > 0 ? Math.round((solvedIds.size / allPuzzles.length) * 100) : 0;

    res.json({
      progress: {
        ...progress,
        currentStreak: effectiveStreak,
        levelInfo,
        overallCompletionPercent,
        totalAvailablePuzzles: allPuzzles.length,
        totalQuizAttempts: quizAttempts.length,
      },
      dailyChallenge: dailyPuzzle
        ? {
            puzzle: sanitizePuzzleForClient(dailyPuzzle),
            solved: solvedIds.has(dailyPuzzle._id),
            dailyBonusXp: 35,
            completedToday: Boolean(todayDoc?.dailyChallengeCompleted),
          }
        : null,
      continueLearning: continuePuzzles,
      recentActivities,
      streakCalendar,
      unlockedBadges,
      topicsCount: topics.length,
    });
  });

  // ================= DAILY CHALLENGES =================
  router.get('/daily-challenge', requireAuth, async (req: AuthenticatedRequest, res) => {
    const db = await getDatabase();
    const userId = req.user!._id;
    const todayKey = getTodayDateKey(req.query.dateKey);

    const [progress, allPuzzles, puzzleAttempts, dailyDocs] = await Promise.all([
      ensureUserProgress(db, userId),
      db.puzzles.find(),
      db.puzzleAttempts.find({ userId, solved: true }),
      db.dailyActivity.find({ userId }),
    ]);

    const solvedIds = new Set(puzzleAttempts.map((a) => a.puzzleId));
    const dailyPuzzle = getDailyPuzzleForDate(allPuzzles, todayKey);
    const todayDoc = dailyDocs.find((d) => d.dateKey === todayKey);

    // Weekly challenge: activities in the past 7 days
    let weeklyActivitiesCount = 0;
    const dailyMap = new Map(dailyDocs.map((d) => [d.dateKey, d]));
    for (let i = 0; i < 7; i++) {
      const k = getPreviousDateKey(todayKey, i);
      const doc = dailyMap.get(k);
      if (doc) {
        weeklyActivitiesCount += doc.puzzlesSolved + doc.quizzesTaken;
      }
    }

    // 30-day calendar
    const calendar30: Array<{
      dateKey: string;
      active: boolean;
      pointsEarned: number;
      puzzlesSolved: number;
      quizzesTaken: number;
    }> = [];
    for (let i = 29; i >= 0; i--) {
      const k = getPreviousDateKey(todayKey, i);
      const doc = dailyMap.get(k);
      calendar30.push({
        dateKey: k,
        active: Boolean(doc && (doc.puzzlesSolved > 0 || doc.quizzesTaken > 0)),
        pointsEarned: doc?.pointsEarned ?? 0,
        puzzlesSolved: doc?.puzzlesSolved ?? 0,
        quizzesTaken: doc?.quizzesTaken ?? 0,
      });
    }

    const effectiveStreak = getEffectiveCurrentStreak(progress, todayKey);

    res.json({
      dateKey: todayKey,
      dailyPuzzle: dailyPuzzle
        ? {
            ...sanitizePuzzleForClient(dailyPuzzle),
            solved: solvedIds.has(dailyPuzzle._id),
            explanation: solvedIds.has(dailyPuzzle._id) ? dailyPuzzle.explanation : undefined,
          }
        : null,
      dailyBonusXp: 35,
      completedToday: Boolean(todayDoc?.dailyChallengeCompleted),
      streak: {
        current: effectiveStreak,
        longest: progress.longestStreak,
        milestones: STREAK_MILESTONES.map((m) => ({
          ...m,
          achieved: progress.longestStreak >= m.days,
          claimed: (progress.streakMilestonesClaimed || []).includes(m.days),
        })),
      },
      weeklyChallenge: {
        completed: weeklyActivitiesCount,
        target: progress.weeklyChallengeTarget || 5,
        bonusXp: 120,
      },
      calendar30,
    });
  });

  // ================= ACHIEVEMENTS =================
  router.get('/achievements', requireAuth, async (req: AuthenticatedRequest, res) => {
    const db = await getDatabase();
    const userId = req.user!._id;
    const todayKey = getTodayDateKey(req.query.dateKey);

    const [progress, achievements, userAchievements, solvedPuzzles, dailyDocs] = await Promise.all([
      ensureUserProgress(db, userId),
      db.achievements.find(),
      db.userAchievements.find({ userId }),
      db.puzzleAttempts.find({ userId, solved: true }),
      db.dailyActivity.find({ userId }),
    ]);

    const unlockedMap = new Map(userAchievements.map((u) => [u.achievementSlug, u.unlockedAt]));
    const distinctTopics = new Set(solvedPuzzles.map((p) => p.topicSlug)).size;
    const anyDaily = dailyDocs.some((d) => d.dailyChallengeCompleted);

    const items = achievements.map((a) => {
      let currentValue = 0;
      switch (a.criteriaType) {
        case 'puzzles_completed':
          currentValue = progress.puzzlesCompleted;
          break;
        case 'pattern_puzzles':
          currentValue = progress.patternPuzzlesCompleted;
          break;
        case 'quizzes_completed':
          currentValue = progress.quizzesCompleted;
          break;
        case 'perfect_quiz':
          currentValue = progress.perfectQuizzes;
          break;
        case 'streak_days':
          currentValue = progress.longestStreak;
          break;
        case 'topics_explored':
          currentValue = distinctTopics;
          break;
        case 'daily_challenge':
          currentValue = anyDaily ? 1 : 0;
          break;
      }

      const unlockedAt = unlockedMap.get(a.slug) ?? null;
      return {
        id: a._id,
        slug: a.slug,
        title: a.title,
        description: a.description,
        category: a.category,
        icon: a.icon,
        xpBonus: a.xpBonus,
        target: a.criteriaTarget,
        currentValue: Math.min(a.criteriaTarget, currentValue),
        unlocked: Boolean(unlockedAt),
        unlockedAt,
      };
    });

    res.json({
      levelInfo: computeLevelFromXp(progress.xp),
      xp: progress.xp,
      totalPoints: progress.totalPoints,
      currentStreak: getEffectiveCurrentStreak(progress, todayKey),
      achievements: items,
    });
  });

  // ================= ANALYTICS =================
  router.get('/analytics', requireAuth, async (req: AuthenticatedRequest, res) => {
    const db = await getDatabase();
    const userId = req.user!._id;
    const todayKey = getTodayDateKey(req.query.dateKey);

    const [progress, topics, allPuzzles, puzzleAttempts, quizAttempts, dailyDocs] = await Promise.all([
      ensureUserProgress(db, userId),
      db.topics.find(),
      db.puzzles.find(),
      db.puzzleAttempts.find({ userId }),
      db.quizAttempts.find({ userId }),
      db.dailyActivity.find({ userId }),
    ]);

    const dailyMap = new Map(dailyDocs.map((d) => [d.dateKey, d]));

    // 7-day weekly activity chart
    const weeklySeries: Array<{
      dateKey: string;
      label: string;
      puzzles: number;
      quizzes: number;
      points: number;
      minutes: number;
    }> = [];
    for (let i = 6; i >= 0; i--) {
      const k = getPreviousDateKey(todayKey, i);
      const doc = dailyMap.get(k);
      const dt = new Date(`${k}T12:00:00Z`);
      const label = dt.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' });
      weeklySeries.push({
        dateKey: k,
        label,
        puzzles: doc?.puzzlesSolved ?? 0,
        quizzes: doc?.quizzesTaken ?? 0,
        points: doc?.pointsEarned ?? 0,
        minutes: doc?.minutesLearned ?? 0,
      });
    }

    // 14-day XP trend
    const dailyTrend14: Array<{
      dateKey: string;
      shortDate: string;
      points: number;
      activities: number;
    }> = [];
    for (let i = 13; i >= 0; i--) {
      const k = getPreviousDateKey(todayKey, i);
      const doc = dailyMap.get(k);
      dailyTrend14.push({
        dateKey: k,
        shortDate: k.slice(5),
        points: doc?.pointsEarned ?? 0,
        activities: (doc?.puzzlesSolved ?? 0) + (doc?.quizzesTaken ?? 0),
      });
    }

    // Category-wise performance
    const solvedIds = new Set(puzzleAttempts.filter((a) => a.solved).map((a) => a.puzzleId));
    const categoryPerformance = [...topics]
      .sort((a, b) => a.order - b.order)
      .map((t) => {
        const catPuzzles = allPuzzles.filter((p) => p.topicSlug === t.slug);
        const solvedCount = catPuzzles.filter((p) => solvedIds.has(p._id)).length;
        const catQuizzes = quizAttempts.filter((q) => q.topicSlug === t.slug);
        const avgQuizScore =
          catQuizzes.length > 0
            ? Math.round(catQuizzes.reduce((acc, q) => acc + q.scorePercent, 0) / catQuizzes.length)
            : 0;
        const puzzleCompletion =
          catPuzzles.length > 0 ? Math.round((solvedCount / catPuzzles.length) * 100) : 0;

        return {
          slug: t.slug,
          category: t.title,
          solvedPuzzles: solvedCount,
          totalPuzzles: catPuzzles.length,
          puzzleCompletion,
          avgQuizScore,
          quizzesTaken: catQuizzes.length,
        };
      });

    // Puzzle type breakdown
    const typeCounts: Record<string, { type: string; solved: number; total: number }> = {};
    for (const p of allPuzzles) {
      if (!typeCounts[p.type]) {
        typeCounts[p.type] = { type: p.type, solved: 0, total: 0 };
      }
      typeCounts[p.type].total += 1;
      if (solvedIds.has(p._id)) typeCounts[p.type].solved += 1;
    }

    // Quiz score history (most recent 10)
    const quizHistory = [...quizAttempts]
      .sort((a, b) => (a.completedAt > b.completedAt ? 1 : -1))
      .slice(-10)
      .map((q, idx) => ({
        index: `#${idx + 1}`,
        dateKey: q.dateKey,
        topic: q.topicSlug,
        scorePercent: q.scorePercent,
        pointsEarned: q.pointsEarned,
      }));

    const avgScoreAll =
      quizAttempts.length > 0
        ? Math.round(
            quizAttempts.reduce((acc, q) => acc + q.scorePercent, 0) / quizAttempts.length,
          )
        : 0;

    res.json({
      summary: {
        totalPoints: progress.totalPoints,
        xp: progress.xp,
        level: computeLevelFromXp(progress.xp).level,
        currentStreak: getEffectiveCurrentStreak(progress, todayKey),
        longestStreak: progress.longestStreak,
        puzzlesSolved: progress.puzzlesCompleted,
        totalPuzzles: allPuzzles.length,
        quizzesTaken: quizAttempts.length,
        avgQuizScore: avgScoreAll,
        totalMinutesLearned: dailyDocs.reduce((acc, d) => acc + d.minutesLearned, 0),
      },
      weeklySeries,
      dailyTrend14,
      categoryPerformance,
      puzzleTypeBreakdown: Object.values(typeCounts),
      quizHistory,
    });
  });

  return router;
}
