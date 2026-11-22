import { createContext, useContext } from 'react';
import type { CpPermission } from '@salepilot/auth-rbac';
import type { SessionSnapshot, SessionStore } from './sessionStore';

export interface SessionContextValue extends SessionSnapshot {
  clearNotice: SessionStore['clearNotice'];
  keepAlive: SessionStore['keepAlive'];
  retryRestore: SessionStore['retryRestore'];
  establish: SessionStore['establish'];
  updateAccount: SessionStore['updateAccount'];
  signOut: SessionStore['signOut'];
  /** Solo UX: el servidor decide. Sin sesión, siempre false. */
  can: (permission: CpPermission) => boolean;
}

export const SessionContext = createContext<SessionContextValue | undefined>(undefined);

const MISSING_PROVIDER = 'useSession requiere SessionProvider';

export const useSession = (): SessionContextValue => {
  const context = useContext(SessionContext);
  if (!context) throw new Error(MISSING_PROVIDER);
  return context;
};
