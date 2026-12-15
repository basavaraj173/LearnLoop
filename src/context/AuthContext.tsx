import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest, getLocalDateKey, setAuthToken } from '../lib/api.ts';
import type { CelebrationPayload, UserProfile, UserProgressSummary } from '../types.ts';

interface AuthContextValue {
  user: UserProfile | null;
  progress: UserProgressSummary | null;
  loading: boolean;
  celebration: CelebrationPayload | null;
  dismissCelebration: () => void;
  triggerCelebration: (payload: CelebrationPayload) => void;
  refreshSession: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string, gradeLevel?: string) => Promise<void>;
  loginDemo: () => Promise<void>;
  logout: () => Promise<void>;
  updateProfile: (updates: Partial<UserProfile>) => Promise<void>;
  applyProgressUpdate: (nextProgress: UserProgressSummary) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [progress, setProgress] = useState<UserProgressSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [celebration, setCelebration] = useState<CelebrationPayload | null>(null);

  const refreshSession = useCallback(async () => {
    try {
      const res = await apiRequest<{ user: UserProfile | null; progress: UserProgressSummary | null }>(
        `/api/auth/me?dateKey=${encodeURIComponent(getLocalDateKey())}`,
      );
      setUser(res.user);
      setProgress(res.progress);
    } catch {
      setUser(null);
      setProgress(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshSession();
  }, [refreshSession]);

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await apiRequest<{ user: UserProfile; token: string }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setAuthToken(res.token);
      setUser(res.user);
      await refreshSession();
    },
    [refreshSession],
  );

  const register = useCallback(
    async (name: string, email: string, password: string, gradeLevel?: string) => {
      const res = await apiRequest<{ user: UserProfile; token: string }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ name, email, password, gradeLevel }),
      });
      setAuthToken(res.token);
      setUser(res.user);
      await refreshSession();
    },
    [refreshSession],
  );

  const loginDemo = useCallback(async () => {
    const res = await apiRequest<{ user: UserProfile; token: string }>('/api/auth/demo', {
      method: 'POST',
    });
    setAuthToken(res.token);
    setUser(res.user);
    await refreshSession();
  }, [refreshSession]);

  const logout = useCallback(async () => {
    await apiRequest('/api/auth/logout', { method: 'POST' });
    setAuthToken(null);
    setUser(null);
    setProgress(null);
  }, []);

  const updateProfile = useCallback(async (updates: Partial<UserProfile>) => {
    const res = await apiRequest<{ user: UserProfile }>('/api/profile', {
      method: 'PUT',
      body: JSON.stringify(updates),
    });
    if (res.user) {
      setUser(res.user);
    }
  }, []);

  const applyProgressUpdate = useCallback((nextProgress: UserProgressSummary) => {
    setProgress(nextProgress);
  }, []);

  const triggerCelebration = useCallback((payload: CelebrationPayload) => {
    if (
      payload.unlockedAchievements.length > 0 ||
      payload.newStreakMilestones.length > 0
    ) {
      setCelebration(payload);
    }
  }, []);

  const dismissCelebration = useCallback(() => {
    setCelebration(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        progress,
        loading,
        celebration,
        dismissCelebration,
        triggerCelebration,
        refreshSession,
        login,
        register,
        loginDemo,
        logout,
        updateProfile,
        applyProgressUpdate,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
