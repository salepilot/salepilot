import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react';
import { useLocation, useNavigate, useNavigationType } from 'react-router-dom';
import type { Location, NavigationType } from 'react-router-dom';
import {
  createHistoryState,
  previousEntry,
  reduceHistory,
  toHistoryEntry,
  type NavigationHistoryAction,
  type NavigationHistoryEntry,
  type NavigationHistoryState,
} from './historyStack';

export interface NavigationHistoryValue {
  /** Pila completa de destinos internos; el cursor marca la entrada actual. */
  readonly entries: readonly NavigationHistoryEntry[];
  /** `true` cuando existe una pantalla anterior dentro de la app. */
  readonly canGoBack: boolean;
  /** Destino al que volvería «Atrás», o `null` si no hay historial interno. */
  readonly previous: NavigationHistoryEntry | null;
}

const EMPTY_HISTORY: NavigationHistoryValue = {
  entries: [],
  canGoBack: false,
  previous: null,
};

const NavigationHistoryContext = createContext<NavigationHistoryValue>(EMPTY_HISTORY);

const toHistoryAction = (type: NavigationType): NavigationHistoryAction => {
  if (type === 'REPLACE') return 'REPLACE';
  if (type === 'PUSH') return 'PUSH';
  return 'POP';
};

const toValue = (state: NavigationHistoryState): NavigationHistoryValue => ({
  entries: state.entries,
  canGoBack: state.index > 0,
  previous: previousEntry(state),
});

/**
 * Almacén externo mínimo: la pila se actualiza al cambiar de ubicación y React se suscribe a ella
 * con `useSyncExternalStore`. Así el proveedor no encadena renders con `setState` dentro de un efecto.
 */
interface HistoryStore {
  readonly subscribe: (listener: () => void) => () => void;
  readonly getSnapshot: () => NavigationHistoryValue;
  readonly update: (location: Location, action: NavigationHistoryAction) => void;
}

const createHistoryStore = (initialLocation: Location): HistoryStore => {
  let state = createHistoryState(toHistoryEntry(initialLocation));
  let value = toValue(state);
  const listeners = new Set<() => void>();

  return {
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getSnapshot: () => value,
    update: (location, action) => {
      const nextState = reduceHistory(state, toHistoryEntry(location), action);
      if (nextState === state) return;
      state = nextState;
      value = toValue(state);
      listeners.forEach((listener) => listener());
    },
  };
};

/**
 * Mantiene la pila de navegación de una superficie (panel, tienda o marketing).
 * Debe montarse dentro del router y por encima de las rutas que usan `useBackNavigation`.
 */
export const NavigationHistoryProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const location = useLocation();
  const navigationType = useNavigationType();
  const [store] = useState(() => createHistoryStore(location));

  useEffect(() => {
    store.update(location, toHistoryAction(navigationType));
  }, [store, location, navigationType]);

  const value = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);

  return (
    <NavigationHistoryContext.Provider value={value}>{children}</NavigationHistoryContext.Provider>
  );
};

/** Lectura de la pila (para indicadores o diagnósticos); la acción recomendada es `useBackNavigation`. */
export const useNavigationHistory = (): NavigationHistoryValue =>
  useContext(NavigationHistoryContext);

export interface BackNavigationOptions {
  /** `true` (por defecto): el retorno de respaldo no deja la pantalla actual en el historial. */
  readonly replace?: boolean;
}

export interface BackNavigation {
  /**
   * Vuelve a la pantalla anterior cuando existe historial interno; si no (enlace directo,
   * recarga o pestaña nueva), navega a `fallbackPath` para no salir de la app.
   */
  readonly goBack: (fallbackPath: string, options?: BackNavigationOptions) => void;
  readonly canGoBack: boolean;
  readonly previous: NavigationHistoryEntry | null;
}

/**
 * Retorno por historial (back-stack): prioriza la entrada anterior real y usa la ruta padre solo
 * como respaldo. Así se conservan filtros, búsqueda y paginación de la pantalla de origen.
 */
export const useBackNavigation = (): BackNavigation => {
  const navigate = useNavigate();
  const { canGoBack, previous } = useNavigationHistory();

  const goBack = useCallback(
    (fallbackPath: string, options?: BackNavigationOptions) => {
      if (canGoBack) {
        navigate(-1);
        return;
      }
      navigate(fallbackPath, { replace: options?.replace ?? true });
    },
    [canGoBack, navigate],
  );

  return useMemo(() => ({ goBack, canGoBack, previous }), [canGoBack, goBack, previous]);
};
