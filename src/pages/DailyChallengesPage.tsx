import { useEffect, useState } from 'react';
import { Award, Calendar, CheckCircle2, Compass, Flame, Zap } from 'lucide-react';
import { apiRequest, getLocalDateKey } from '../lib/api.ts';
import { useAuth } from '../context/AuthContext.tsx';
import { InteractivePuzzleStage } from '../components/InteractivePuzzleStage.tsx';
import type { CalendarDay, PageRoute, PuzzleItem, StreakMilestone } from '../types.ts';

interface DailyChallengeData {
  dateKey: string;
  dailyPuzzle: PuzzleItem | null;
  dailyBonusXp: number;
  completedToday: boolean;
  streak: {
    current: number;
    longest: number;
    milestones: StreakMilestone[];
  };
  weeklyChallenge: {
    completed: number;
    target: number;
    bonusXp: number;
  };
  calendar30: CalendarDay[];
}

interface DailyChallengesPageProps {
  onNavigate: (route: PageRoute) => void;
}

export function DailyChallengesPage({ onNavigate }: DailyChallengesPageProps) {
  const { user, loginDemo } = useAuth();
  const [data, setData] = useState<DailyChallengeData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDaily = () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    apiRequest<DailyChallengeData>(
      `/api/daily-challenge?dateKey=${encodeURIComponent(getLocalDateKey())}`,
    )
      .then((res) => setData(res))
      .catch((err) => setError((err as Error).message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadDaily();
  }, [user]);

  if (!user) {
    return (
      <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center max-w-2xl mx-auto">
        <Flame className="w-10 h-10 text-orange-500 mx-auto mb-3" />
        <h2 className="font-display text-2xl font-bold text-slate-900 mb-2">
          Daily Challenges & Streak Rewards
        </h2>
        <p className="text-sm text-slate-600 mb-6">
          Sign in to play today’s featured puzzle, build your consecutive day streak, and unlock milestone XP rewards.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => loginDemo()}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-orange-500 text-white text-sm font-semibold hover:bg-orange-600 cursor-pointer"
          >
            <Compass className="w-4 h-4" />
            <span>Try Demo Account</span>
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
    return <div className="h-64 rounded-2xl bg-white border border-slate-200 animate-pulse" />;
  }

  if (error || !data) {
    return (
      <div className="rounded-2xl bg-red-50 border border-red-200 p-6 text-sm text-red-800">
        {error || 'Failed to load daily challenge.'}
      </div>
    );
  }

  const weeklyPct = Math.min(
    100,
    Math.round((data.weeklyChallenge.completed / data.weeklyChallenge.target) * 100),
  );

  return (
    <div className="space-y-6">
      {/* Streak Banner & Weekly Challenge */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-2xl bg-white border border-slate-200 p-6 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold text-orange-600 mb-1">
                <Flame className="w-4 h-4" />
                <span>Daily Learning Streak</span>
              </div>
              <h2 className="font-display text-3xl font-bold text-slate-900 tabular-nums">
                {data.streak.current} {data.streak.current === 1 ? 'Day' : 'Days'} Active
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                Personal best: <span className="font-mono font-semibold">{data.streak.longest}</span> days.
                Completing one puzzle or quiz today locks in your calendar day.
              </p>
            </div>
            {data.completedToday && (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 shrink-0">
                <CheckCircle2 className="w-4 h-4" />
                <span>Today Complete</span>
              </span>
            )}
          </div>

          {/* Milestone Ladder */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6">
            {data.streak.milestones.map((m) => (
              <div
                key={m.days}
                className={`rounded-xl border p-3.5 ${
                  m.achieved
                    ? 'bg-orange-50/80 border-orange-300 text-slate-900'
                    : 'bg-[#F7F8FC] border-slate-200 text-slate-600'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-mono text-sm font-bold tabular-nums">{m.days}d</span>
                  {m.achieved ? (
                    <CheckCircle2 className="w-4 h-4 text-orange-600" />
                  ) : (
                    <Award className="w-4 h-4 text-slate-400" />
                  )}
                </div>
                <div className="text-xs font-semibold truncate">{m.title}</div>
                <div className="font-mono text-[11px] text-orange-700 mt-0.5 tabular-nums">
                  +{m.bonusXp} XP
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Weekly Challenge + 30-Day Calendar */}
        <div className="lg:col-span-5 rounded-2xl bg-white border border-slate-200 p-6 flex flex-col justify-between gap-5">
          <div>
            <div className="flex items-center justify-between text-xs font-semibold text-[#5B4FE9] mb-1">
              <span className="inline-flex items-center gap-1.5">
                <Zap className="w-4 h-4" />
                <span>Weekly Challenge</span>
              </span>
              <span className="font-mono tabular-nums">
                {data.weeklyChallenge.completed} / {data.weeklyChallenge.target} activities
              </span>
            </div>
            <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden mt-2 mb-2">
              <div
                className="h-full bg-[#5B4FE9] transition-all duration-300"
                style={{ width: `${weeklyPct}%` }}
              />
            </div>
            <p className="text-xs text-slate-600">
              Complete {data.weeklyChallenge.target} puzzles or quizzes over 7 days to stay in top learning rhythm.
            </p>
          </div>

          <div>
            <div className="flex items-center justify-between text-xs font-semibold text-slate-700 mb-2.5">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-slate-500" />
                <span>30-Day Streak Calendar</span>
              </span>
              <span className="font-mono text-slate-500 tabular-nums">
                {data.calendar30.filter((d) => d.active).length} active days
              </span>
            </div>
            <div className="grid grid-cols-10 gap-1.5">
              {data.calendar30.map((day) => (
                <div
                  key={day.dateKey}
                  title={`${day.dateKey}: ${day.pointsEarned} XP`}
                  className={`h-7 rounded-lg border flex items-center justify-center font-mono text-[10px] tabular-nums ${
                    day.active
                      ? 'bg-orange-500 border-orange-600 text-white font-bold'
                      : 'bg-[#F7F8FC] border-slate-200 text-slate-400'
                  }`}
                >
                  {day.dateKey.slice(8)}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Featured Daily Puzzle Playable Inline */}
      <div>
        <div className="flex items-center justify-between gap-4 mb-3">
          <h3 className="font-display text-xl font-bold text-slate-900">
            Featured Daily Puzzle ({data.dateKey}) · +{data.dailyBonusXp} Bonus XP
          </h3>
        </div>
        {data.dailyPuzzle ? (
          <InteractivePuzzleStage
            puzzle={data.dailyPuzzle}
            isDailyChallenge
            onSolved={() => loadDaily()}
            onRequireAuth={() => onNavigate('auth')}
          />
        ) : (
          <div className="rounded-2xl bg-white border border-slate-200 p-6 text-sm text-slate-600">
            No daily puzzle available right now.
          </div>
        )}
      </div>
    </div>
  );
}
