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

export type PageRoute =
  | 'home'
  | 'auth'
  | 'dashboard'
  | 'topics'
  | 'puzzles'
  | 'quizzes'
  | 'daily'
  | 'achievements'
  | 'progress'
  | 'profile';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: 'student';
  avatarColor: string;
  bio: string;
  gradeLevel: string;
  dailyGoalMinutes: number;
  isDemo: boolean;
  createdAt: string;
}

export interface LevelInfo {
  level: number;
  currentLevelXp: number;
  nextLevelXp: number;
  progressPercent: number;
}

export interface UserProgressSummary {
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
  levelInfo?: LevelInfo;
  overallCompletionPercent?: number;
  totalAvailablePuzzles?: number;
  totalQuizAttempts?: number;
}

export interface TopicItem {
  id: string;
  slug: TopicSlug;
  title: string;
  tagline: string;
  description: string;
  accentColor: string;
  imageUrl: string;
  totalPuzzles: number;
  solvedPuzzles: number;
  totalQuestions: number;
  quizzesTaken: number;
  bestQuizScore: number | null;
}

export interface PuzzleItem {
  id: string;
  topicSlug: TopicSlug;
  title: string;
  type: PuzzleType;
  difficulty: Difficulty;
  points: number;
  prompt: string;
  hint: string;
  interactiveData: Record<string, unknown>;
  solved: boolean;
  attemptsCount: number;
  explanation?: string;
}

export interface AchievementItem {
  id: string;
  slug: string;
  title: string;
  description: string;
  category: 'puzzle' | 'quiz' | 'streak' | 'exploration';
  icon: string;
  xpBonus: number;
  target: number;
  currentValue: number;
  unlocked: boolean;
  unlockedAt: string | null;
}

export interface StreakMilestone {
  days: number;
  bonusXp: number;
  title: string;
  achieved?: boolean;
  claimed?: boolean;
}

export interface CelebrationPayload {
  title: string;
  subtitle: string;
  xpAwarded: number;
  unlockedAchievements: Array<{ slug: string; title: string; description: string; xpBonus: number }>;
  newStreakMilestones: StreakMilestone[];
}

export interface QuizQuestionClient {
  id: string;
  topicSlug: TopicSlug;
  questionType: QuizQuestionType;
  difficulty: Difficulty;
  prompt: string;
  options: string[];
  points: number;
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

export interface QuizSubmissionResult {
  attemptId: string;
  totalQuestions: number;
  correctCount: number;
  scorePercent: number;
  pointsAwarded: number;
  basePoints: number;
  timeSpentSeconds: number;
  reviews: QuizAnswerReview[];
  unlockedAchievements: Array<{ slug: string; title: string; description: string; xpBonus: number }>;
  newStreakMilestones: StreakMilestone[];
  streakUpdated: boolean;
  progress: UserProgressSummary;
}

export interface ActivityEntry {
  id: string;
  kind: 'puzzle' | 'quiz' | 'badge' | 'streak';
  title: string;
  topicSlug?: string;
  points: number;
  timestamp: string;
}

export interface CalendarDay {
  dateKey: string;
  active: boolean;
  pointsEarned: number;
  puzzlesSolved: number;
  quizzesTaken: number;
}
