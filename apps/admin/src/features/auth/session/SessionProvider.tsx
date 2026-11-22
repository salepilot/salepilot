import { useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';
import { authorize } from '@salepilot/auth-rbac';
import { SessionContext, type SessionContextValue } from './SessionContext';
import { createSessionStore, type SessionStore } from './sessionStore';

/**
 * Sesión del Control Plane. Restaura al cargar con UN solo POST /cp/auth/refresh, renueva ~60 s antes de vencer y
 * cierra por inactividad; todo vive en `sessionStore` (fuera del render). Las pruebas pueden inyectar su propio store.
 */
export const SessionProvider = ({ children, store: injected }: { children: ReactNode; store?: SessionStore }) => {
  const [store] = useState(() => injected ?? createSessionStore());
  useEffect(() => store.start(), [store]);
  const snapshot = useSyncExternalStore(store.subscribe, store.getSnapshot);
  const { account } = snapshot;

  const value = useMemo<SessionContextValue>(
    () => ({
      ...snapshot,
      clearNotice: store.clearNotice,
      keepAlive: store.keepAlive,
      retryRestore: store.retryRestore,
      establish: store.establish,
      updateAccount: store.updateAccount,
      signOut: store.signOut,
      // `permissions` ya son los efectivos del servidor (rol más extras): `authorize` aplica además la regla de los no concedibles.
      can: (permission) =>
        account !== null && authorize({ accountId: account.id, role: account.role, extraPermissions: account.permissions }, permission).allowed,
    }),
    [snapshot, store, account],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
};
