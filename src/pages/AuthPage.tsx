import React, { useState } from 'react';
import { AlertCircle, ArrowRight, Compass, Lock, Mail, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import type { PageRoute } from '../types.ts';

interface AuthPageProps {
  initialTab?: 'login' | 'register';
  onNavigate: (route: PageRoute) => void;
}

export function AuthPage({ initialTab = 'login', onNavigate }: AuthPageProps) {
  const { login, register, loginDemo } = useAuth();
  const [tab, setTab] = useState<'login' | 'register'>(initialTab);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [gradeLevel, setGradeLevel] = useState('High School / College');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (tab === 'register' && name.trim().length < 2) {
      setError('Please enter your full name (at least 2 characters).');
      return;
    }

    setSubmitting(true);
    try {
      if (tab === 'login') {
        await login(trimmedEmail, password);
      } else {
        await register(name.trim(), trimmedEmail, password, gradeLevel);
      }
      onNavigate('dashboard');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoLogin = async () => {
    setError(null);
    setSubmitting(true);
    try {
      await loginDemo();
      onNavigate('dashboard');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        {/* Left column: Value context + Demo Account */}
        <div className="lg:col-span-5 rounded-2xl bg-white border border-slate-200 p-7 flex flex-col justify-between">
          <div>
            <p className="text-xs font-medium text-[#5B4FE9] mb-2">
              Personal Learning Workspace
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 mb-3">
              Pick up your curiosity loop anywhere
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed mb-6">
              Your solved puzzles, quiz history, unlocked badges, and daily streak calendar persist
              automatically across sessions.
            </p>
          </div>

          <div className="rounded-xl bg-orange-50/70 border border-orange-200 p-5">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900 mb-1.5">
              <Compass className="w-4 h-4 text-orange-600" />
              <span>Instant Hackathon Demo Account</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed mb-4">
              Explore as <span className="font-semibold text-slate-800">Maya Lin</span> with 14
              days of learning analytics, 6-day active streak, and unlocked badges—ready to hit the
              7-day milestone today.
            </p>
            <button
              type="button"
              onClick={handleDemoLogin}
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-orange-500 text-white text-sm font-semibold hover:bg-orange-600 transition-colors cursor-pointer disabled:opacity-60"
            >
              <span>{submitting ? 'Signing in...' : 'Sign In as Demo Student'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Right column: Login / Sign Up Form */}
        <div className="lg:col-span-7 rounded-2xl bg-white border border-slate-200 p-7 sm:p-8">
          <div className="inline-flex p-1 rounded-xl bg-slate-100 mb-6">
            <button
              type="button"
              onClick={() => {
                setTab('login');
                setError(null);
              }}
              className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                tab === 'login' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Log In
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('register');
                setError(null);
              }}
              className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                tab === 'register'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Create Account
            </button>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-5 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-800 flex items-start gap-2.5"
            >
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {tab === 'register' && (
              <div>
                <label htmlFor="auth-name" className="block text-sm font-medium text-slate-700 mb-1.5">
                  Full Name
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="auth-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Alex Rivera"
                    required
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#5B4FE9] focus:ring-2 focus:ring-indigo-100"
                  />
                </div>
              </div>
            )}

            <div>
              <label htmlFor="auth-email" className="block text-sm font-medium text-slate-700 mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="auth-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="student@learnloop.edu"
                  required
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#5B4FE9] focus:ring-2 focus:ring-indigo-100"
                />
              </div>
            </div>

            <div>
              <label htmlFor="auth-password" className="block text-sm font-medium text-slate-700 mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="auth-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 8 characters"
                  required
                  minLength={8}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#5B4FE9] focus:ring-2 focus:ring-indigo-100"
                />
              </div>
            </div>

            {tab === 'register' && (
              <div>
                <label htmlFor="auth-grade" className="block text-sm font-medium text-slate-700 mb-1.5">
                  Learning Track
                </label>
                <select
                  id="auth-grade"
                  value={gradeLevel}
                  onChange={(e) => setGradeLevel(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:border-[#5B4FE9]"
                >
                  <option value="Middle School Explorer">Middle School Explorer</option>
                  <option value="High School / College">High School / College</option>
                  <option value="Undergraduate · STEM">Undergraduate · STEM</option>
                  <option value="Independent Learner">Independent Learner</option>
                </select>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full mt-2 px-5 py-3 rounded-xl bg-[#5B4FE9] text-white text-sm font-semibold hover:bg-indigo-700 transition-colors cursor-pointer disabled:opacity-60"
            >
              {submitting
                ? 'Please wait...'
                : tab === 'login'
                  ? 'Log In to LearnLoop'
                  : 'Create Free Student Account'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
