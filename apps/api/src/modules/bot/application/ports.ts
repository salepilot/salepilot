import type { BotActivity, BotConfigBody, BotConfigRecord, BotConfigVersionRecord, BotHistoryItem, BotRunState, BotSource, CatalogCandidate, HandoffReason } from '../domain/types.js';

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
 * ¿Hay quien responda por el bot? Es `true` solo con el modelo de lenguaje configurado (`LlmPort.available()`). Con `false` el estado
 * del bot se guarda y se muestra, pero toda conversación pasa a una persona y ningún mensaje queda sin atender.
 */
export interface BotResponder {
  available(): boolean;
}

/** Productos reales del catálogo del negocio (lectura pública: activos y visibles) que el bot puede mencionar. */
export interface CatalogLookup {
  /** `text` es lo reciente que dijo el cliente y `terms` sus palabras con significado; sin coincidencias, los más populares. */
  candidates(tenantId: string, text: string, terms: readonly string[]): Promise<CatalogCandidate[]>;
}

/** Cupo mensual de `ai_tokens` del plan: se mira antes de llamar al modelo y se cobra lo que informa el proveedor. */
export interface AiMeter {
  /** 402 `plan_limit_reached` si el cupo del mes ya se gastó (o `trial_expired`). */
  ensureBudget(tenantId: string): Promise<void>;
  charge(tenantId: string, tokens: number): Promise<void>;
}

/** Nombre del negocio (lo implementa el módulo de acceso vía `compose.ts`). */
export interface BusinessDirectory {
  nameOf(tenantId: string): Promise<string | null>;
}

/** Turnos del bot por conversación y hora: lanza 429 si un contacto abusa; quien llama traspasa a una persona. */
export interface TurnLimiter {
  hit(tenantId: string, conversationId: string): Promise<void>;
}

/** Frecuencia de las pruebas del simulador: 429 si hay demasiadas seguidas por persona. */
export interface SimulationLimiter {
  hit(tenantId: string, userId: string): Promise<void>;
}

/** Lo que el servidor exige del plan: la función `bot.simulator.ai` (402 si no está incluida o la prueba venció). */
export interface BotEntitlements extends WriteGate {
  requireFeature(tenantId: string, feature: 'bot.simulator.ai'): Promise<void>;
}

/** La conversación tal como la ve el bot al responder. */
export interface BotConversationContext {
  status: 'bot_active' | 'waiting_agent' | 'agent_active' | 'closed';
  channel: string;
  /** Hay algo que escribió el cliente y el bot todavía no leyó. */
  lastIsCustomer: boolean;
  /** Hasta qué mensaje del cliente incluye este contexto; se confirma con `markSeen`. */
  inboundSeq: number;
  /** Mensajes seguidos que el bot no pudo responder. */
  unanswered: number;
  /** Mensajes recientes en orden cronológico (cliente, bot y equipo; sin avisos del sistema). */
  history: BotHistoryItem[];
}

/**
 * Lo que el bot hace sobre una conversación: lo implementa el módulo `conversations` vía `compose.ts` (el bot nunca toca sus datos).
 * Enviar por el canal, traspasar y avisar al panel son efectos de ese módulo.
 */
export interface BotConversations {
  /** Toma el turno de responder esta conversación (un solo bot a la vez); `false` si otro ya la está atendiendo. */
  claim(tenantId: string, conversationId: string): Promise<boolean>;
  release(tenantId: string, conversationId: string): Promise<void>;
  load(tenantId: string, conversationId: string): Promise<BotConversationContext | null>;
  /** El bot ya atendió lo leído hasta `inboundSeq`; lo posterior sigue pendiente. */
  markSeen(tenantId: string, conversationId: string, inboundSeq: number): Promise<void>;
  /** Envía la respuesta por el mismo canal con autor `bot`; la conversación sigue con el bot. */
  reply(tenantId: string, conversationId: string, reply: { text: string; sources: BotSource[]; confidence: number | null; unanswered: number }): Promise<void>;
  /**
   * Registra el traspaso con su motivo. Con `deferred` la conversación sigue con el bot (el equipo está fuera de horario); si no, pasa a
   * la cola del equipo. Envía `text` al cliente si lo hay y, con `notice`, deja el aviso de sistema en el hilo.
   */
  handoff(
    tenantId: string,
    conversationId: string,
    handoff: { reason: HandoffReason; deferred: boolean; callbackOffered: boolean; text: string | null; notice: 'bot_paused' | null },
  ): Promise<void>;
}
