import React, { useEffect, useState } from 'react';
import { CheckCircle2, LogOut, Save, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import type { PageRoute } from '../types.ts';

interface ProfilePageProps {
  onNavigate: (route: PageRoute) => void;
}

const AVATAR_COLORS = ['#5B4FE9', '#0284C7', '#EA580C', '#059669', '#7C3AED', '#0F172A'];

export function ProfilePage({ onNavigate }: ProfilePageProps) {
  const { user, progress, updateProfile, logout } = useAuth();
  const [name, setName] = useState('');
  const [bio, setBio] = useState('');
  const [gradeLevel, setGradeLevel] = useState('');
  const [dailyGoalMinutes, setDailyGoalMinutes] = useState(15);
  const [avatarColor, setAvatarColor] = useState('#5B4FE9');
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      setName(user.name);
      setBio(user.bio);
      setGradeLevel(user.gradeLevel);
      setDailyGoalMinutes(user.dailyGoalMinutes);
      setAvatarColor(user.avatarColor);
    }
  }, [user]);

  if (!user) {
    return (
      <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center max-w-xl mx-auto">
        <User className="w-10 h-10 text-slate-400 mx-auto mb-3" />
        <h2 className="font-display text-xl font-bold text-slate-900 mb-2">
          No active profile signed in
        </h2>
        <button
          type="button"
          onClick={() => onNavigate('auth')}
          className="mt-2 px-5 py-2.5 rounded-xl bg-[#5B4FE9] text-white text-sm font-semibold cursor-pointer"
        >
          Log In / Sign Up
        </button>
      </div>
    );
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSavedMsg(null);
    if (name.trim().length < 2) {
      setError('Display name must be at least 2 characters.');
      return;
    }
    setSaving(true);
    try {
      await updateProfile({
        name: name.trim(),
        bio: bio.trim(),
        gradeLevel: gradeLevel.trim(),
        dailyGoalMinutes,
        avatarColor,
      });
      setSavedMsg('Profile settings saved.');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="rounded-2xl bg-white border border-slate-200 p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div
            className="w-14 h-14 rounded-2xl flex items-center justify-center text-white text-xl font-bold shrink-0"
            style={{ backgroundColor: avatarColor }}
          >
            {user.name.charAt(0).toUpperCase()}
          </div>
          <div>
            <h2 className="font-display text-2xl font-bold text-slate-900">{user.name}</h2>
            <p className="text-sm text-slate-500">
              {user.email} · Level {progress?.level ?? 1} ·{' '}
              <span className="font-mono tabular-nums">{progress?.totalPoints ?? 0} pts</span>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={async () => {
            await logout();
            onNavigate('home');
          }}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer self-start sm:self-auto"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign Out</span>
        </button>
      </div>

      <form
        onSubmit={handleSave}
        className="rounded-2xl bg-white border border-slate-200 p-6 sm:p-8 space-y-5"
      >
        <h3 className="font-display text-lg font-bold text-slate-900">Profile Preferences</h3>

        {savedMsg && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-800 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>{savedMsg}</span>
          </div>
        )}
        {error && (
          <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-800">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="prof-name" className="block text-xs font-medium text-slate-600 mb-1.5">
              Display Name
            </label>
            <input
              id="prof-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#5B4FE9]"
            />
          </div>

          <div>
            <label htmlFor="prof-track" className="block text-xs font-medium text-slate-600 mb-1.5">
              Learning Track / Grade
            </label>
            <input
              id="prof-track"
              type="text"
              value={gradeLevel}
              onChange={(e) => setGradeLevel(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#5B4FE9]"
            />
          </div>
        </div>

        <div>
          <label htmlFor="prof-bio" className="block text-xs font-medium text-slate-600 mb-1.5">
            Curiosity Bio
          </label>
          <textarea
            id="prof-bio"
            rows={3}
            maxLength={280}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#5B4FE9]"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="prof-goal" className="block text-xs font-medium text-slate-600 mb-1.5">
              Daily Learning Goal (minutes)
            </label>
            <input
              id="prof-goal"
              type="number"
              min={5}
              max={180}
              value={dailyGoalMinutes}
              onChange={(e) => setDailyGoalMinutes(Number(e.target.value))}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-mono tabular-nums focus:outline-none focus:border-[#5B4FE9]"
            />
          </div>

          <div>
            <div className="block text-xs font-medium text-slate-600 mb-1.5">Avatar Accent</div>
            <div className="flex items-center gap-2.5 pt-1">
              {AVATAR_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setAvatarColor(c)}
                  aria-label={`Select color ${c}`}
                  className={`w-8 h-8 rounded-lg transition-transform cursor-pointer ${
                    avatarColor === c ? 'ring-2 ring-offset-2 ring-slate-900 scale-105' : ''
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>
        </div>

        <div className="pt-2">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#5B4FE9] text-white text-sm font-semibold hover:bg-indigo-700 transition-colors cursor-pointer disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Save Changes'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
