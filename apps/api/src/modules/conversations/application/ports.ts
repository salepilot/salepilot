import type { ConversationChannel, ConversationRecord, ConversationStatus, MessageRecord } from '../domain/types.js';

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
  insert(conversation: ConversationRecord): Promise<void>;
  find(tenantId: string, id: string): Promise<ConversationRecord | null>;
  findOpen(tenantId: string, contactId: string, channel: ConversationChannel): Promise<ConversationRecord | null>;
  list(tenantId: string, query: ListQuery): Promise<Page<ConversationRecord>>;
  /** Aplica el cambio de forma atómica; `conflict` si el estado o la asignación ya no son los esperados. */
  change(tenantId: string, id: string, guard: Guard, change: ConversationChange, now: Date): Promise<ConversationRecord | 'conflict' | 'missing'>;
  /** Registra el último mensaje y lo que depende de él. */
  touch(tenantId: string, id: string, update: TouchUpdate): Promise<ConversationRecord | 'missing'>;
  hasProviderMessage(tenantId: string, providerMessageId: string): Promise<boolean>;
  /** `duplicate` si el `providerMessageId` ya se guardó (reintento del proveedor). */
  insertMessage(message: MessageRecord): Promise<'created' | 'duplicate'>;
  listMessages(tenantId: string, conversationId: string, query: { limit: number; cursor?: string }): Promise<Page<MessageRecord>>;
  setDelivery(tenantId: string, messageId: string, status: MessageRecord['deliveryStatus'], failureCode: string | null): Promise<void>;
}

/** Integrantes que pueden atender conversaciones (activos y con rol de escritura). Lo implementa el equipo vía `compose.ts`. */
export interface TeamDirectory {
  canHandle(tenantId: string, userId: string): Promise<boolean>;
}

/** Busca o crea el contacto por teléfono. Lo implementa el módulo de contactos vía `compose.ts`. */
export interface ContactResolver {
  findOrCreate(tenantId: string, input: { fullName: string; phone: string; channel: ConversationChannel }): Promise<{ id: string; fullName: string; phone: string }>;
}

/** Estado del bot del negocio. Hasta B15 no hay bot: nada responde solo y toda conversación espera a una persona. */
export interface BotState {
  isActive(tenantId: string): Promise<boolean>;
}

/** Envía el mensaje al canal y devuelve el estado inicial de entrega. El adaptador de Meta llega con el resto de B14. */
export interface OutboundSender {
  send(conversation: ConversationRecord, message: MessageRecord): Promise<{ status: 'pending' | 'sent'; providerMessageId: string | null }>;
}

export type PanelEvent =
  | { type: 'message.created'; tenantId: string; data: { conversationId: string; messageId: string } }
  | { type: 'conversation.updated'; tenantId: string; data: { conversationId: string } };

/** Avisos en tiempo real al panel. */
export interface EventPublisher {
  publish(event: PanelEvent): void;
}
