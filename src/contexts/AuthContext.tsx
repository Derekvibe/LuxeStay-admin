'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  ApiRequestError,
  authRequest,
  logoutRequest,
  refreshSession,
  sessionRequest,
  setSessionListener,
} from '@/lib/api';
import type { User } from '@/lib/types';

interface AuthContextType {
  user: User | null;
  isOwner: boolean;
  isManager: boolean;
  /** Owner or manager: may use the management console. */
  isManagement: boolean;
  isStaff: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<{ ok: true; user: User } | { ok: false; error: string }>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<User>;
  logout: () => Promise<void>;
  setUser: (user: User) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

/** Where each role lands after signing in. */
export function homeFor(user: User) {
  if (user.mustChangePassword) return '/change-password';
  return user.role === 'STAFF' ? '/staff' : '/';
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    setSessionListener(setUser);
    refreshSession().finally(() => setIsLoading(false));
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    try {
      const session = await authRequest('/api/auth/login', { email, password });
      setUser(session.user);
      return { ok: true as const, user: session.user };
    } catch (err) {
      return {
        ok: false as const,
        error: err instanceof ApiRequestError ? err.message : 'Unable to reach the server.',
      };
    }
  }, []);

  const changePassword = useCallback(async (currentPassword: string, newPassword: string) => {
    const session = await sessionRequest('/api/auth/change-password', { currentPassword, newPassword });
    setUser(session.user);
    return session.user;
  }, []);

  const logout = useCallback(async () => {
    await logoutRequest().catch(() => undefined);
    setUser(null);
  }, []);

  const role = user?.role;
  return (
    <AuthContext.Provider
      value={{
        user,
        isOwner: role === 'OWNER',
        isManager: role === 'MANAGER',
        isManagement: role === 'OWNER' || role === 'MANAGER',
        isStaff: role === 'STAFF',
        isLoading,
        login,
        changePassword,
        logout,
        setUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
};
