import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ACTIVITY_BROADCAST_THROTTLE_MS,
  ACTIVITY_EVENTS,
  INACTIVITY_LIMIT_MS,
  INACTIVITY_TICK_MS,
  INACTIVITY_WARNING_MS,
} from './auth.session.constants';

type InactivityGuardOptions = {
  /** Solo hay reloj con una sesión activa. */
  enabled: boolean;
  /** Se llama una vez al agotarse el tiempo. */
  onExpire: () => void;
  /** Avisa a las otras pestañas de que hubo actividad (ya limitado en frecuencia). */
  onActivity: () => void;
};

type InactivityGuard = {
  /** Segundos que faltan para el cierre; null mientras no hay aviso. */
  secondsLeft: number | null;
  /** Confirmación explícita de la persona («Continuar sesión»). */
  keepAlive: () => void;
  /** Actividad detectada en otra pestaña. */
  registerRemoteActivity: () => void;
};

/**
 * Reloj de inactividad. El plazo se calcula con la última actividad (no se reinicia al
 * mostrar el aviso) y, con el aviso abierto, la actividad pasiva no lo cierra: solo
 * «Continuar sesión» o actividad en otra pestaña lo hacen, para no perder el clic en «Cerrar sesión».
 */
export const useInactivityGuard = ({ enabled, onExpire, onActivity }: InactivityGuardOptions): InactivityGuard => {
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const lastActivityRef = useRef<number>(0);
  const lastBroadcastRef = useRef<number>(0);
  const warningRef = useRef(false);
  const onExpireRef = useRef(onExpire);
  const onActivityRef = useRef(onActivity);

  useEffect(() => {
    onExpireRef.current = onExpire;
    onActivityRef.current = onActivity;
  }, [onExpire, onActivity]);

  const clearWarning = useCallback(() => {
    warningRef.current = false;
    setSecondsLeft(null);
  }, []);

  const keepAlive = useCallback(() => {
    const now = Date.now();
    lastActivityRef.current = now;
    lastBroadcastRef.current = now;
    clearWarning();
    onActivityRef.current();
  }, [clearWarning]);

  const registerRemoteActivity = useCallback(() => {
    lastActivityRef.current = Date.now();
    clearWarning();
  }, [clearWarning]);

  useEffect(() => {
    if (!enabled) {
      warningRef.current = false;
      return;
    }

    lastActivityRef.current = Date.now();

    const onPassiveActivity = () => {
      if (warningRef.current) return;
      const now = Date.now();
      lastActivityRef.current = now;
      if (now - lastBroadcastRef.current >= ACTIVITY_BROADCAST_THROTTLE_MS) {
        lastBroadcastRef.current = now;
        onActivityRef.current();
      }
    };

    const check = () => {
      const remaining = INACTIVITY_LIMIT_MS - (Date.now() - lastActivityRef.current);
      if (remaining <= 0) {
        warningRef.current = false;
        setSecondsLeft(null);
        onExpireRef.current();
      } else if (remaining <= INACTIVITY_WARNING_MS) {
        warningRef.current = true;
        setSecondsLeft(Math.ceil(remaining / 1000));
      }
    };

    // Las pestañas en segundo plano frenan los temporizadores: se revisa al volver.
    const onVisible = () => {
      if (document.visibilityState === 'visible') check();
    };

    ACTIVITY_EVENTS.forEach((ev) => window.addEventListener(ev, onPassiveActivity));
    document.addEventListener('visibilitychange', onVisible);
    const interval = window.setInterval(check, INACTIVITY_TICK_MS);

    return () => {
      ACTIVITY_EVENTS.forEach((ev) => window.removeEventListener(ev, onPassiveActivity));
      document.removeEventListener('visibilitychange', onVisible);
      window.clearInterval(interval);
    };
  }, [enabled]);

  return { secondsLeft, keepAlive, registerRemoteActivity };
};
