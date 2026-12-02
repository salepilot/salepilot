import type { EventPublisher, PanelEvent } from '../application/ports.js';

export interface StoredEvent {
  /** Creciente por negocio y sobrevive a un reinicio (parte de la hora): con `Last-Event-ID` el panel reanuda sin perder ni repetir. */
  id: number;
  type: PanelEvent['type'];
  data: PanelEvent['data'];
}

export type Listener = (event: StoredEvent) => void;

export interface EventBus extends EventPublisher {
  /** Se suscribe a los eventos de un negocio; devuelve la función para cancelar. */
  subscribe(tenantId: string, listener: Listener): () => void;
  /** Eventos retenidos del negocio con id mayor a `afterId`, del más antiguo al más nuevo. */
  since(tenantId: string, afterId: number): StoredEvent[];
}

/** PROPUESTA (ajustable): eventos retenidos por negocio para reanudar una conexión caída. */
export const EVENT_REPLAY_LIMIT = 100;

/**
 * Bus en proceso: basta con una sola instancia del API. Con varias se pasa a un canal compartido (change streams de
 * Mongo o Redis) sin tocar a quien publica ni a quien escucha. Solo guarda `conversationId` y `messageId`: nunca datos personales.
 */
export const createEventBus = (now: () => number = Date.now): EventBus => {
  const listeners = new Map<string, Set<Listener>>();
  const history = new Map<string, StoredEvent[]>();
  const counters = new Map<string, number>();

  return {
    publish: (event) => {
      // El id nunca baja, ni siquiera tras un reinicio: arranca en la hora (ms) y sube de uno en uno si hay varios en el mismo instante.
      const id = Math.max((counters.get(event.tenantId) ?? 0) + 1, now());
      counters.set(event.tenantId, id);
      const stored: StoredEvent = { id, type: event.type, data: event.data };
      const kept = history.get(event.tenantId) ?? [];
      kept.push(stored);
      if (kept.length > EVENT_REPLAY_LIMIT) kept.shift();
      history.set(event.tenantId, kept);
      for (const listener of listeners.get(event.tenantId) ?? []) listener(stored);
    },
    subscribe: (tenantId, listener) => {
      const set = listeners.get(tenantId) ?? new Set<Listener>();
      set.add(listener);
      listeners.set(tenantId, set);
      return () => {
        set.delete(listener);
      };
    },
    since: (tenantId, afterId) => (history.get(tenantId) ?? []).filter((event) => event.id > afterId),
  };
};
