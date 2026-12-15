import { useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext.tsx';
import { AppShell } from './components/AppShell.tsx';
import { CelebrationModal } from './components/CelebrationModal.tsx';
import { LandingPage } from './pages/LandingPage.tsx';
import { AuthPage } from './pages/AuthPage.tsx';
import { DashboardPage } from './pages/DashboardPage.tsx';
import { TopicsPage } from './pages/TopicsPage.tsx';
import { PuzzlePlaygroundPage } from './pages/PuzzlePlaygroundPage.tsx';
import { QuizArenaPage } from './pages/QuizArenaPage.tsx';
import { DailyChallengesPage } from './pages/DailyChallengesPage.tsx';
import { AchievementsPage } from './pages/AchievementsPage.tsx';
import { LearningProgressPage } from './pages/LearningProgressPage.tsx';
import { ProfilePage } from './pages/ProfilePage.tsx';
import type { PageRoute } from './types.ts';

function LearnLoopRouter() {
  const { loading, celebration, dismissCelebration } = useAuth();
  const [route, setRoute] = useState<PageRoute>('home');
  const [selectedTopic, setSelectedTopic] = useState<string>('all');
  const [authTab, setAuthTab] = useState<'login' | 'register'>('login');

  const navigate = (
    nextRoute: PageRoute,
    opts?: { topic?: string; authTab?: 'login' | 'register' },
  ) => {
    if (opts?.topic !== undefined) {
      setSelectedTopic(opts.topic);
    } else if (nextRoute === 'puzzles' || nextRoute === 'quizzes') {
      // Keep selectedTopic if navigating from a topic card; reset only if explicitly omitted from sidebar
    }
    if (opts?.authTab) {
      setAuthTab(opts.authTab);
    }
    setRoute(nextRoute);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const handleShellNavigate = (nextRoute: PageRoute) => {
    if (nextRoute === 'puzzles' || nextRoute === 'quizzes') {
      setSelectedTopic('all');
    }
    navigate(nextRoute);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F7F8FC]">
        <div className="text-sm font-medium text-slate-500">Loading LearnLoop...</div>
      </div>
    );
  }

  return (
    <>
      <AppShell currentRoute={route} onNavigate={handleShellNavigate}>
        {route === 'home' && <LandingPage onNavigate={navigate} />}
        {route === 'auth' && <AuthPage initialTab={authTab} onNavigate={navigate} />}
        {route === 'dashboard' && <DashboardPage onNavigate={navigate} />}
        {route === 'topics' && <TopicsPage onNavigate={navigate} />}
        {route === 'puzzles' && (
          <PuzzlePlaygroundPage initialTopic={selectedTopic} onNavigate={navigate} />
        )}
        {route === 'quizzes' && (
          <QuizArenaPage initialTopic={selectedTopic} onNavigate={navigate} />
        )}
        {route === 'daily' && <DailyChallengesPage onNavigate={navigate} />}
        {route === 'achievements' && <AchievementsPage onNavigate={navigate} />}
        {route === 'progress' && <LearningProgressPage onNavigate={navigate} />}
        {route === 'profile' && <ProfilePage onNavigate={navigate} />}
      </AppShell>
      <CelebrationModal celebration={celebration} onClose={dismissCelebration} />
    </>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <LearnLoopRouter />
    </AuthProvider>
  );
}
