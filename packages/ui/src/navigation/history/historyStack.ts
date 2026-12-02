/**
 * Pila de historial de la aplicación (patrón back-stack).
 *
 * Guarda solo destinos internos (ruta, query y hash) y su clave de historial. No guarda estado de
 * navegación ni datos de personas: la pila vive en memoria y se reinicia al recargar. Las pantallas
 * que necesitan conservar filtros o paginación ya los llevan en la URL, así que volver a una entrada
 * anterior restaura la vista tal como estaba.
 *
 * La pila conserva las entradas que quedan por delante al retroceder (como el historial del
 * navegador) y mueve un cursor; un `PUSH` nuevo descarta esas entradas futuras.
 */

export interface NavigationHistoryEntry {
  readonly key: string;
  readonly pathname: string;
  readonly search: string;
  readonly hash: string;
}

export interface NavigationHistoryState {
  readonly entries: readonly NavigationHistoryEntry[];
  /** Posición de la entrada actual dentro de `entries`. */
  readonly index: number;
}

export type NavigationHistoryAction = 'PUSH' | 'REPLACE' | 'POP';

/** Tope de entradas en memoria: suficiente para volver varias pantallas sin crecer sin límite. */
export const MAX_HISTORY_ENTRIES = 25;

export const toHistoryEntry = (location: {
  key: string;
  pathname: string;
  search: string;
  hash: string;
}): NavigationHistoryEntry => ({
  key: location.key,
  pathname: location.pathname,
  search: location.search,
  hash: location.hash,
});

export const createHistoryState = (entry: NavigationHistoryEntry): NavigationHistoryState => ({
  entries: [entry],
  index: 0,
});

/** Dos entradas apuntan al mismo destino aunque tengan claves de historial distintas. */
export const isSameDestination = (
  left: NavigationHistoryEntry,
  right: NavigationHistoryEntry,
): boolean =>
  left.pathname === right.pathname &&
  left.search === right.search &&
  left.hash === right.hash;

const findLastDestinationIndex = (
  entries: readonly NavigationHistoryEntry[],
  entry: NavigationHistoryEntry,
): number => {
  for (let index = entries.length - 1; index >= 0; index -= 1) {
    const candidate = entries[index];
    if (candidate && isSameDestination(candidate, entry)) return index;
  }
  return -1;
};

const toIndexedState = (
  entries: readonly NavigationHistoryEntry[],
  index: number,
): NavigationHistoryState => ({ entries, index });

/**
 * Aplica un cambio de ubicación a la pila.
 *
 * - `PUSH`: descarta las entradas futuras y apila el destino nuevo. Las entradas consecutivas
 *   idénticas por clave se ignoran para que un efecto repetido no duplique la misma entrada.
 * - `REPLACE`: sustituye la entrada actual (inicios de sesión, redirecciones y filtros).
 * - `POP`: mueve el cursor a la entrada anterior o siguiente. Si el destino no está en la pila
 *   (recarga, enlace externo o retorno de OAuth), la pila se reinicia con él.
 */
export const reduceHistory = (
  state: NavigationHistoryState,
  entry: NavigationHistoryEntry,
  action: NavigationHistoryAction,
): NavigationHistoryState => {
  const current = state.entries[state.index];

  if (action === 'POP') {
    const keyIndex = state.entries.findIndex(
      (candidate) => candidate.key === entry.key && isSameDestination(candidate, entry),
    );
    if (keyIndex >= 0) {
      return keyIndex === state.index ? state : toIndexedState(state.entries, keyIndex);
    }

    // Un POP con una clave desconocida puede venir de una recarga o de un retorno externo:
    // solo se reutiliza una entrada si además coincide el destino exacto.
    const destinationIndex = findLastDestinationIndex(state.entries, entry);
    if (destinationIndex >= 0) {
      return destinationIndex === state.index
        ? state
        : toIndexedState(state.entries, destinationIndex);
    }
    return createHistoryState(entry);
  }

  if (current && current.key === entry.key) return state;

  if (action === 'REPLACE') {
    if (!current) return createHistoryState(entry);
    const entries = state.entries.map((candidate, index) =>
      index === state.index ? entry : candidate,
    );
    return toIndexedState(entries, state.index);
  }

  const entries = [...state.entries.slice(0, state.index + 1), entry];
  const overflow = Math.max(0, entries.length - MAX_HISTORY_ENTRIES);
  const cappedEntries = overflow > 0 ? entries.slice(overflow) : entries;
  return toIndexedState(cappedEntries, cappedEntries.length - 1);
};

/** Entrada a la que volvería «Atrás»; `null` si no hay historial interno. */
export const previousEntry = (state: NavigationHistoryState): NavigationHistoryEntry | null =>
  state.index > 0 ? state.entries[state.index - 1] ?? null : null;
