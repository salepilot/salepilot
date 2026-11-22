import { getApiBaseUrl } from './baseUrl';
import { ApiError, apiErrorFromResponse } from './errors';
import { cpSessionSchema, type CpSession } from './schemas';
import { setAccessToken } from './tokenStore';

/** Nombre del candado entre pestañas: el refresh rota en cada uso y reutilizar uno usado cierra la sesión (401). */
const REFRESH_LOCK = 'salepilot-cp-refresh';
/** Canal entre pestañas. Solo viajan señales sin datos: ninguna pestaña recibe tokens ni cuentas de otra. */
const CHANNEL_NAME = 'salepilot-cp-session';

/** `activity`: hubo actividad humana en otra pestaña (sin datos): evita cerrar por inactividad a quien trabaja en otra. */
export type SessionSignal = 'refreshed' | 'signed-out' | 'activity';

type SessionLostListener = () => void;
type SessionRenewedListener = (session: CpSession) => void;

let lostListener: SessionLostListener | null = null;
let renewedListener: SessionRenewedListener | null = null;
let inFlight: Promise<CpSession | null> | null = null;

/** La sesión se perdió (refresh rechazado): quien monta la sesión decide qué mostrar. */
export const onSessionLost = (listener: SessionLostListener | null): void => {
  lostListener = listener;
};
/** El refresh trajo una sesión nueva: la sesión actualiza cuenta, permisos y temporizador. */
export const onSessionRenewed = (listener: SessionRenewedListener | null): void => {
  renewedListener = listener;
};

const channel: BroadcastChannel | null = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(CHANNEL_NAME);

export const announce = (signal: SessionSignal): void => {
  channel?.postMessage(signal);
};

/** Escucha las señales de otras pestañas. Devuelve la función que deja de escuchar. */
export const listenSignals = (listener: (signal: SessionSignal) => void): (() => void) => {
  if (!channel) return () => undefined;
  const handler = (event: MessageEvent): void => {
    if (event.data === 'refreshed' || event.data === 'signed-out' || event.data === 'activity') listener(event.data);
  };
  channel.addEventListener('message', handler);
  return () => channel.removeEventListener('message', handler);
};

const postRefresh = async (): Promise<CpSession> => {
  const response = await globalThis.fetch(`${getApiBaseUrl()}/cp/auth/refresh`, {
    method: 'POST',
    credentials: 'include',
    headers: { Accept: 'application/json', 'X-Requested-With': 'SalePilot-Client' },
  });
  if (!response.ok) throw await apiErrorFromResponse(response);
  return cpSessionSchema.parse(await response.json());
};

/** Con Web Locks, las pestañas refrescan una por una; sin ellas, cada pestaña ya serializa las suyas con `inFlight`. */
const withExclusiveLock = async <T,>(task: () => Promise<T>): Promise<T> => {
  if (typeof navigator !== 'undefined' && navigator.locks) {
    return await navigator.locks.request(REFRESH_LOCK, task);
  }
  return task();
};

/**
 * Restaura o renueva la sesión con la cookie de refresh. Un solo refresh en vuelo a la vez: las llamadas
 * simultáneas (varias consultas con 401, el modo estricto de React) comparten la misma petición.
 * Devuelve la sesión o null si el servidor la rechazó (sesión revocada o vencida).
 */
export const refreshSession = (): Promise<CpSession | null> => {
  if (inFlight) return inFlight;
  inFlight = withExclusiveLock(postRefresh)
    .then((session) => {
      setAccessToken(session.accessToken);
      renewedListener?.(session);
      announce('refreshed');
      return session;
    })
    .catch((error: unknown) => {
      // Solo un rechazo de credenciales (401/403) cierra la sesión; un fallo de red, un 429 o un 5xx se propagan
      // para mostrar «sin conexión» o el error con reintento, sin expulsar a la persona.
      if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
        setAccessToken(null);
        lostListener?.();
        return null;
      }
      throw error;
    })
    .finally(() => {
      inFlight = null;
    });
  return inFlight;
};

/** Token nuevo para reintentar una petición; null si no hay sesión. */
export const refreshAccessToken = async (): Promise<string | null> => {
  try {
    const session = await refreshSession();
    return session ? session.accessToken : null;
  } catch {
    return null;
  }
};
