import { useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3, Clock, Compass, Flame, Puzzle, Target } from 'lucide-react';
import { apiRequest, formatPuzzleType, formatTopicName, getLocalDateKey } from '../lib/api.ts';
import { useAuth } from '../context/AuthContext.tsx';
import type { PageRoute } from '../types.ts';

interface AnalyticsResponse {
  summary: {
    totalPoints: number;
    xp: number;
    level: number;
    currentStreak: number;
    longestStreak: number;
    puzzlesSolved: number;
    totalPuzzles: number;
    quizzesTaken: number;
    avgQuizScore: number;
    totalMinutesLearned: number;
  };
  weeklySeries: Array<{
    dateKey: string;
    label: string;
    puzzles: number;
    quizzes: number;
    points: number;
    minutes: number;
  }>;
  dailyTrend14: Array<{
    dateKey: string;
    shortDate: string;
    points: number;
    activities: number;
  }>;
  categoryPerformance: Array<{
    slug: string;
    category: string;
    solvedPuzzles: number;
    totalPuzzles: number;
    puzzleCompletion: number;
    avgQuizScore: number;
    quizzesTaken: number;
  }>;
  puzzleTypeBreakdown: Array<{
    type: string;
    solved: number;
    total: number;
  }>;
  quizHistory: Array<{
    index: string;
    dateKey: string;
    topic: string;
    scorePercent: number;
    pointsEarned: number;
  }>;
}

interface LearningProgressPageProps {
  onNavigate: (route: PageRoute) => void;
}

export function LearningProgressPage({ onNavigate }: LearningProgressPageProps) {
  const { user, loginDemo } = useAuth();
  const [data, setData] = useState<AnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    apiRequest<AnalyticsResponse>(
      `/api/analytics?dateKey=${encodeURIComponent(getLocalDateKey())}`,
    )
      .then((res) => setData(res))
      .catch((err) => setError((err as Error).message))
      .finally(() => setLoading(false));
  }, [user]);

  if (!user) {
    return (
      <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center max-w-2xl mx-auto">
        <BarChart3 className="w-10 h-10 text-[#0284C7] mx-auto mb-3" />
        <h2 className="font-display text-2xl font-bold text-slate-900 mb-2">
          Learning Progress & Analytics
        </h2>
        <p className="text-sm text-slate-600 mb-6">
          Sign in to inspect your weekly activity charts, quiz accuracy trends, and category mastery.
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
            className="px-5 py-2.5 rounded-xl bg-[#5B4FE9] text-white text-sm font-semibold cursor-pointer"
          >
            Log In / Sign Up
          </button>
        </div>
      </div>
    );
  }

  if (loading) {
    return <div className="h-80 rounded-2xl bg-white border border-slate-200 animate-pulse" />;
  }

  if (error || !data) {
    return (
      <div className="rounded-2xl bg-red-50 border border-red-200 p-6 text-sm text-red-800">
        {error || 'Unable to load analytics.'}
      </div>
    );
  }

  const { summary, weeklySeries, dailyTrend14, categoryPerformance, puzzleTypeBreakdown, quizHistory } = data;

  return (
    <div className="space-y-6">
      {/* Top KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-white border border-slate-200 p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-1.5">
            <span>Puzzles Solved</span>
            <Puzzle className="w-4 h-4 text-[#5B4FE9]" />
          </div>
          <div className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {summary.puzzlesSolved} / {summary.totalPuzzles}
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-1.5">
            <span>Average Quiz Score</span>
            <Target className="w-4 h-4 text-[#0284C7]" />
          </div>
          <div className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {summary.avgQuizScore}%
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-1.5">
            <span>Longest Streak</span>
            <Flame className="w-4 h-4 text-orange-500" />
          </div>
          <div className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {summary.longestStreak} days
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-1.5">
            <span>Focused Practice</span>
            <Clock className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {summary.totalMinutesLearned} mins
          </div>
        </div>
      </div>

      {/* Charts Row 1: Weekly Activity + 14-Day Points Trend */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl bg-white border border-slate-200 p-6">
          <h3 className="font-display text-lg font-bold text-slate-900 mb-1">
            Weekly Learning Activity
          </h3>
          <p className="text-xs text-slate-500 mb-5">
            Puzzles solved and quizzes completed over the past 7 days
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weeklySeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#64748B' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748B' }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="puzzles" name="Puzzles" fill="#5B4FE9" radius={[6, 6, 0, 0]} />
                <Bar dataKey="quizzes" name="Quizzes" fill="#F97316" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-6">
          <h3 className="font-display text-lg font-bold text-slate-900 mb-1">
            14-Day Points Earned Trend
          </h3>
          <p className="text-xs text-slate-500 mb-5">
            Daily XP earned from puzzles, quizzes, and streak bonuses
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={dailyTrend14}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="shortDate" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis tick={{ fontSize: 12, fill: '#64748B' }} />
                <Tooltip />
                <Area
                  type="monotone"
                  dataKey="points"
                  name="XP Earned"
                  stroke="#0284C7"
                  fill="#E0F2FE"
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Charts Row 2: Category Performance + Quiz Score History */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl bg-white border border-slate-200 p-6">
          <h3 className="font-display text-lg font-bold text-slate-900 mb-1">
            Category-Wise Performance
          </h3>
          <p className="text-xs text-slate-500 mb-5">
            Puzzle completion percentage vs average quiz score per domain
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryPerformance}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="category" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#64748B' }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar
                  dataKey="puzzleCompletion"
                  name="Puzzles Solved (%)"
                  fill="#5B4FE9"
                  radius={[6, 6, 0, 0]}
                />
                <Bar
                  dataKey="avgQuizScore"
                  name="Avg Quiz Score (%)"
                  fill="#059669"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-6">
          <h3 className="font-display text-lg font-bold text-slate-900 mb-1">
            Quiz Score History
          </h3>
          <p className="text-xs text-slate-500 mb-5">
            Accuracy across your recent Quiz Arena attempts
          </p>
          {quizHistory.length === 0 ? (
            <div className="h-64 flex flex-col items-center justify-center text-center">
              <p className="text-sm text-slate-500 mb-3">No quiz attempts recorded yet.</p>
              <button
                type="button"
                onClick={() => onNavigate('quizzes')}
                className="px-4 py-2 rounded-xl bg-[#5B4FE9] text-white text-xs font-semibold cursor-pointer"
              >
                Take First Quiz
              </button>
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={quizHistory}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="index" tick={{ fontSize: 12, fill: '#64748B' }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#64748B' }} />
                  <Tooltip
                    formatter={(val, _name, item) => [
                      `${val}% (${formatTopicName(item?.payload?.topic)})`,
                      'Score',
                    ]}
                  />
                  <Line
                    type="monotone"
                    dataKey="scorePercent"
                    name="Score (%)"
                    stroke="#EA580C"
                    strokeWidth={2.5}
                    dot={{ r: 4 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Puzzle Type Breakdown Table */}
      <div className="rounded-2xl bg-white border border-slate-200 p-6">
        <h3 className="font-display text-lg font-bold text-slate-900 mb-4">
          Puzzle Completion by Format
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {puzzleTypeBreakdown.map((item) => {
            const pct = item.total > 0 ? Math.round((item.solved / item.total) * 100) : 0;
            return (
              <div
                key={item.type}
                className="rounded-xl bg-[#F7F8FC] border border-slate-200 p-4"
              >
                <div className="flex justify-between text-sm font-semibold text-slate-900 mb-2">
                  <span>{formatPuzzleType(item.type)}</span>
                  <span className="font-mono tabular-nums">
                    {item.solved}/{item.total}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className="h-full bg-[#5B4FE9]"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
