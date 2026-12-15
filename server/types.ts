export type TopicSlug =
  | 'mathematics'
  | 'science'
  | 'computer-science'
  | 'logical-reasoning'
  | 'general-knowledge';

export type PuzzleType =
  | 'pattern'
  | 'logic'
  | 'word'
  | 'matching'
  | 'sequence'
  | 'discovery';

export type Difficulty = 'easy' | 'medium' | 'hard';

export type QuizQuestionType = 'mcq' | 'true_false' | 'fill_blank';

export interface UserDoc {
  _id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: 'student';
  avatarColor: string;
  bio: string;
  gradeLevel: string;
  dailyGoalMinutes: number;
  isDemo: boolean;
  createdAt: string;
}

export interface TopicDoc {
  _id: string;
  slug: TopicSlug;
  title: string;
  tagline: string;
  description: string;
  accentColor: string;
  imageUrl: string;
  order: number;
}

export interface PuzzleDoc {
  _id: string;
  topicSlug: TopicSlug;
  title: string;
  type: PuzzleType;
  difficulty: Difficulty;
  points: number;
  prompt: string;
  hint: string;
  explanation: string;
  interactiveData: Record<string, unknown>;
  solution: unknown;
}

export interface QuizQuestionDoc {
  _id: string;
  topicSlug: TopicSlug;
  questionType: QuizQuestionType;
  difficulty: Difficulty;
  prompt: string;
  options?: string[];
  correctAnswer: string;
  explanation: string;
  points: number;
}

export interface PuzzleAttemptDoc {
  _id: string;
  userId: string;
  puzzleId: string;
  topicSlug: TopicSlug;
  puzzleType: PuzzleType;
  difficulty: Difficulty;
  attemptsCount: number;
  solved: boolean;
  usedHint: boolean;
  pointsEarned: number;
  submittedAnswer: unknown;
  completedAt: string;
  dateKey: string;
}

export interface QuizAnswerReview {
  questionId: string;
  prompt: string;
  questionType: QuizQuestionType;
  userAnswer: string;
  correctAnswer: string;
  isCorrect: boolean;
  explanation: string;
}

export interface QuizAttemptDoc {
  _id: string;
  userId: string;
  topicSlug: TopicSlug | 'mixed';
  difficulty: Difficulty | 'all';
  totalQuestions: number;
  correctCount: number;
  scorePercent: number;
  pointsEarned: number;
  timeSpentSeconds: number;
  timedMode: boolean;
  answers: QuizAnswerReview[];
  completedAt: string;
  dateKey: string;
}

export interface UserProgressDoc {
  _id: string;
  userId: string;
  totalPoints: number;
  xp: number;
  level: number;
  currentStreak: number;
  longestStreak: number;
  lastActiveDate: string | null;
  puzzlesCompleted: number;
  quizzesCompleted: number;
  perfectQuizzes: number;
  patternPuzzlesCompleted: number;
  streakMilestonesClaimed: number[];
  weeklyChallengeTarget: number;
  updatedAt: string;
}

export interface ActivityLogEntry {
  id: string;
  kind: 'puzzle' | 'quiz' | 'badge' | 'streak';
  title: string;
  topicSlug?: string;
  points: number;
  timestamp: string;
}

export interface DailyActivityDoc {
  _id: string;
  userId: string;
  dateKey: string;
  puzzlesSolved: number;
  quizzesTaken: number;
  pointsEarned: number;
  minutesLearned: number;
  dailyChallengeCompleted: boolean;
  activities: ActivityLogEntry[];
}

export interface AchievementDoc {
  _id: string;
  slug: string;
  title: string;
  description: string;
  category: 'puzzle' | 'quiz' | 'streak' | 'exploration';
  icon: string;
  xpBonus: number;
  criteriaType:
    | 'puzzles_completed'
    | 'pattern_puzzles'
    | 'quizzes_completed'
    | 'perfect_quiz'
    | 'streak_days'
    | 'topics_explored'
    | 'daily_challenge';
  criteriaTarget: number;
}

export interface UserAchievementDoc {
  _id: string;
  userId: string;
  achievementSlug: string;
  unlockedAt: string;
}
