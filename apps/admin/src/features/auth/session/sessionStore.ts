import {
  announce,
  listenSignals,
  onSessionLost,
  onSessionRenewed,
  refreshSession,
  setAccessToken,
  type CpAccount,
  type CpSession,
} from '@/shared/api';
import { nowMs } from '@/shared/lib';
import { requestLogout } from '../api/authApi';
import {
  ACTIVITY_BROADCAST_MS,
  ACTIVITY_EVENTS,
  ACTIVITY_THROTTLE_MS,
  INACTIVITY_LIMIT_SECONDS,
  INACTIVITY_WARNING_SECONDS,
  TOKEN_RENEW_MARGIN_SECONDS,
  TOKEN_RENEW_MIN_SECONDS,
  TOKEN_RENEW_RETRY_SECONDS,
  type SessionNotice,
} from './session.constants';

export type SessionStatus = 'restoring' | 'restore_error' | 'anonymous' | 'authenticated';

export interface SessionSnapshot {
  status: SessionStatus;
  account: CpAccount | null;
  /** Error de la restauración (red o servidor): se muestra con reintento, sin expulsar a la persona. */
  restoreError: unknown;
  /** Por qué terminó la sesión anterior (se muestra una vez en la pantalla de acceso). */
  notice: SessionNotice | null;
  signingOut: boolean;
  /** Segundos que faltan para el cierre por inactividad; null mientras no toca avisar. */
  inactivityRemaining: number | null;
}

export interface SessionStore {
  subscribe: (listener: () => void) => () => void;
  getSnapshot: () => SessionSnapshot;
  /** Registra los oyentes y restaura la sesión (un solo POST /cp/auth/refresh). Devuelve la función que lo deshace. */
  start: () => () => void;
  retryRestore: () => void;
  /** Abre la sesión con la respuesta ya validada del segundo factor. */
  establish: (account: CpAccount, expiresIn: number) => void;
  /** Ajusta datos de la cuenta ya abierta (p. ej. los códigos de recuperación que quedan) sin tocar temporizadores. */
  updateAccount: (patch: Partial<CpAccount>) => void;
  signOut: () => Promise<void>;
  keepAlive: () => void;
  clearNotice: () => void;
}

const INITIAL: SessionSnapshot = {
  status: 'restoring',
  account: null,
  restoreError: null,
  notice: null,
  signingOut: false,
  inactivityRemaining: null,
};

/**
 * Estado de la sesión del Control Plane, fuera de React (patrón de store externo): temporizadores, actividad y
 * restauración no dependen del ciclo de render. El access token vive solo en memoria (`tokenStore`); la cookie de
 * refresh es HttpOnly. La autorización de la UI es una guía: el servidor decide cada petición.
 */
export const createSessionStore = (): SessionStore => {
  let snapshot: SessionSnapshot = INITIAL;
  const listeners = new Set<() => void>();
  let generation = 0;
  let renewTimer: ReturnType<typeof setTimeout> | null = null;
  let inactivityInterval: ReturnType<typeof setInterval> | null = null;
  let stopActivity: (() => void) | null = null;
  let lastActivity = 0;
  let warningVisible = false;
  let lastBroadcast = 0;

  const emit = (patch: Partial<SessionSnapshot>): void => {
    snapshot = { ...snapshot, ...patch };
    listeners.forEach((listener) => listener());
  };

  const clearRenewTimer = (): void => {
    if (renewTimer) clearTimeout(renewTimer);
    renewTimer = null;
  };

  const scheduleRenew = (waitSeconds: number): void => {
    clearRenewTimer();
    renewTimer = setTimeout(
      () => {
        refreshSession().catch(() => {
          // Fallo de red o de servidor: la sesión sigue; se reintenta pronto y, si no, el siguiente 401 renueva.
          if (snapshot.status === 'authenticated') scheduleRenew(TOKEN_RENEW_RETRY_SECONDS);
        });
      },
      Math.max(TOKEN_RENEW_MIN_SECONDS, waitSeconds) * 1000,
    );
  };

  /** Avisa a las otras pestañas (sin datos) de que hubo actividad, como máximo una vez cada pocos segundos. */
  const broadcastActivity = (now: number): void => {
    if (now - lastBroadcast < ACTIVITY_BROADCAST_MS) return;
    lastBroadcast = now;
    announce('activity');
  };

  const resetActivity = (): void => {
    lastActivity = nowMs();
    warningVisible = false;
    broadcastActivity(lastActivity);
    if (snapshot.inactivityRemaining !== null) emit({ inactivityRemaining: null });
  };

  /** Actividad en otra pestaña: la persona sigue trabajando, así que esta tampoco vence (ni conserva el aviso). */
  const registerForeignActivity = (): void => {
    if (snapshot.status !== 'authenticated') return;
    lastActivity = nowMs();
    warningVisible = false;
    if (snapshot.inactivityRemaining !== null) emit({ inactivityRemaining: null });
  };

  const stopWatching = (): void => {
    stopActivity?.();
    stopActivity = null;
    if (inactivityInterval) clearInterval(inactivityInterval);
    inactivityInterval = null;
  };

  const endLocally = (reason: SessionNotice | null): void => {
    clearRenewTimer();
    stopWatching();
    setAccessToken(null);
    warningVisible = false;
    emit({ status: 'anonymous', account: null, notice: reason, inactivityRemaining: null, restoreError: null });
  };

  const signOutWith = async (reason: SessionNotice): Promise<void> => {
    if (snapshot.status !== 'authenticated' || snapshot.signingOut) return;
    emit({ signingOut: true });
    let confirmed = true;
    try {
      await requestLogout();
    } catch {
      confirmed = false;
    }
    announce('signed-out');
    emit({ signingOut: false });
    endLocally(reason === 'signed_out' && !confirmed ? 'signed_out_unconfirmed' : reason);
  };

  /** Inactividad: aviso en los últimos 2 min y cierre al llegar a cero. Solo cuentan clic, tecla, rueda y toque. */
  const watchActivity = (): void => {
    stopWatching();
    if (typeof window === 'undefined') return;
    let lastRead = 0;
    const onActivity = (): void => {
      const now = nowMs();
      // Con el aviso visible solo cuenta «Seguir en la sesión»: un clic suelto no esconde el cierre.
      if (warningVisible || now - lastRead < ACTIVITY_THROTTLE_MS) return;
      lastRead = now;
      lastActivity = now;
      broadcastActivity(now);
    };
    for (const name of ACTIVITY_EVENTS) window.addEventListener(name, onActivity, { passive: true });
    stopActivity = () => {
      for (const name of ACTIVITY_EVENTS) window.removeEventListener(name, onActivity);
    };
    inactivityInterval = setInterval(() => {
      const remaining = INACTIVITY_LIMIT_SECONDS - Math.floor((nowMs() - lastActivity) / 1000);
      if (remaining <= 0) {
        void signOutWith('inactivity');
      } else if (remaining <= INACTIVITY_WARNING_SECONDS) {
        warningVisible = true;
        emit({ inactivityRemaining: remaining });
      }
    }, 1000);
  };

  const establish = (account: CpAccount, expiresIn: number): void => {
    scheduleRenew(expiresIn - TOKEN_RENEW_MARGIN_SECONDS);
    // Una renovación en segundo plano no cuenta como actividad: solo una sesión nueva reinicia el contador.
    if (snapshot.status !== 'authenticated') {
      lastActivity = nowMs();
      warningVisible = false;
      emit({ status: 'authenticated', account, restoreError: null, notice: null, inactivityRemaining: null });
      watchActivity();
    } else {
      emit({ account });
    }
  };

  const restore = (): void => {
    const mine = generation;
    emit({ status: 'restoring', restoreError: null });
    refreshSession()
      .then((session) => {
        if (mine === generation && !session) endLocally(null);
      })
      .catch((error: unknown) => {
        if (mine === generation) emit({ status: 'restore_error', restoreError: error });
      });
  };

  return {
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getSnapshot: () => snapshot,
    start: () => {
      generation += 1;
      onSessionRenewed((session: CpSession) => establish(session.account, session.expiresIn));
      onSessionLost(() => endLocally(snapshot.status === 'authenticated' ? 'revoked' : null));
      // Otra pestaña cerró la sesión: esta también, sin llamar al servidor otra vez.
      const stopSignals = listenSignals((signal) => {
        if (signal === 'signed-out' && snapshot.status === 'authenticated') endLocally('signed_out');
        if (signal === 'activity') registerForeignActivity();
      });
      restore();
      return () => {
        generation += 1;
        stopSignals();
        onSessionRenewed(null);
        onSessionLost(null);
        clearRenewTimer();
        stopWatching();
      };
    },
    retryRestore: restore,
    establish,
    updateAccount: (patch) => {
      if (snapshot.account !== null) emit({ account: { ...snapshot.account, ...patch } });
    },
    signOut: () => signOutWith('signed_out'),
    keepAlive: resetActivity,
    clearNotice: () => {
      if (snapshot.notice !== null) emit({ notice: null });
    },
  };
};
