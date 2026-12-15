import React, { useState } from 'react';
import {
  Award,
  BarChart3,
  BookOpen,
  Compass,
  Flame,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  Puzzle,
  Sparkles,
  Target,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import type { PageRoute } from '../types.ts';

interface AppShellProps {
  currentRoute: PageRoute;
  onNavigate: (route: PageRoute) => void;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{
  route: PageRoute;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { route: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { route: 'topics', label: 'Explore Topics', icon: BookOpen },
  { route: 'puzzles', label: 'Puzzle Playground', icon: Puzzle },
  { route: 'quizzes', label: 'Quiz Arena', icon: Target },
  { route: 'daily', label: 'Daily Challenges', icon: Flame },
  { route: 'achievements', label: 'Rewards & Badges', icon: Award },
  { route: 'progress', label: 'Learning Progress', icon: BarChart3 },
  { route: 'profile', label: 'User Profile', icon: User },
];

export function LearnLoopLogo() {
  return (
    <span className="inline-flex items-center gap-2.5 font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
      <span className="w-7 h-7 rounded-lg bg-[#5B4FE9] text-white flex items-center justify-center">
        <Compass className="w-4 h-4" />
      </span>
      <span>LearnLoop</span>
    </span>
  );
}

export function AppShell({ currentRoute, onNavigate, children }: AppShellProps) {
  const { user, progress, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (route: PageRoute) => {
    onNavigate(route);
    setMobileOpen(false);
  };

  // Landing & Auth pages use the clean 3-zone Top Bar Contract
  if (currentRoute === 'home' || currentRoute === 'auth') {
    return (
      <div className="min-h-screen flex flex-col bg-[#F7F8FC] text-slate-900">
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
            <button
              type="button"
              onClick={() => handleNav('home')}
              className="cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5B4FE9] rounded-lg"
            >
              <LearnLoopLogo />
            </button>

            <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
              <button
                type="button"
                onClick={() => handleNav('topics')}
                className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Topics
              </button>
              <button
                type="button"
                onClick={() => handleNav('puzzles')}
                className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Puzzle Lab
              </button>
              <button
                type="button"
                onClick={() => handleNav('quizzes')}
                className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Quiz Arena
              </button>
              <a
                href="#how-it-works"
                onClick={(e) => {
                  if (currentRoute !== 'home') {
                    e.preventDefault();
                    handleNav('home');
                  }
                }}
                className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
              >
                How It Works
              </a>
            </nav>

            <div className="flex items-center gap-3 shrink-0">
              {user ? (
                <button
                  type="button"
                  onClick={() => handleNav('dashboard')}
                  className="px-4 py-2 rounded-xl bg-[#5B4FE9] text-white text-sm font-semibold hover:bg-indigo-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Open Dashboard
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleNav('auth')}
                  className="px-4 py-2 rounded-xl bg-[#5B4FE9] text-white text-sm font-semibold hover:bg-indigo-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Start Learning
                </button>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1">{children}</main>
      </div>
    );
  }

  const currentItem = NAV_ITEMS.find((i) => i.route === currentRoute);

  return (
    <div className="min-h-screen flex bg-[#F7F8FC] text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-slate-200 z-30">
        <div className="h-16 px-5 flex items-center border-b border-slate-200">
          <button
            type="button"
            onClick={() => handleNav('home')}
            className="cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5B4FE9] rounded-lg"
          >
            <LearnLoopLogo />
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Main navigation">
          <button
            type="button"
            onClick={() => handleNav('home')}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer"
          >
            <Home className="w-4 h-4 shrink-0" />
            <span className="truncate">Home</span>
          </button>

          <div className="pt-2 pb-1 px-3 text-xs font-medium text-slate-400">
            Learning Workspace
          </div>

          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = currentRoute === item.route;
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => handleNav(item.route)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-indigo-50 text-[#5B4FE9] font-semibold'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200">
          {user ? (
            <div className="space-y-3">
              <button
                type="button"
                onClick={() => handleNav('profile')}
                className="w-full flex items-center gap-3 text-left rounded-xl p-1.5 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <span
                  className="w-9 h-9 rounded-xl flex items-center justify-center text-white text-sm font-bold shrink-0"
                  style={{ backgroundColor: user.avatarColor || '#5B4FE9' }}
                >
                  {user.name.charAt(0).toUpperCase()}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold text-slate-900 truncate">{user.name}</div>
                  <div className="text-xs text-slate-500 truncate">
                    Level {progress?.level ?? 1} · {progress?.xp ?? 0} XP
                  </div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => {
                  logout();
                  handleNav('home');
                }}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => handleNav('auth')}
              className="w-full px-4 py-2.5 rounded-xl bg-[#5B4FE9] text-white text-sm font-semibold hover:bg-indigo-700 transition-colors cursor-pointer"
            >
              Sign In / Join
            </button>
          )}
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] bg-white h-full flex flex-col border-r border-slate-200 z-50">
            <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200">
              <LearnLoopLogo />
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation menu"
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
              <button
                type="button"
                onClick={() => handleNav('home')}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-100"
              >
                <Home className="w-4 h-4" />
                <span>Home</span>
              </button>
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = currentRoute === item.route;
                return (
                  <button
                    key={item.route}
                    type="button"
                    onClick={() => handleNav(item.route)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium ${
                      active
                        ? 'bg-indigo-50 text-[#5B4FE9] font-semibold'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-slate-200">
              {user ? (
                <button
                  type="button"
                  onClick={() => {
                    logout();
                    handleNav('home');
                  }}
                  className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border border-slate-200 text-sm font-medium text-slate-700"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Sign Out</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleNav('auth')}
                  className="w-full px-4 py-2.5 rounded-xl bg-[#5B4FE9] text-white text-sm font-semibold"
                >
                  Sign In / Sign Up
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 h-16 bg-white/95 backdrop-blur-sm border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-400 hidden sm:inline">LearnLoop</span>
              <span className="text-slate-300 hidden sm:inline">/</span>
              <h1 className="font-display font-semibold text-slate-900 truncate">
                {currentItem?.label ?? 'Workspace'}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-5 shrink-0">
            {user && progress ? (
              <>
                <button
                  type="button"
                  onClick={() => handleNav('daily')}
                  className="flex items-center gap-1.5 text-sm font-medium text-slate-700 hover:text-orange-600 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  title="Current learning streak"
                >
                  <Flame className="w-4 h-4 text-orange-500" />
                  <span className="font-mono tabular-nums font-semibold">
                    {progress.currentStreak}d
                  </span>
                  <span className="hidden sm:inline text-slate-500">streak</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleNav('achievements')}
                  className="flex items-center gap-1.5 text-sm font-medium text-slate-700 hover:text-[#5B4FE9] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  title="Total XP earned"
                >
                  <Sparkles className="w-4 h-4 text-[#5B4FE9]" />
                  <span className="font-mono tabular-nums font-semibold">
                    {progress.xp.toLocaleString()}
                  </span>
                  <span className="text-slate-500">XP</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => handleNav('auth')}
                className="px-4 py-2 rounded-xl bg-[#5B4FE9] text-white text-xs font-semibold hover:bg-indigo-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Sign In to Save
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
