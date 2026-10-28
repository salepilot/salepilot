import React, { createContext, useContext, useMemo } from 'react';
import type { User } from '@/shared/entitlements';

export interface SessionState {
  user: User | null;
  isAuthenticated: boolean;
  logout: () => Promise<void>;
}

const SessionContext = createContext<SessionState | null>(null);

/**
 * Sesión de la persona, publicada por la capa de aplicación (que la toma de Auth).
 * Así las features leen quién es la persona sin importar de la feature de Auth.
 */
export const SessionProvider: React.FC<SessionState & { children: React.ReactNode }> = ({ user, isAuthenticated, logout, children }) => {
  const value = useMemo<SessionState>(() => ({ user, isAuthenticated, logout }), [user, isAuthenticated, logout]);
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
};

/** Sin proveedor no hay sesión: no se asume ninguna persona ni rol. */
const NO_SESSION: SessionState = { user: null, isAuthenticated: false, logout: async () => undefined };

export const useSession = (): SessionState => useContext(SessionContext) ?? NO_SESSION;
