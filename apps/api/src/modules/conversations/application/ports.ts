import type { components } from '@salepilot/contract';
import type { ConversationChannel, ConversationRecord, ConversationStatus, HandoffReason, MessageRecord } from '../domain/types.js';

export interface Clock {
  now(): Date;
}

export interface WriteGate {
  requireWritable(tenantId: string): Promise<void>;
}

export interface ListQuery {
  status?: ConversationStatus;
  /** `null` = sin asignar; un id = esa persona. */
  assigneeId?: string | null;
  unreplied?: boolean;
  /** Texto ya normalizado (sin tildes, en minúsculas). */
  text?: string;
  sort: 'newest' | 'oldest';
  limit: number;
  cursor?: string;
}

export interface Page<T> {
  items: T[];
  next: string | null;
}

/** Cambio condicionado: solo se aplica si la conversación sigue en uno de estos estados (y con esa persona asignada). */
export interface Guard {
  statuses: readonly ConversationStatus[];
  /** `'any'` no mira la asignación. */
  assigneeId: string | null | 'any';
}

export interface ConversationChange {
  status?: ConversationStatus;
  assigneeId?: string | null;
  unreadCount?: number;
  awaitingReplySince?: Date | null;
  handoffReason?: HandoffReason | null;
  handoffRequestedAt?: Date | null;
  handoffDeferred?: boolean;
  callbackOffered?: boolean;
  callbackRequestedAt?: Date | null;
  callbackPreferredAt?: Date | null;
  botUnanswered?: number;
}

export interface TouchUpdate {
  message: MessageRecord;
  preview: string;
  /** `reset` deja el contador en 0 (una persona respondió); un número lo suma. */
  unread: 'reset' | number;
  awaitingReplySince: Date | null | 'keep';
  windowEndsAt: Date | null | 'keep';
}

/** Conversaciones y mensajes de cada negocio. Toda consulta lleva `tenantId`. */
export interface ConversationStore {
  /** `exists` si ese contacto ya tiene una conversación abierta en ese canal (dos primeros mensajes a la vez). */
  insert(conversation: ConversationRecord): Promise<'created' | 'exists'>;
  find(tenantId: string, id: string): Promise<ConversationRecord | null>;
  /** Con `channelId` solo cuenta la conversación de ese canal conectado; sin él, la de cualquier canal de ese tipo. */
  findOpen(tenantId: string, contactId: string, channel: ConversationChannel, channelId?: string | null): Promise<ConversationRecord | null>;
  list(tenantId: string, query: ListQuery): Promise<Page<ConversationRecord>>;
  /** Aplica el cambio de forma atómica; `conflict` si el estado o la asignación ya no son los esperados. */
  change(tenantId: string, id: string, guard: Guard, change: ConversationChange, now: Date): Promise<ConversationRecord | 'conflict' | 'missing'>;
  /**
   * Registra un mensaje y lo que depende de él, una sola vez por mensaje (`duplicate` si ya estaba aplicado). Es atómico y
   * nunca retrocede: un mensaje anterior a lo ya registrado no cambia la vista previa, la fecha ni los pendientes.
   */
  touch(tenantId: string, id: string, update: TouchUpdate): Promise<ConversationRecord | 'missing' | 'duplicate'>;
  findProviderMessage(tenantId: string, providerMessageId: string): Promise<MessageRecord | null>;
  /**
   * Supresión de datos de un contacto: cierra y anonimiza sus conversaciones y suprime sus mensajes. Devuelve las
   * conversaciones afectadas y las claves de sus archivos, para retirarlos del almacenamiento.
   */
  anonymizeContact(tenantId: string, contactId: string): Promise<{ conversationIds: string[]; mediaKeys: string[] }>;
  /** El bot ya leyó los mensajes del cliente hasta `seq`; los posteriores siguen pendientes. */
  markBotSeen(tenantId: string, id: string, seq: number): Promise<void>;
  /** `duplicate` si el `providerMessageId` ya se guardó (reintento del proveedor). */
  insertMessage(message: MessageRecord): Promise<'created' | 'duplicate'>;
  listMessages(tenantId: string, conversationId: string, query: { limit: number; cursor?: string }): Promise<Page<MessageRecord>>;
  setDelivery(tenantId: string, messageId: string, status: MessageRecord['deliveryStatus'], failureCode: string | null, providerMessageId?: string | null): Promise<void>;
  /**
   * Estado de entrega que informa el proveedor. Solo avanza (pending, sent, delivered, read; failed solo desde pending o sent):
   * un aviso tardío o repetido no retrocede nada. Devuelve la conversación si el mensaje cambió; null si no existe o no avanza.
   */
  setDeliveryByProvider(tenantId: string, providerMessageId: string, status: 'sent' | 'delivered' | 'read' | 'failed', failureCode: string | null): Promise<{ conversationId: string } | null>;
  /** Hora de un mensaje por su id del proveedor (para la marca de lectura por `mid`); `null` si no existe. */
  findProviderMessageTime(tenantId: string, providerMessageId: string): Promise<Date | null>;
  /**
   * Marca `read` lo que enviamos a esa persona por ese canal hasta `upTo` (`pending`, `sent` o `delivered`; nunca `failed`).
   * Devuelve las conversaciones donde algo cambió.
   */
  markReadThrough(tenantId: string, target: { channel: ConversationChannel; channelId: string; contactPhone: string }, upTo: Date): Promise<string[]>;
  /** Actividad del bot entre dos fechas (para las métricas del bot). */
  botActivity(tenantId: string, from: Date, to: Date): Promise<BotActivitySummary>;
  /** Mensajes del mes (cliente, bot y personas; sin avisos del sistema) desde `since`: es lo que mide el límite `messages_month`. */
  countMessagesSince(tenantId: string, since: Date): Promise<number>;
  /** Conversación no cerrada más reciente del contacto con actividad desde `since`; `null` si no hay. */
  findLatestOpenOfContact(tenantId: string, contactId: string, since: Date): Promise<string | null>;
  /** Toma el candado del bot (un turno a la vez); `false` si otro turno lo tiene y no ha vencido (`staleBefore`). */
  claimBot(tenantId: string, id: string, now: Date, staleBefore: Date): Promise<boolean>;
  releaseBot(tenantId: string, id: string): Promise<void>;
  /**
   * Conversaciones del bot con algo del cliente sin leer, quietas desde antes de `before` (entre todos los negocios, para el
   * trabajo de recuperación: un reinicio del servidor pudo cortar el turno del bot).
   */
  listStaleBotTurns(before: Date, limit: number): Promise<Array<{ tenantId: string; id: string }>>;
}

/** Solicitudes de devolución de llamada (una pendiente por conversación). */
export interface CallbackRecord {
  id: string;
  tenantId: string;
  conversationId: string;
  contactName: string;
  contactPhone: string;
  preferredAt: Date;
  notes: string;
  status: 'pending' | 'done' | 'cancelled';
  createdById: string;
  createdAt: Date;
}

export interface CallbackStore {
  /** Supresión de datos: anonimiza nombre, teléfono y notas de las solicitudes de esas conversaciones. */
  anonymize(tenantId: string, conversationIds: readonly string[]): Promise<void>;
  findPending(tenantId: string, conversationId: string): Promise<CallbackRecord | null>;
  /** `duplicate` si ya hay una pendiente para la conversación (una carrera entre dos peticiones iguales). */
  insert(callback: CallbackRecord): Promise<'created' | 'duplicate'>;
}

/** ¿Hay personas del equipo en ese instante por ese canal? Lo implementa el bot (horarios publicados) vía `compose.ts`. */
export interface TeamHours {
  open(tenantId: string, channel: string, at: Date): Promise<boolean>;
}

/** Pone al bot a responder lo que el cliente acaba de escribir; no espera ni lanza (un fallo deja la conversación a una persona). */
export interface BotDispatch {
  inbound(tenantId: string, conversationId: string): void;
}

/** Actividad del bot en un periodo, agregada sobre los mensajes. */
export interface BotActivitySummary {
  /** Conversaciones donde el bot respondió. */
  handled: number;
  /** De ellas, las que además atendió una persona del equipo. */
  handedOff: number;
  /** Conversaciones donde el bot respondió a un mensaje del cliente, y la suma de segundos de su primera respuesta. */
  responses: number;
  responseSecondsTotal: number;
}

/** Archivos entrantes (carpeta privada `{tenantId}/media/`). Los implementa el almacenamiento en `compose.ts`. */
export interface MediaVault {
  /** Guarda el archivo bajo una clave nueva y devuelve la clave. */
  put(tenantId: string, extension: string, contentType: string, bytes: Buffer): Promise<string>;
  remove(key: string): Promise<void>;
  /** Dirección temporal para verlo. */
  readUrl(key: string, expiresSeconds: number): Promise<string>;
}

/** Integrantes que pueden atender conversaciones (activos y con rol de escritura). Lo implementa el equipo vía `compose.ts`. */
export interface TeamDirectory {
  canHandle(tenantId: string, userId: string): Promise<boolean>;
}

/** Busca o crea el contacto por teléfono. Lo implementa el módulo de contactos vía `compose.ts`. */
export interface ContactResolver {
  findOrCreate(
    tenantId: string,
    input: { fullName: string; phone: string; channel: ConversationChannel; resolveName?: () => Promise<string | null> },
  ): Promise<{ id: string; fullName: string; phone: string }>;
}

/**
 * Estado del bot del negocio (lo implementa el módulo `bot` vía `compose.ts`): `true` solo si el negocio lo tiene activo y hay
 * quien responda. Con `false`, toda conversación espera a una persona y ningún mensaje queda sin atender.
 */
export interface BotState {
  isActive(tenantId: string): Promise<boolean>;
  /** `paused`: el negocio lo pausó; `unavailable`: activo pero sin modelo de lenguaje (nadie responde). */
  mode(tenantId: string): Promise<'active' | 'paused' | 'unavailable'>;
}

/** Envía el mensaje al canal y devuelve el estado inicial de entrega. El adaptador de Meta llega con el resto de B14. */
export interface OutboundSender {
  send(conversation: ConversationRecord, message: MessageRecord): Promise<{ status: 'pending' | 'sent'; providerMessageId: string | null }>;
}

/** Carga de order.created, order.status_changed y payment.confirmed (esquema PanelOrderEvent): sin datos personales. */
export type PanelOrderData = components['schemas']['PanelOrderEvent'];

export type PanelEvent =
  | { type: 'message.created'; tenantId: string; data: { conversationId: string; messageId: string } }
  | { type: 'conversation.updated'; tenantId: string; data: { conversationId: string } }
  | { type: 'handoff.requested'; tenantId: string; data: { conversationId: string; reason: HandoffReason; deferred: boolean } }
  | { type: 'order.created' | 'order.status_changed' | 'payment.confirmed'; tenantId: string; data: PanelOrderData }
  | { type: 'booking.created' | 'booking.updated'; tenantId: string; data: components['schemas']['PanelBookingEvent'] }
  | { type: 'waitlist.updated'; tenantId: string; data: components['schemas']['PanelWaitlistEvent'] };

/** Avisos en tiempo real al panel. */
export interface EventPublisher {
  publish(event: PanelEvent): void;
}
