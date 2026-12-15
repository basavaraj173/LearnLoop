import crypto from 'crypto';
import type { DatabaseCollections } from './db.ts';
import type { AchievementDoc, DailyActivityDoc, UserProgressDoc } from './types.ts';

export const STREAK_MILESTONES: Array<{ days: number; bonusXp: number; title: string }> = [
  { days: 3, bonusXp: 75, title: '3-Day Spark' },
  { days: 7, bonusXp: 200, title: '7-Day Consistent Learner' },
  { days: 14, bonusXp: 400, title: '14-Day Deep Explorer' },
  { days: 30, bonusXp: 1000, title: '30-Day Mastery Loop' },
];

export function getTodayDateKey(clientDateKey?: unknown): string {
  if (typeof clientDateKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(clientDateKey)) {
    // Allow reasonable client local date within +/- 1 day of UTC to respect timezones
    const parsed = new Date(`${clientDateKey}T12:00:00Z`);
    if (!Number.isNaN(parsed.getTime())) {
      const diffMs = Math.abs(parsed.getTime() - Date.now());
      if (diffMs <= 36 * 60 * 60 * 1000) {
        return clientDateKey;
      }
    }
  }
  return new Date().toISOString().slice(0, 10);
}

export function getPreviousDateKey(dateKey: string, daysBack = 1): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() - daysBack);
  return dt.toISOString().slice(0, 10);
}

export function computeLevelFromXp(xp: number): {
  level: number;
  currentLevelXp: number;
  nextLevelXp: number;
  progressPercent: number;
} {
  const safeXp = Math.max(0, Math.floor(xp));
  const level = Math.floor(Math.sqrt(safeXp / 100)) + 1;
  const currentLevelMin = (level - 1) * (level - 1) * 100;
  const nextLevelMin = level * level * 100;
  const span = Math.max(1, nextLevelMin - currentLevelMin);
  const progressPercent = Math.min(100, Math.round(((safeXp - currentLevelMin) / span) * 100));
  return {
    level,
    currentLevelXp: safeXp - currentLevelMin,
    nextLevelXp: nextLevelMin - currentLevelMin,
    progressPercent,
  };
}

export function getEffectiveCurrentStreak(progress: UserProgressDoc, todayKey: string): number {
  if (!progress.lastActiveDate) return 0;
  const yesterdayKey = getPreviousDateKey(todayKey, 1);
  if (progress.lastActiveDate === todayKey || progress.lastActiveDate === yesterdayKey) {
    return progress.currentStreak;
  }
  return 0;
}

export interface ActivityRewardResult {
  progress: UserProgressDoc;
  unlockedAchievements: AchievementDoc[];
  newStreakMilestones: Array<{ days: number; bonusXp: number; title: string }>;
  streakUpdated: boolean;
  totalXpAwarded: number;
}

export async function ensureUserProgress(db: DatabaseCollections, userId: string): Promise<UserProgressDoc> {
  const existing = await db.userProgress.findOne({ userId });
  if (existing) return existing;

  const created: UserProgressDoc = {
    _id: crypto.randomUUID(),
    userId,
    totalPoints: 0,
    xp: 0,
    level: 1,
    currentStreak: 0,
    longestStreak: 0,
    lastActiveDate: null,
    puzzlesCompleted: 0,
    quizzesCompleted: 0,
    perfectQuizzes: 0,
    patternPuzzlesCompleted: 0,
    streakMilestonesClaimed: [],
    weeklyChallengeTarget: 5,
    updatedAt: new Date().toISOString(),
  };
  await db.userProgress.insertOne(created);
  return created;
}

export async function recordLearningActivityAndRewards(
  db: DatabaseCollections,
  params: {
    userId: string;
    dateKey: string;
    kind: 'puzzle' | 'quiz';
    title: string;
    topicSlug?: string;
    basePoints: number;
    minutesLearned: number;
    isPatternPuzzle?: boolean;
    isPerfectQuiz?: boolean;
    isDailyChallenge?: boolean;
  },
): Promise<ActivityRewardResult> {
  const progress = await ensureUserProgress(db, params.userId);
  const yesterdayKey = getPreviousDateKey(params.dateKey, 1);

  let streakUpdated = false;
  let newStreak = progress.currentStreak;
  if (progress.lastActiveDate === params.dateKey) {
    // Already active today; preserve streak without resetting or double counting
    newStreak = Math.max(1, progress.currentStreak);
  } else if (progress.lastActiveDate === yesterdayKey) {
    newStreak = progress.currentStreak + 1;
    streakUpdated = true;
  } else {
    // Either first day or missed a day; reset currentStreak to 1, keep all points/badges
    newStreak = 1;
    streakUpdated = true;
  }

  const longestStreak = Math.max(progress.longestStreak, newStreak);
  const claimedSet = new Set(progress.streakMilestonesClaimed || []);
  const newStreakMilestones: Array<{ days: number; bonusXp: number; title: string }> = [];
  let milestoneBonusXp = 0;

  for (const m of STREAK_MILESTONES) {
    if (newStreak >= m.days && !claimedSet.has(m.days)) {
      claimedSet.add(m.days);
      newStreakMilestones.push(m);
      milestoneBonusXp += m.bonusXp;
    }
  }

  const puzzlesCompleted = progress.puzzlesCompleted + (params.kind === 'puzzle' ? 1 : 0);
  const quizzesCompleted = progress.quizzesCompleted + (params.kind === 'quiz' ? 1 : 0);
  const perfectQuizzes = progress.perfectQuizzes + (params.isPerfectQuiz ? 1 : 0);
  const patternPuzzlesCompleted =
    progress.patternPuzzlesCompleted + (params.isPatternPuzzle ? 1 : 0);

  let totalXpAwarded = params.basePoints + milestoneBonusXp;
  let newXp = progress.xp + totalXpAwarded;
  let newPoints = progress.totalPoints + params.basePoints + milestoneBonusXp;

  // Update daily activity log
  let dailyDoc = await db.dailyActivity.findOne({
    userId: params.userId,
    dateKey: params.dateKey,
  });

  const entryId = crypto.randomUUID();
  const timestamp = new Date().toISOString();
  const newLogEntry = {
    id: entryId,
    kind: params.kind,
    title: params.title,
    topicSlug: params.topicSlug,
    points: params.basePoints,
    timestamp,
  };

  if (!dailyDoc) {
    dailyDoc = {
      _id: crypto.randomUUID(),
      userId: params.userId,
      dateKey: params.dateKey,
      puzzlesSolved: params.kind === 'puzzle' ? 1 : 0,
      quizzesTaken: params.kind === 'quiz' ? 1 : 0,
      pointsEarned: params.basePoints + milestoneBonusXp,
      minutesLearned: params.minutesLearned,
      dailyChallengeCompleted: Boolean(params.isDailyChallenge),
      activities: [newLogEntry],
    };
    await db.dailyActivity.insertOne(dailyDoc);
  } else {
    const updatedActivities = [newLogEntry, ...(dailyDoc.activities || [])].slice(0, 20);
    await db.dailyActivity.updateOne(
      { _id: dailyDoc._id },
      {
        $set: {
          puzzlesSolved: dailyDoc.puzzlesSolved + (params.kind === 'puzzle' ? 1 : 0),
          quizzesTaken: dailyDoc.quizzesTaken + (params.kind === 'quiz' ? 1 : 0),
          pointsEarned: dailyDoc.pointsEarned + params.basePoints + milestoneBonusXp,
          minutesLearned: dailyDoc.minutesLearned + params.minutesLearned,
          dailyChallengeCompleted:
            dailyDoc.dailyChallengeCompleted || Boolean(params.isDailyChallenge),
          activities: updatedActivities,
        },
      },
    );
  }

  // Evaluate achievements
  const [allAchievements, existingUserBadges, solvedPuzzleAttempts, allDailyDocs] = await Promise.all([
    db.achievements.find(),
    db.userAchievements.find({ userId: params.userId }),
    db.puzzleAttempts.find({ userId: params.userId, solved: true }),
    db.dailyActivity.find({ userId: params.userId }),
  ]);

  const unlockedSlugs = new Set(existingUserBadges.map((b) => b.achievementSlug));
  const distinctTopicsSolved = new Set(solvedPuzzleAttempts.map((a) => a.topicSlug)).size;
  const anyDailyChallengeDone =
    Boolean(params.isDailyChallenge) || allDailyDocs.some((d) => d.dailyChallengeCompleted);

  const unlockedAchievements: AchievementDoc[] = [];

  for (const ach of allAchievements) {
    if (unlockedSlugs.has(ach.slug)) continue;
    let met = false;
    switch (ach.criteriaType) {
      case 'puzzles_completed':
        met = puzzlesCompleted >= ach.criteriaTarget;
        break;
      case 'pattern_puzzles':
        met = patternPuzzlesCompleted >= ach.criteriaTarget;
        break;
      case 'quizzes_completed':
        met = quizzesCompleted >= ach.criteriaTarget;
        break;
      case 'perfect_quiz':
        met = perfectQuizzes >= ach.criteriaTarget;
        break;
      case 'streak_days':
        met = longestStreak >= ach.criteriaTarget;
        break;
      case 'topics_explored':
        met = distinctTopicsSolved >= ach.criteriaTarget;
        break;
      case 'daily_challenge':
        met = anyDailyChallengeDone;
        break;
    }

    if (met) {
      unlockedSlugs.add(ach.slug);
      unlockedAchievements.push(ach);
      totalXpAwarded += ach.xpBonus;
      newXp += ach.xpBonus;
      newPoints += ach.xpBonus;
      await db.userAchievements.insertOne({
        _id: crypto.randomUUID(),
        userId: params.userId,
        achievementSlug: ach.slug,
        unlockedAt: timestamp,
      });
    }
  }

  const levelInfo = computeLevelFromXp(newXp);

  const updatedFields: Partial<UserProgressDoc> = {
    totalPoints: newPoints,
    xp: newXp,
    level: levelInfo.level,
    currentStreak: newStreak,
    longestStreak,
    lastActiveDate: params.dateKey,
    puzzlesCompleted,
    quizzesCompleted,
    perfectQuizzes,
    patternPuzzlesCompleted,
    streakMilestonesClaimed: Array.from(claimedSet).sort((a, b) => a - b),
    updatedAt: timestamp,
  };

  await db.userProgress.updateOne({ _id: progress._id }, { $set: updatedFields });

  return {
    progress: { ...progress, ...updatedFields },
    unlockedAchievements,
    newStreakMilestones,
    streakUpdated,
    totalXpAwarded,
  };
}
