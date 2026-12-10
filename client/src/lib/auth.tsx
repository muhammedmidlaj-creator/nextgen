import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, ApiError } from './api';
import { useI18n, type LangMode } from './i18n';

export type Role = 'user' | 'moderator' | 'admin' | 'owner';
export type AiStyle = 'balanced' | 'concise' | 'detailed' | 'beginner';

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: Role;
  status: string;
  emailVerified: boolean;
  createdAt: string;
}

export interface UserSettings {
  theme: 'dark' | 'light';
  language: LangMode;
  notifications: boolean;
  aiStyle: AiStyle;
  memoryEnabled: boolean;
  saveHistory: boolean;
}

const DEFAULT_SETTINGS: UserSettings = {
  theme: 'dark',
  language: 'both',
  notifications: true,
  aiStyle: 'balanced',
  memoryEnabled: true,
  saveHistory: true,
};

interface AuthValue {
  user: SessionUser | null;
  settings: UserSettings;
  loading: boolean;
  error: string | null;
  isAdmin: boolean;
  refresh: () => Promise<void>;
  login: (email: string, password: string) => Promise<SessionUser>;
  register: (payload: { name: string; email: string; password: string }) => Promise<{ user: SessionUser; verification?: unknown }>;
  logout: () => Promise<void>;
  saveSettings: (patch: Partial<UserSettings>) => Promise<UserSettings>;
  setTheme: (theme: 'dark' | 'light') => void;
  setUser: (user: SessionUser | null) => void;
}

const AuthContext = createContext<AuthValue | null>(null);

function applyTheme(theme: 'dark' | 'light') {
  document.documentElement.setAttribute('data-theme', theme);
  document.documentElement.classList.toggle('dark', theme === 'dark');
}

function readStoredTheme(): 'dark' | 'light' {
  try {
    const stored = window.localStorage.getItem('mj_theme');
    if (stored === 'light' || stored === 'dark') return stored;
  } catch {
    /* ignore */
  }
  return 'dark';
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const { setMode, mode } = useI18n();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [settings, setSettings] = useState<UserSettings>({ ...DEFAULT_SETTINGS, language: mode });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setError(null);
    try {
      const me = await api<{ user: SessionUser | null }>('/auth/me');
      if (!me?.user) {
        setUser(null);
        setLoading(false);
        applyTheme(readStoredTheme());
        return;
      }
      setUser(me.user);
      try {
        const result = await api<{ settings: UserSettings }>('/account/settings');
        const merged = { ...DEFAULT_SETTINGS, ...result.settings };
        setSettings(merged);
        applyTheme(merged.theme);
        setMode(merged.language);
      } catch {
        applyTheme(readStoredTheme());
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setUser(null);
        applyTheme(readStoredTheme());
      } else {
        setError(err instanceof Error ? err.message : 'Could not load session');
      }
    } finally {
      setLoading(false);
    }
  }, [setMode]);

  useEffect(() => {
    applyTheme(readStoredTheme());
    void refresh();
  }, [refresh]);

  const login = useCallback(
    async (email: string, password: string) => {
      const result = await api<{ user: SessionUser }>('/auth/login', { body: { email, password } });
      setUser(result.user);
      await refresh();
      return result.user;
    },
    [refresh],
  );

  const register = useCallback(
    async (payload: { name: string; email: string; password: string }) => {
      const result = await api<{ user: SessionUser; verification?: unknown }>('/auth/register', { body: payload });
      setUser(result.user);
      await refresh();
      return result;
    },
    [refresh],
  );

  const logout = useCallback(async () => {
    try {
      await api('/auth/logout', { method: 'POST' });
    } catch {
      /* session may already be gone */
    }
    setUser(null);
  }, []);

  const saveSettings = useCallback(async (patch: Partial<UserSettings>) => {
    const result = await api<{ settings: UserSettings }>('/account/settings', { method: 'PUT', body: patch });
    const merged = { ...DEFAULT_SETTINGS, ...result.settings };
    setSettings(merged);
    applyTheme(merged.theme);
    setMode(merged.language);
    return merged;
  }, [setMode]);

  const setTheme = useCallback((theme: 'dark' | 'light') => {
    applyTheme(theme);
    try {
      window.localStorage.setItem('mj_theme', theme);
    } catch {
      /* ignore */
    }
    setSettings((prev) => ({ ...prev, theme }));
  }, []);

  const value = useMemo<AuthValue>(
    () => ({
      user,
      settings,
      loading,
      error,
      isAdmin: Boolean(user && (user.role === 'admin' || user.role === 'owner')),
      refresh,
      login,
      register,
      logout,
      saveSettings,
      setTheme,
      setUser,
    }),
    [user, settings, loading, error, refresh, login, register, logout, saveSettings, setTheme],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}

export const ROLE_RANK: Record<Role, number> = { user: 0, moderator: 1, admin: 2, owner: 3 };
