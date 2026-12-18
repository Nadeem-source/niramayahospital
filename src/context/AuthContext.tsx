import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { api } from '../services/api';
import type { SessionUser, UserRole } from '../types/hospital';

interface AuthContextValue {
  user: SessionUser | null;
  token: string | null;
  setSession: (token: string, user: SessionUser) => void;
  login: (role: UserRole, email: string, password: string) => Promise<SessionUser>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  // Security: Bearer session token is kept strictly in React memory (never localStorage/sessionStorage).
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<SessionUser | null>(null);

  const setSession = useCallback((nextToken: string, nextUser: SessionUser) => {
    setToken(nextToken);
    setUser(nextUser);
  }, []);

  const login = useCallback(async (role: UserRole, email: string, password: string) => {
    const res = await api.login({ role, email, password });
    setToken(res.token);
    setUser(res.user);
    return res.user;
  }, []);

  const logout = useCallback(async () => {
    if (token) {
      await api.logout(token).catch(() => undefined);
    }
    setToken(null);
    setUser(null);
  }, [token]);

  return (
    <AuthContext.Provider value={{ user, token, setSession, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider.');
  return ctx;
}
