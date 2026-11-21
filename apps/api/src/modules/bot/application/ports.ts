import type { BotActivity, BotConfigBody, BotConfigRecord, BotConfigVersionRecord, BotRunState } from '../domain/types.js';

export interface Clock {
  now(): Date;
}

export interface WriteGate {
  requireWritable(tenantId: string): Promise<void>;
}

/** Resultado de un cambio condicionado a la versión: `conflict` si otra persona cambió antes, `missing` si el negocio no tiene fila. */
export type Outcome = BotConfigRecord | 'conflict' | 'missing';

/** Configuración y estado del bot de cada negocio. Toda consulta lleva `tenantId`. */
export interface BotConfigStore {
  /** La fila del negocio; si no existe la crea con `initial` (una carrera entre dos peticiones termina en la misma fila). */
  ensure(initial: BotConfigRecord): Promise<BotConfigRecord>;
  find(tenantId: string): Promise<BotConfigRecord | null>;
  /** Guarda el borrador solo si `revision` sigue siendo `expectedRevision`. No toca lo publicado. */
  saveDraft(tenantId: string, draft: BotConfigBody, expectedRevision: number, now: Date): Promise<Outcome>;
  /** Promueve el borrador (el mismo que se validó: `expectedRevision`) y guarda la versión; conserva las últimas `keep`. */
  publish(tenantId: string, expectedRevision: number, version: BotConfigVersionRecord, keep: number, now: Date): Promise<Outcome>;
  /** Guardar y publicar de una vez: borrador y publicado quedan iguales. Con `expectedPublishedRevision`, solo si sigue siendo esa. */
  replaceAndPublish(tenantId: string, config: BotConfigBody, expectedPublishedRevision: number | null, version: BotConfigVersionRecord, keep: number, now: Date): Promise<Outcome>;
  /** Reemplaza el borrador por `draft` solo si `revision` sigue siendo `expectedRevision`; no toca lo publicado. */
  restoreDraft(tenantId: string, draft: BotConfigBody, expectedRevision: number, now: Date): Promise<Outcome>;
  listVersions(tenantId: string): Promise<BotConfigVersionRecord[]>;
  findVersion(tenantId: string, versionId: string): Promise<BotConfigVersionRecord | null>;
  setStatus(tenantId: string, status: BotRunState, now: Date): Promise<BotConfigRecord | 'missing'>;
  getTourCompleted(tenantId: string, userId: string): Promise<boolean>;
  setTourCompleted(tenantId: string, userId: string, completed: boolean, now: Date): Promise<void>;
}

/** Nombre de la persona que publica (lo implementa el módulo de acceso vía `compose.ts`). */
export interface PeopleDirectory {
  nameOf(userId: string): Promise<string | null>;
}

/** Actividad del bot en las conversaciones (la implementa el módulo `conversations` vía `compose.ts`). */
export interface BotActivitySource {
  between(tenantId: string, from: Date, to: Date): Promise<BotActivity>;
}

/**
 * Quien responde por el bot (B16: `LlmPort` con Gemini). Mientras no exista, `available()` es `false`: el estado del bot se guarda y se
 * muestra, pero ninguna conversación nace atendida por un bot que no puede contestar.
 */
export interface BotResponder {
  available(): boolean;
}
