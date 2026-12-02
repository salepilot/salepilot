import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';
import type { RefObject } from 'react';

/** Intentos de restauración mientras el contenido termina de montarse (≈200 ms). */
const MAX_RESTORE_FRAMES = 12;

interface ScrollTarget {
  readonly read: () => number;
  readonly write: (top: number) => void;
  readonly max: () => number;
}

const readWindowScroll = (): number => {
  if (typeof window === 'undefined') return 0;
  return window.scrollY;
};

const writeWindowScroll = (top: number): void => {
  if (typeof window === 'undefined' || typeof window.scrollTo !== 'function') return;
  window.scrollTo(0, top);
};

const maxWindowScroll = (): number => {
  if (typeof document === 'undefined') return 0;
  const root = document.scrollingElement ?? document.documentElement;
  return root ? root.scrollHeight - window.innerHeight : 0;
};

/**
 * Restaura la posición de cada entrada del historial (back-stack).
 *
 * - Retroceder o avanzar (`POP`) devuelve el contenedor a la posición guardada de esa entrada.
 * - Navegar a una pantalla nueva (`PUSH`) empieza arriba.
 * - Un `REPLACE` que solo cambia la query (filtros, orden, paginación) conserva la posición;
 *   un `REPLACE` que cambia de ruta empieza arriba.
 * - La primera carga no fuerza ninguna posición: respeta la del navegador.
 *
 * Las posiciones viven en memoria, igual que la pila de navegación, y se guardan por
 * `location.key`. Sin argumento restaura el scroll de la ventana; con `containerRef`, el de un
 * elemento con overflow propio (el `main` del panel).
 */
export const useHistoryScrollRestoration = (
  containerRef?: RefObject<HTMLElement | null>,
): void => {
  const location = useLocation();
  const navigationType = useNavigationType();
  const positionsRef = useRef(new Map<string, number>());
  const lastPositionRef = useRef(0);
  const activeKeyRef = useRef(location.key);
  const previousPathnameRef = useRef(location.pathname);
  const isFirstNavigationRef = useRef(true);
  const frameRef = useRef<number | null>(null);

  const getTarget = useCallback((): ScrollTarget | null => {
    if (containerRef) {
      const element = containerRef.current;
      if (!element) return null;
      return {
        read: () => element.scrollTop,
        write: (top) => {
          element.scrollTop = top;
        },
        max: () => element.scrollHeight - element.clientHeight,
      };
    }
    return {
      read: readWindowScroll,
      write: writeWindowScroll,
      max: maxWindowScroll,
    };
  }, [containerRef]);

  // El navegador no debe competir con la restauración propia al usar la ventana.
  useEffect(() => {
    if (containerRef || typeof window === 'undefined') return;
    const previous = window.history.scrollRestoration;
    window.history.scrollRestoration = 'manual';
    return () => {
      window.history.scrollRestoration = previous;
    };
  }, [containerRef]);

  // Guarda la posición de la entrada actual mientras la persona se desplaza.
  useEffect(() => {
    const target = getTarget();
    if (!target) return;

    const key = location.key;
    const listener: HTMLElement | Window = containerRef?.current ?? window;
    const handleScroll = () => {
      // Un listener de la entrada anterior puede recibir el scroll del reset: se ignora.
      if (activeKeyRef.current !== key) return;
      lastPositionRef.current = target.read();
      positionsRef.current.set(key, lastPositionRef.current);
    };

    listener.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      listener.removeEventListener('scroll', handleScroll);
    };
  }, [containerRef, getTarget, location.key]);

  useLayoutEffect(() => {
    const target = getTarget();
    if (!target) return;

    // La primera carga respeta la posición que traiga el navegador.
    if (isFirstNavigationRef.current) {
      isFirstNavigationRef.current = false;
      activeKeyRef.current = location.key;
      previousPathnameRef.current = location.pathname;
      lastPositionRef.current = target.read();
      positionsRef.current.set(location.key, lastPositionRef.current);
      return;
    }

    const previousKey = activeKeyRef.current;
    if (previousKey !== location.key) {
      positionsRef.current.set(previousKey, lastPositionRef.current);
    }
    activeKeyRef.current = location.key;

    const isSamePathname = previousPathnameRef.current === location.pathname;
    previousPathnameRef.current = location.pathname;

    let desired: number;
    if (navigationType === 'POP') {
      desired = positionsRef.current.get(location.key) ?? 0;
    } else if (navigationType === 'REPLACE' && isSamePathname) {
      // Cambiar filtros, orden o paginación no debe saltar al inicio.
      desired = lastPositionRef.current;
      positionsRef.current.set(location.key, desired);
    } else {
      desired = 0;
    }

    if (frameRef.current !== null) {
      window.cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
    }

    let attempts = 0;
    const restore = () => {
      frameRef.current = null;
      const currentTarget = getTarget();
      if (!currentTarget) return;

      if (desired === 0 && currentTarget.max() <= 0) {
        lastPositionRef.current = 0;
        positionsRef.current.set(location.key, 0);
        return;
      }

      currentTarget.write(desired);
      const actual = currentTarget.read();
      lastPositionRef.current = actual;
      positionsRef.current.set(location.key, actual);

      const reached = desired === 0 || Math.abs(actual - desired) < 1;
      attempts += 1;
      if (reached || attempts >= MAX_RESTORE_FRAMES) return;
      frameRef.current = window.requestAnimationFrame(restore);
    };
    frameRef.current = window.requestAnimationFrame(restore);

    return () => {
      if (frameRef.current !== null) {
        window.cancelAnimationFrame(frameRef.current);
        frameRef.current = null;
      }
    };
  }, [getTarget, location.key, location.pathname, navigationType]);
};
