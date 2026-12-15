import React, { useEffect, useState } from 'react';
import {
  Award,
  Brain,
  Calendar,
  CheckCircle2,
  Compass,
  Crown,
  Flame,
  Grid,
  Layers,
  Lock,
  Sparkles,
  Zap,
} from 'lucide-react';
import { apiRequest, getLocalDateKey } from '../lib/api.ts';
import { useAuth } from '../context/AuthContext.tsx';
import type { AchievementItem, LevelInfo, PageRoute } from '../types.ts';

interface AchievementsResponse {
  levelInfo: LevelInfo;
  xp: number;
  totalPoints: number;
  currentStreak: number;
  achievements: AchievementItem[];
}

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  Compass,
  Sparkles,
  Brain,
  Grid,
  CheckCircle2,
  Award,
  Flame,
  Calendar,
  Crown,
  Layers,
  Zap,
};

interface AchievementsPageProps {
  onNavigate: (route: PageRoute) => void;
}

export function AchievementsPage({ onNavigate }: AchievementsPageProps) {
  const { user, loginDemo } = useAuth();
  const [data, setData] = useState<AchievementsResponse | null>(null);
  const [filter, setFilter] = useState<'all' | 'unlocked' | 'locked'>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    apiRequest<AchievementsResponse>(
      `/api/achievements?dateKey=${encodeURIComponent(getLocalDateKey())}`,
    )
      .then((res) => setData(res))
      .catch((err) => setError((err as Error).message))
      .finally(() => setLoading(false));
  }, [user]);

  if (!user) {
    return (
      <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center max-w-2xl mx-auto">
        <Award className="w-10 h-10 text-[#5B4FE9] mx-auto mb-3" />
        <h2 className="font-display text-2xl font-bold text-slate-900 mb-2">
          Rewards & Achievement Badges
        </h2>
        <p className="text-sm text-slate-600 mb-6">
          Sign in to collect XP, level up, and unlock achievement badges for puzzles, quizzes, and streaks.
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
            className="px-5 py-2.5 rounded-xl bg-[#5B4FE9] text-white text-sm font-semibold cursor-pointer"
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
        {error || 'Unable to load achievements.'}
      </div>
    );
  }

  const unlockedCount = data.achievements.filter((a) => a.unlocked).length;
  const visible = data.achievements.filter((a) => {
    if (filter === 'unlocked') return a.unlocked;
    if (filter === 'locked') return !a.unlocked;
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Level & XP Summary */}
      <div className="rounded-2xl bg-white border border-slate-200 p-6 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div>
          <p className="text-xs font-medium text-[#5B4FE9] mb-1">Level Progression</p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
            Level {data.levelInfo.level} · {data.xp.toLocaleString()} XP
          </h2>
          <p className="text-sm text-slate-600 mt-1 tabular-nums">
            {unlockedCount} of {data.achievements.length} badges unlocked · {data.currentStreak}-day active streak
          </p>
        </div>

        <div className="w-full lg:w-80">
          <div className="flex justify-between text-xs font-medium text-slate-600 mb-1.5 tabular-nums">
            <span>Next Level ({data.levelInfo.level + 1})</span>
            <span className="font-mono">
              {data.levelInfo.currentLevelXp} / {data.levelInfo.nextLevelXp} XP
            </span>
          </div>
          <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full bg-[#5B4FE9]"
              style={{ width: `${data.levelInfo.progressPercent}%` }}
            />
          </div>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center justify-between gap-4">
        <div className="inline-flex p-1 rounded-xl bg-white border border-slate-200">
          {[
            { key: 'all', label: `All (${data.achievements.length})` },
            { key: 'unlocked', label: `Unlocked (${unlockedCount})` },
            { key: 'locked', label: `Locked (${data.achievements.length - unlockedCount})` },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilter(tab.key as 'all' | 'unlocked' | 'locked')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filter === tab.key
                  ? 'bg-[#5B4FE9] text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Badges Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {visible.map((ach) => {
          const Icon = ICON_MAP[ach.icon] || Award;
          const pct = Math.min(100, Math.round((ach.currentValue / ach.target) * 100));
          return (
            <div
              key={ach.slug}
              className={`rounded-2xl border p-5 flex flex-col justify-between transition-colors ${
                ach.unlocked
                  ? 'bg-white border-indigo-200'
                  : 'bg-[#F7F8FC] border-slate-200 opacity-85'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div
                    className={`w-11 h-11 rounded-xl flex items-center justify-center ${
                      ach.unlocked
                        ? 'bg-indigo-50 text-[#5B4FE9]'
                        : 'bg-slate-200/70 text-slate-500'
                    }`}
                  >
                    {ach.unlocked ? <Icon className="w-5 h-5" /> : <Lock className="w-5 h-5" />}
                  </div>
                  <span
                    className={`font-mono text-xs font-semibold tabular-nums ${
                      ach.unlocked ? 'text-emerald-700' : 'text-slate-500'
                    }`}
                  >
                    {ach.unlocked ? `Unlocked · +${ach.xpBonus} XP` : `+${ach.xpBonus} XP`}
                  </span>
                </div>

                <h3 className="font-display text-lg font-bold text-slate-900 mb-1">
                  {ach.title}
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed mb-4">
                  {ach.description}
                </p>
              </div>

              <div>
                <div className="flex justify-between text-xs text-slate-500 mb-1 tabular-nums">
                  <span>{ach.unlocked ? 'Completed' : 'Progress'}</span>
                  <span className="font-mono font-semibold">
                    {ach.currentValue} / {ach.target}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-200/70 overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${
                      ach.unlocked ? 'bg-emerald-600' : 'bg-[#5B4FE9]'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                {ach.unlocked && ach.unlockedAt && (
                  <div className="text-[11px] text-slate-400 mt-2 tabular-nums">
                    Earned on {ach.unlockedAt.slice(0, 10)}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
