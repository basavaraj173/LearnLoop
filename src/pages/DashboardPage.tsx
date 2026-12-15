import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Compass,
  Flame,
  Puzzle,
  Sparkles,
  Target,
  Zap,
} from 'lucide-react';
import {
  apiRequest,
  formatDifficulty,
  formatPuzzleType,
  formatTopicName,
  getLocalDateKey,
} from '../lib/api.ts';
import { useAuth } from '../context/AuthContext.tsx';
import type {
  ActivityEntry,
  CalendarDay,
  PageRoute,
  PuzzleItem,
  UserProgressSummary,
} from '../types.ts';

interface DashboardData {
  progress: UserProgressSummary;
  dailyChallenge: {
    puzzle: PuzzleItem;
    solved: boolean;
    dailyBonusXp: number;
    completedToday: boolean;
  } | null;
  continueLearning: PuzzleItem[];
  recentActivities: ActivityEntry[];
  streakCalendar: CalendarDay[];
  unlockedBadges: Array<{
    id: string;
    slug: string;
    title: string;
    description: string;
    xpBonus: number;
    unlockedAt: string;
  }>;
  topicsCount: number;
}

interface DashboardPageProps {
  onNavigate: (route: PageRoute, opts?: { topic?: string }) => void;
}

export function DashboardPage({ onNavigate }: DashboardPageProps) {
  const { user, loginDemo } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    setError(null);
    apiRequest<DashboardData>(`/api/dashboard?dateKey=${encodeURIComponent(getLocalDateKey())}`)
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError((err as Error).message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user]);

  if (!user) {
    return (
      <div className="rounded-2xl bg-white border border-slate-200 p-8 sm:p-10 text-center max-w-2xl mx-auto">
        <Compass className="w-10 h-10 text-[#5B4FE9] mx-auto mb-3" />
        <h2 className="font-display text-2xl font-bold text-slate-900 mb-2">
          Sign in to unlock your personal dashboard
        </h2>
        <p className="text-sm text-slate-600 mb-6">
          Track your daily learning streak, solved puzzles, quiz scores, and earned badges across sessions.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => loginDemo()}
            className="px-5 py-2.5 rounded-xl bg-orange-500 text-white text-sm font-semibold hover:bg-orange-600 cursor-pointer"
          >
            Try Demo Account
          </button>
          <button
            type="button"
            onClick={() => onNavigate('auth')}
            className="px-5 py-2.5 rounded-xl bg-[#5B4FE9] text-white text-sm font-semibold hover:bg-indigo-700 cursor-pointer"
          >
            Log In / Sign Up
          </button>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-28 rounded-2xl bg-white border border-slate-200" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="h-28 rounded-2xl bg-white border border-slate-200" />
          <div className="h-28 rounded-2xl bg-white border border-slate-200" />
          <div className="h-28 rounded-2xl bg-white border border-slate-200" />
          <div className="h-28 rounded-2xl bg-white border border-slate-200" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-2xl bg-red-50 border border-red-200 p-6 text-sm text-red-800">
        {error || 'Unable to load dashboard.'}
      </div>
    );
  }

  const { progress, dailyChallenge, continueLearning, recentActivities, streakCalendar, unlockedBadges } = data;
  const levelInfo = progress.levelInfo;

  return (
    <div className="space-y-6">
      {/* Welcome & Level Progress */}
      <div className="rounded-2xl bg-white border border-slate-200 p-6 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div>
          <p className="text-xs font-medium text-[#5B4FE9] mb-1">
            Explore. Solve. Discover. Repeat.
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
            Welcome back, {user.name}
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Level {progress.level} Explorer · {progress.overallCompletionPercent ?? 0}% of puzzle library discovered
          </p>
        </div>

        <div className="w-full lg:w-80">
          <div className="flex items-center justify-between text-xs font-medium text-slate-600 mb-1.5 tabular-nums">
            <span>Level {progress.level} Progress</span>
            <span className="font-mono">
              {levelInfo?.currentLevelXp ?? 0} / {levelInfo?.nextLevelXp ?? 100} XP
            </span>
          </div>
          <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full bg-[#5B4FE9] transition-all duration-300"
              style={{ width: `${levelInfo?.progressPercent ?? 0}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[11px] text-slate-500 mt-1.5 tabular-nums">
            <span>Overall Library: {progress.puzzlesCompleted} / {progress.totalAvailablePuzzles ?? 30} puzzles</span>
            <button
              type="button"
              onClick={() => onNavigate('progress')}
              className="text-[#5B4FE9] font-semibold hover:underline cursor-pointer"
            >
              Analytics →
            </button>
          </div>
        </div>
      </div>

      {/* 4-Metric KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-white border border-slate-200 p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 mb-2">
            <span>Current Streak</span>
            <Flame className="w-4 h-4 text-orange-500" />
          </div>
          <div className="font-mono text-3xl font-bold text-slate-900 tabular-nums">
            {progress.currentStreak} <span className="text-base font-normal text-slate-500">days</span>
          </div>
          <div className="text-xs text-slate-500 mt-1 tabular-nums">
            Longest: {progress.longestStreak} days
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 mb-2">
            <span>Total Points / XP</span>
            <Sparkles className="w-4 h-4 text-[#5B4FE9]" />
          </div>
          <div className="font-mono text-3xl font-bold text-slate-900 tabular-nums">
            {progress.totalPoints.toLocaleString()}
          </div>
          <div className="text-xs text-slate-500 mt-1 tabular-nums">
            Level {progress.level} rank
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 mb-2">
            <span>Puzzles Completed</span>
            <Puzzle className="w-4 h-4 text-[#0284C7]" />
          </div>
          <div className="font-mono text-3xl font-bold text-slate-900 tabular-nums">
            {progress.puzzlesCompleted}
          </div>
          <div className="text-xs text-slate-500 mt-1 tabular-nums">
            Out of {progress.totalAvailablePuzzles ?? 30} puzzles
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 mb-2">
            <span>Quizzes Completed</span>
            <Target className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="font-mono text-3xl font-bold text-slate-900 tabular-nums">
            {progress.quizzesCompleted}
          </div>
          <div className="text-xs text-slate-500 mt-1 tabular-nums">
            {progress.perfectQuizzes} perfect 100% runs
          </div>
        </div>
      </div>

      {/* Main 2-column grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Daily Learning Challenge + Continue Learning */}
        <div className="lg:col-span-7 space-y-6">
          {dailyChallenge && (
            <div className="rounded-2xl bg-white border border-slate-200 p-6">
              <div className="flex items-center justify-between gap-3 mb-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-orange-600">
                  <Zap className="w-4 h-4" />
                  <span>Today’s Daily Challenge · +{dailyChallenge.dailyBonusXp} Bonus XP</span>
                </div>
                {dailyChallenge.completedToday && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Completed Today</span>
                  </span>
                )}
              </div>

              <h3 className="font-display text-xl font-bold text-slate-900 mb-1.5">
                {dailyChallenge.puzzle.title}
              </h3>
              <p className="text-xs text-slate-500 mb-3">
                {formatTopicName(dailyChallenge.puzzle.topicSlug)} ·{' '}
                {formatPuzzleType(dailyChallenge.puzzle.type)} ·{' '}
                {formatDifficulty(dailyChallenge.puzzle.difficulty)}
              </p>
              <p className="text-sm text-slate-600 leading-relaxed mb-5">
                {dailyChallenge.puzzle.prompt}
              </p>

              <button
                type="button"
                onClick={() => onNavigate('daily')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-orange-500 text-white text-sm font-semibold hover:bg-orange-600 transition-colors cursor-pointer"
              >
                <span>
                  {dailyChallenge.solved ? 'Review Daily Challenge' : 'Solve Daily Challenge'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}

          <div className="rounded-2xl bg-white border border-slate-200 p-6">
            <div className="flex items-center justify-between gap-4 mb-4">
              <h3 className="font-display text-lg font-bold text-slate-900">Continue Learning</h3>
              <button
                type="button"
                onClick={() => onNavigate('puzzles')}
                className="text-xs font-semibold text-[#5B4FE9] hover:underline cursor-pointer"
              >
                Open Playground →
              </button>
            </div>

            {continueLearning.length === 0 ? (
              <div className="text-sm text-slate-600 py-4">
                Incredible — you have solved every puzzle! Jump into the Quiz Arena to test your speed.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {continueLearning.map((p) => (
                  <div
                    key={p.id}
                    className="py-3.5 first:pt-0 last:pb-0 flex items-center justify-between gap-4"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 truncate">
                        {p.title}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {formatTopicName(p.topicSlug)} · {formatPuzzleType(p.type)} ·{' '}
                        {formatDifficulty(p.difficulty)} · +{p.points} XP
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigate('puzzles', { topic: p.topicSlug })}
                      className="px-3.5 py-2 rounded-xl bg-[#F7F8FC] border border-slate-200 text-xs font-semibold text-slate-800 hover:border-[#5B4FE9] hover:text-[#5B4FE9] whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Play
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right column: 14-day Streak Calendar, Badges, Recent Activity */}
        <div className="lg:col-span-5 space-y-6">
          {/* 14-Day Streak Strip */}
          <div className="rounded-2xl bg-white border border-slate-200 p-6">
            <div className="flex items-center justify-between gap-3 mb-4">
              <h3 className="font-display text-lg font-bold text-slate-900">
                14-Day Streak History
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('daily')}
                className="text-xs font-semibold text-orange-600 hover:underline cursor-pointer"
              >
                Full Calendar →
              </button>
            </div>

            <div className="grid grid-cols-7 gap-2">
              {streakCalendar.map((day) => {
                const dayNum = day.dateKey.slice(8);
                return (
                  <div
                    key={day.dateKey}
                    title={`${day.dateKey}: ${day.pointsEarned} XP (${day.puzzlesSolved} puzzles, ${day.quizzesTaken} quizzes)`}
                    className={`h-11 rounded-xl border flex flex-col items-center justify-center font-mono text-xs tabular-nums ${
                      day.active
                        ? 'bg-orange-500 border-orange-600 text-white font-bold'
                        : 'bg-[#F7F8FC] border-slate-200 text-slate-400'
                    }`}
                  >
                    <span>{dayNum}</span>
                  </div>
                );
              })}
            </div>
            <p className="text-xs text-slate-500 mt-3">
              Complete at least one puzzle or quiz each calendar day to extend your streak.
            </p>
          </div>

          {/* Unlocked Badges Preview */}
          <div className="rounded-2xl bg-white border border-slate-200 p-6">
            <div className="flex items-center justify-between gap-3 mb-4">
              <h3 className="font-display text-lg font-bold text-slate-900">
                Earned Badges ({unlockedBadges.length})
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('achievements')}
                className="text-xs font-semibold text-[#5B4FE9] hover:underline cursor-pointer"
              >
                View All →
              </button>
            </div>

            {unlockedBadges.length === 0 ? (
              <p className="text-sm text-slate-500">
                Solve your first puzzle to unlock the First Discovery badge.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {unlockedBadges.slice(0, 4).map((b) => (
                  <div
                    key={b.slug}
                    className="rounded-xl bg-[#F7F8FC] border border-slate-200 p-3 flex items-center gap-2.5"
                  >
                    <Award className="w-4 h-4 text-[#5B4FE9] shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 truncate">{b.title}</div>
                      <div className="text-[11px] font-mono text-slate-500 tabular-nums">
                        +{b.xpBonus} XP
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Recent Activity */}
          <div className="rounded-2xl bg-white border border-slate-200 p-6">
            <h3 className="font-display text-lg font-bold text-slate-900 mb-3">
              Recently Completed
            </h3>
            {recentActivities.length === 0 ? (
              <p className="text-sm text-slate-500">
                Your completed puzzles and quizzes will appear here.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {recentActivities.slice(0, 5).map((act) => (
                  <div
                    key={act.id}
                    className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-800 truncate">{act.title}</div>
                      <div className="text-xs text-slate-500">
                        {act.kind === 'puzzle' ? 'Puzzle' : 'Quiz'} ·{' '}
                        {act.topicSlug ? formatTopicName(act.topicSlug) : 'Mixed'}
                      </div>
                    </div>
                    <span className="font-mono text-xs font-semibold text-emerald-700 tabular-nums shrink-0">
                      +{act.points} XP
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
