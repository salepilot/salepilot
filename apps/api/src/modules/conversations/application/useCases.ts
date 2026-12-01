import type { components } from '@salepilot/contract';
import { conversationConflict, forbidden, notFound, outsideWindow, validationFailed } from '../../../shared/errors.js';
import { DeliveryError } from '../../../shared/delivery.js';
import { newId } from '../../../shared/ids.js';
import { INBOUND_MEDIA_MAX_BYTES, detectInboundMedia, type MediaKind } from '../../../shared/media.js';
import { applyHandoff, takeoverFields } from './handoff.js';
import { MEDIA_URL_SECONDS, MESSAGE_TEXT_MAX, ORDER_ORIGIN_WINDOW_DAYS, originReasonOf, previewOf, requestedReasonOf, responseDueAt, windowEndsAt } from '../domain/rules.js';
import type { ConversationChannel, ConversationRecord, ConversationStatus, MessageRecord, MessageType } from '../domain/types.js';
import type {
  BotDispatch,
  BotState,
  CallbackStore,
  Clock,
  ContactResolver,
  ConversationStore,
  EventPublisher,
  MediaVault,
  OutboundSender,
  TeamDirectory,
  TeamHours,
  WriteGate,
} from './ports.js';

export interface ConversationDeps {
  store: ConversationStore;
  team: TeamDirectory;
  contacts: ContactResolver;
  bot: BotState;
  /** Pone al bot a responder lo que el cliente acaba de escribir (en segundo plano). */
  botDispatch: BotDispatch;
  callbacks: CallbackStore;
  teamHours: TeamHours;
  media: MediaVault;
  sender: OutboundSender;
  events: EventPublisher;
  gate: WriteGate;
  clock: Clock;
}

type Schemas = components['schemas'];
export type ConversationView = Schemas['Conversation'];
export type MessageView = Schemas['Message'];

export type PanelRole = 'owner' | 'admin' | 'agent' | 'viewer';
export interface Actor {
  tenantId: string;
  userId: string;
  role: PanelRole;
}

const isManager = (actor: Actor): boolean => actor.role === 'owner' || actor.role === 'admin';

/** Sin tildes ni mayúsculas, para buscar por nombre o teléfono. */
export const normalizeSearch = (text: string): string =>
  text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();

export const toConversationView = (record: ConversationRecord): ConversationView => ({
  id: record.id,
  contactId: record.contactId,
  contactName: record.contactName,
  contactPhone: record.contactPhone,
  channel: record.channel,
  status: record.status,
  assigneeId: record.assigneeId,
  unreadCount: record.unreadCount,
  lastMessageAt: record.lastMessageAt.toISOString(),
  lastMessagePreview: record.lastMessagePreview,
  lastMessageDirection: record.lastMessageDirection,
  handoffReason: requestedReasonOf(record.handoffReason),
  handoffOrigin: originReasonOf(record.handoffReason),
  handoffDeferred: record.handoffDeferred,
  // Ofrecida al diferir el traspaso y todavía sin agendar: una vez agendada, el panel muestra `callbackRequestedAt`.
  callbackAvailable: record.handoffDeferred && record.callbackOffered && record.callbackRequestedAt === null && record.status !== 'closed',
  callbackRequestedAt: record.callbackRequestedAt ? record.callbackRequestedAt.toISOString() : null,
  callbackPreferredAt: record.callbackPreferredAt ? record.callbackPreferredAt.toISOString() : null,
  whatsappWindowEndsAt: record.whatsappWindowEndsAt ? record.whatsappWindowEndsAt.toISOString() : null,
  responseDueAt: responseDueAt(record)?.toISOString() ?? null,
  tags: record.tags,
});

export const toMessageView = (record: MessageRecord): MessageView => ({
  id: record.id,
  conversationId: record.conversationId,
  direction: record.direction,
  author: record.author,
  type: record.type,
  content: record.content,
  // El archivo se ve por una dirección temporal (ver `presentMessage`); la clave de almacenamiento nunca sale.
  mediaUrl: null,
  deliveryStatus: record.deliveryStatus,
  failureCode: record.failureCode,
  ...(record.author === 'bot' ? { sources: record.sources ?? [], confidence: record.confidence ?? null } : {}),
  ...(record.bookingEvent ? { bookingEvent: record.bookingEvent } : {}),
  ...(record.waitlistEvent ? { waitlistEvent: record.waitlistEvent } : {}),
  createdAt: record.createdAt.toISOString(),
});

/** Vista con la dirección temporal del adjunto, si lo hay. Un fallo al firmarla deja el mensaje sin archivo, no sin mensaje. */
const presentMessage = async (deps: ConversationDeps, record: MessageRecord): Promise<MessageView> => {
  const view = toMessageView(record);
  if (record.mediaUrl === null || !record.mediaUrl.startsWith(`${record.tenantId}/media/`)) return view;
  try {
    return { ...view, mediaUrl: await deps.media.readUrl(record.mediaUrl, MEDIA_URL_SECONDS) };
  } catch {
    return view;
  }
};

const requireConversation = async (deps: ConversationDeps, tenantId: string, id: string): Promise<ConversationRecord> => {
  const found = await deps.store.find(tenantId, id);
  if (!found) throw notFound();
  return found;
};

const announce = (deps: ConversationDeps, tenantId: string, conversationId: string): void =>
  deps.events.publish({ type: 'conversation.updated', tenantId, data: { conversationId } });

// ---- Lectura ----

export interface ListInput {
  status?: ConversationStatus | undefined;
  /** `me`, `unassigned` o el id de una persona. */
  assignee?: string | undefined;
  unreplied?: boolean | undefined;
  q?: string | undefined;
  sort?: 'newest' | 'oldest' | undefined;
  limit?: number | undefined;
  cursor?: string | undefined;
}

export const listConversations = async (
  deps: ConversationDeps,
  actor: Actor,
  input: ListInput,
): Promise<{ items: ConversationView[]; nextCursor: string | null }> => {
  const text = input.q ? normalizeSearch(input.q) : '';
  const assigneeId = input.assignee === undefined || input.assignee === '' ? undefined : input.assignee === 'me' ? actor.userId : input.assignee === 'unassigned' ? null : input.assignee;
  const page = await deps.store.list(actor.tenantId, {
    ...(input.status ? { status: input.status } : {}),
    ...(assigneeId === undefined ? {} : { assigneeId }),
    ...(input.unreplied === true ? { unreplied: true } : {}),
    ...(text ? { text } : {}),
    sort: input.sort ?? 'newest',
    limit: Math.min(Math.max(input.limit ?? 20, 1), 100),
    ...(input.cursor ? { cursor: input.cursor } : {}),
  });
  return { items: page.items.map(toConversationView), nextCursor: page.next };
};

export const getConversation = async (deps: ConversationDeps, actor: Actor, id: string): Promise<ConversationView> =>
  toConversationView(await requireConversation(deps, actor.tenantId, id));

/** Más reciente primero; cada página sale en orden cronológico y `nextCursor` apunta a mensajes anteriores. */
export const listMessages = async (
  deps: ConversationDeps,
  actor: Actor,
  id: string,
  input: { limit?: number | undefined; cursor?: string | undefined },
): Promise<{ items: MessageView[]; nextCursor: string | null }> => {
  await requireConversation(deps, actor.tenantId, id);
  const page = await deps.store.listMessages(actor.tenantId, id, {
    limit: Math.min(Math.max(input.limit ?? 50, 1), 100),
    ...(input.cursor ? { cursor: input.cursor } : {}),
  });
  return { items: await Promise.all(page.items.map((message) => presentMessage(deps, message))), nextCursor: page.next };
};

// ---- Atención: tomar, asignar, liberar y cerrar ----

const conflictOf = (current: ConversationRecord | null): never => {
  if (!current) throw notFound();
  throw conversationConflict(current.status, current.assigneeId);
};

/** Una sola persona atiende: tomar una conversación ya tomada por otra responde 409; repetirla es inofensivo. */
export const takeConversation = async (deps: ConversationDeps, actor: Actor, id: string): Promise<ConversationView> => {
  await deps.gate.requireWritable(actor.tenantId);
  const current = await requireConversation(deps, actor.tenantId, id);
  if (current.status === 'agent_active' && current.assigneeId === actor.userId) return toConversationView(current);

  const result = await deps.store.change(
    actor.tenantId,
    id,
    { statuses: ['bot_active', 'waiting_agent'], assigneeId: null },
    { status: 'agent_active', assigneeId: actor.userId, unreadCount: 0, ...takeoverFields(current, deps.clock.now()) },
    deps.clock.now(),
  );
  if (result === 'missing') throw notFound();
  if (result === 'conflict') return conflictOf(await deps.store.find(actor.tenantId, id));
  announce(deps, actor.tenantId, id);
  return toConversationView(result);
};

/** Solo owner y admin. Asignar a otra persona o dejarla sin asignar (vuelve a la cola). */
export const assignConversation = async (
  deps: ConversationDeps,
  actor: Actor,
  id: string,
  input: { assigneeId: string | null },
): Promise<ConversationView> => {
  await deps.gate.requireWritable(actor.tenantId);
  const before = await requireConversation(deps, actor.tenantId, id);
  if (input.assigneeId !== null && !(await deps.team.canHandle(actor.tenantId, input.assigneeId))) {
    throw validationFailed([{ field: 'assigneeId', error: 'Elige a una persona activa del equipo que pueda atender conversaciones.' }]);
  }
  const result = await deps.store.change(
    actor.tenantId,
    id,
    { statuses: ['bot_active', 'waiting_agent', 'agent_active'], assigneeId: 'any' },
    {
      ...(input.assigneeId === null ? { status: 'waiting_agent' as const, assigneeId: null } : { status: 'agent_active' as const, assigneeId: input.assigneeId }),
      ...takeoverFields(before, deps.clock.now()),
    },
    deps.clock.now(),
  );
  if (result === 'missing') throw notFound();
  if (result === 'conflict') return conflictOf(await deps.store.find(actor.tenantId, id));
  announce(deps, actor.tenantId, id);
  return toConversationView(result);
};

/** Devuelve la conversación al bot (si está activo) o a la cola. Quien la atiende, o owner y admin. */
export const releaseConversation = async (deps: ConversationDeps, actor: Actor, id: string): Promise<ConversationView> => {
  await deps.gate.requireWritable(actor.tenantId);
  const current = await requireConversation(deps, actor.tenantId, id);
  if (!isManager(actor) && current.assigneeId !== null && current.assigneeId !== actor.userId) throw forbidden();
  const botActive = await deps.bot.isActive(actor.tenantId);
  const result = await deps.store.change(
    actor.tenantId,
    id,
    { statuses: ['waiting_agent', 'agent_active'], assigneeId: 'any' },
    { status: botActive ? 'bot_active' : 'waiting_agent', assigneeId: null, ...(botActive ? { awaitingReplySince: null, botUnanswered: 0 } : {}) },
    deps.clock.now(),
  );
  if (result === 'missing') throw notFound();
  if (result === 'conflict') return conflictOf(await deps.store.find(actor.tenantId, id));
  announce(deps, actor.tenantId, id);
  return toConversationView(result);
};

export const closeConversation = async (deps: ConversationDeps, actor: Actor, id: string): Promise<ConversationView> => {
  await deps.gate.requireWritable(actor.tenantId);
  const current = await requireConversation(deps, actor.tenantId, id);
  if (!isManager(actor) && current.assigneeId !== null && current.assigneeId !== actor.userId) throw forbidden();
  const result = await deps.store.change(
    actor.tenantId,
    id,
    { statuses: ['bot_active', 'waiting_agent', 'agent_active'], assigneeId: 'any' },
    { status: 'closed', awaitingReplySince: null },
    deps.clock.now(),
  );
  if (result === 'missing') throw notFound();
  if (result === 'conflict') return conflictOf(await deps.store.find(actor.tenantId, id));
  announce(deps, actor.tenantId, id);
  return toConversationView(result);
};

// ---- Mensajes ----

/**
 * Mensaje de una persona del equipo. Quien escribe toma la conversación si nadie la tenía; si la atiende otra
 * persona, 409. WhatsApp solo admite texto libre dentro de las 24 horas del último mensaje del cliente. Si el
 * canal falla, el mensaje queda guardado como `failed` en lugar de perderse.
 */
export const sendMessage = async (
  deps: ConversationDeps,
  actor: Actor,
  id: string,
  input: { text: string; mediaUrl?: string | null | undefined },
): Promise<MessageView> => {
  await deps.gate.requireWritable(actor.tenantId);
  const text = input.text.trim();
  if (text.length === 0 || text.length > MESSAGE_TEXT_MAX) {
    throw validationFailed([{ field: 'text', error: `Escribe un mensaje de 1 a ${MESSAGE_TEXT_MAX} caracteres.` }]);
  }
  if (input.mediaUrl !== undefined && input.mediaUrl !== null) {
    throw validationFailed([{ field: 'mediaUrl', error: 'Por ahora solo se envía texto.' }]);
  }
  let conversation = await requireConversation(deps, actor.tenantId, id);
  if (conversation.status === 'closed') throw conversationConflict(conversation.status, conversation.assigneeId);
  const now = deps.clock.now();
  if (conversation.channel === 'whatsapp' && (conversation.whatsappWindowEndsAt === null || conversation.whatsappWindowEndsAt.getTime() < now.getTime())) {
    throw outsideWindow();
  }

  if (conversation.assigneeId !== actor.userId) {
    if (conversation.assigneeId !== null) throw conversationConflict(conversation.status, conversation.assigneeId);
    const taken = await deps.store.change(
      actor.tenantId,
      id,
      { statuses: ['bot_active', 'waiting_agent'], assigneeId: null },
      { status: 'agent_active', assigneeId: actor.userId, ...takeoverFields(conversation, now) },
      now,
    );
    if (taken === 'missing') throw notFound();
    if (taken === 'conflict') return conflictOf(await deps.store.find(actor.tenantId, id));
    conversation = taken;
  }

  const message: MessageRecord = {
    id: newId('msg'),
    tenantId: actor.tenantId,
    conversationId: id,
    direction: 'outbound',
    author: 'agent',
    type: 'text',
    content: text,
    mediaUrl: null,
    deliveryStatus: 'pending',
    failureCode: null,
    providerMessageId: null,
    createdAt: now,
  };
  await deps.store.insertMessage(message);
  let delivered: MessageRecord = message;
  try {
    const sent = await deps.sender.send(conversation, message);
    delivered = { ...message, deliveryStatus: sent.status, providerMessageId: sent.providerMessageId };
  } catch (error) {
    delivered = { ...message, deliveryStatus: 'failed', failureCode: error instanceof DeliveryError ? error.failureCode : 'provider_error' };
  }
  await deps.store.setDelivery(actor.tenantId, message.id, delivered.deliveryStatus, delivered.failureCode, delivered.providerMessageId);
  await deps.store.touch(actor.tenantId, id, { message: delivered, preview: previewOf(text), unread: 'reset', awaitingReplySince: null, windowEndsAt: 'keep' });
  deps.events.publish({ type: 'message.created', tenantId: actor.tenantId, data: { conversationId: id, messageId: message.id } });
  announce(deps, actor.tenantId, id);
  return toMessageView(delivered);
};

// ---- Entrada de mensajes del cliente ----

export interface InboundInput {
  channel: ConversationChannel;
  /** Canal conectado por el que llegó (webhook de Meta); sin él, el mensaje no se ata a un canal concreto. */
  channelId?: string | null;
  phone: string;
  name: string;
  /** Id del mensaje en el proveedor: un reintento del webhook no duplica nada. */
  providerMessageId: string;
  text: string;
  type?: MessageType;
  /** Archivo del mensaje. `load` se llama solo si el mensaje es nuevo; si no baja o no es de un tipo admitido, el mensaje se guarda sin archivo. */
  attachment?: { kind: MediaKind; load(): Promise<Uint8Array | null> };
  /** Nombre del perfil, pedido al proveedor solo cuando la persona es un contacto nuevo. */
  resolveName?: () => Promise<string | null>;
  receivedAt: Date;
}

/**
 * Descarga, comprueba por los bytes y guarda el adjunto en la carpeta privada. Cualquier fallo (descarga, tamaño, tipo, almacenamiento)
 * devuelve `null`: el mensaje del cliente nunca se pierde por un archivo. El tipo sale de la firma, no de lo que declara el proveedor.
 */
const storeAttachment = async (deps: ConversationDeps, tenantId: string, attachment: NonNullable<InboundInput['attachment']>): Promise<{ key: string; kind: MediaKind } | null> => {
  try {
    const bytes = await attachment.load();
    if (bytes === null || bytes.byteLength === 0 || bytes.byteLength > INBOUND_MEDIA_MAX_BYTES) return null;
    const detected = detectInboundMedia(bytes);
    if (detected === null) return null;
    // Audio y video comparten contenedores (una nota de voz de Messenger llega como MP4): entre ellos se acepta lo que dicen los bytes.
    const sameFamily = detected.kind === attachment.kind || (detected.kind !== 'image' && detected.kind !== 'document' && attachment.kind !== 'image' && attachment.kind !== 'document');
    if (!sameFamily) return null;
    return { key: await deps.media.put(tenantId, detected.extension, detected.contentType, Buffer.from(bytes)), kind: detected.kind };
  } catch {
    return null;
  }
};

export interface InboundResult {
  conversationId: string | null;
  messageId: string | null;
  duplicate: boolean;
}

/**
 * Efectos de un mensaje del cliente ya guardado: bandeja, avisos y quién responde. Ocurren una sola vez por mensaje, así
 * que un reintento puede llamarla de nuevo sin duplicar nada.
 */
export const applyInbound = async (deps: ConversationDeps, conversation: ConversationRecord, message: MessageRecord): Promise<void> => {
  const { tenantId } = conversation;
  const waitingForPerson = conversation.status !== 'bot_active';
  const updated = await deps.store.touch(tenantId, conversation.id, {
    message,
    preview: previewOf(message.content),
    unread: 1,
    awaitingReplySince: waitingForPerson ? (conversation.awaitingReplySince ?? message.createdAt) : null,
    windowEndsAt: windowEndsAt(conversation.channel, message.createdAt) ?? 'keep',
  });
  if (updated === 'duplicate' || updated === 'missing') return;
  deps.events.publish({ type: 'message.created', tenantId, data: { conversationId: conversation.id, messageId: message.id } });
  announce(deps, tenantId, conversation.id);
  if (updated.status === 'bot_active') {
    // El mensaje ya está guardado: el bot responde en segundo plano y, si no puede, una persona lo atiende.
    deps.botDispatch.inbound(tenantId, conversation.id);
    return;
  }
  if (updated.inboundSeq !== 1) return;
  // Conversación nueva con el bot en pausa o sin modelo: nace en la cola del equipo con el motivo registrado.
  const botMode = await deps.bot.mode(tenantId);
  if (botMode !== 'active') {
    await applyHandoff(deps, updated, { reason: botMode === 'paused' ? 'bot_paused' : 'ai_unavailable', deferred: false, callbackOffered: false, notice: botMode === 'paused' ? 'bot_paused' : null });
  }
};

/**
 * Guarda un mensaje del cliente. Ningún mensaje se pierde: no exige plan vigente (con la prueba vencida la
 * conversación igual queda visible). Idempotente por `providerMessageId`. Un mensaje a una conversación cerrada abre otra.
 */
export const receiveInbound = async (deps: ConversationDeps, tenantId: string, input: InboundInput): Promise<InboundResult> => {
  const known = await deps.store.findProviderMessage(tenantId, input.providerMessageId);
  if (known) {
    // Reintento del proveedor. Si el intento anterior se cortó tras guardar el mensaje, aquí se completan sus efectos.
    const owner = await deps.store.find(tenantId, known.conversationId);
    if (owner) await applyInbound(deps, owner, known);
    return { conversationId: null, messageId: null, duplicate: true };
  }
  const contact = await deps.contacts.findOrCreate(tenantId, { fullName: input.name, phone: input.phone, channel: input.channel, ...(input.resolveName ? { resolveName: input.resolveName } : {}) });
  // `active`: responde el bot. `paused` o `unavailable` (sin modelo): la conversación nace en la cola del equipo con el motivo registrado.
  const botMode = await deps.bot.mode(tenantId);
  const text = input.text.slice(0, MESSAGE_TEXT_MAX);

  let conversation = await deps.store.findOpen(tenantId, contact.id, input.channel, input.channelId ?? null);
  if (!conversation) {
    conversation = {
      id: newId('cnv'),
      tenantId,
      contactId: contact.id,
      contactName: contact.fullName,
      contactPhone: contact.phone,
      searchText: normalizeSearch(`${contact.fullName} ${contact.phone}`),
      channel: input.channel,
      channelId: input.channelId ?? null,
      status: botMode === 'active' ? 'bot_active' : 'waiting_agent',
      assigneeId: null,
      unreadCount: 0,
      lastMessageAt: input.receivedAt,
      lastMessagePreview: '',
      lastMessageDirection: 'inbound',
      awaitingReplySince: null,
      whatsappWindowEndsAt: null,
      tags: [],
      handoffReason: null,
      handoffRequestedAt: null,
      handoffDeferred: false,
      callbackOffered: false,
      callbackRequestedAt: null,
      callbackPreferredAt: null,
      botUnanswered: 0,
      botLockedAt: null,
      inboundSeq: 0,
      botSeenSeq: 0,
      botPending: false,
      createdAt: input.receivedAt,
      updatedAt: input.receivedAt,
    };
    if ((await deps.store.insert(conversation)) === 'exists') {
      // Otro primer mensaje de la misma persona la abrió a la vez: este entra en esa.
      const winner = await deps.store.findOpen(tenantId, contact.id, input.channel, input.channelId ?? null);
      if (!winner) throw notFound();
      conversation = winner;
    }
  }

  const stored = input.attachment ? await storeAttachment(deps, tenantId, input.attachment) : null;
  const message: MessageRecord = {
    id: newId('msg'),
    tenantId,
    conversationId: conversation.id,
    direction: 'inbound',
    author: 'customer',
    type: stored?.kind ?? input.type ?? 'text',
    content: text,
    mediaUrl: stored?.key ?? null,
    deliveryStatus: null,
    failureCode: null,
    providerMessageId: input.providerMessageId,
    createdAt: input.receivedAt,
  };
  if ((await deps.store.insertMessage(message)) === 'duplicate') {
    // Otro reintento ganó la carrera: el archivo que se acaba de guardar queda huérfano y se quita (mejor esfuerzo).
    if (stored) await deps.media.remove(stored.key).catch(() => undefined);
    return { conversationId: conversation.id, messageId: null, duplicate: true };
  }
  await applyInbound(deps, conversation, message);
  return { conversationId: conversation.id, messageId: message.id, duplicate: false };
};

// ---- Estado de entrega y avisos del sistema ----

/** Estado de entrega que informa el canal (sent, delivered, read, failed). Avanza y nunca retrocede; repetirlo es inofensivo. */
export const applyDeliveryStatus = async (
  deps: ConversationDeps,
  tenantId: string,
  providerMessageId: string,
  status: 'sent' | 'delivered' | 'read' | 'failed',
  failureCode: string | null,
): Promise<boolean> => {
  const changed = await deps.store.setDeliveryByProvider(tenantId, providerMessageId, status, status === 'failed' ? (failureCode ?? 'provider_error') : null);
  if (!changed) return false;
  announce(deps, tenantId, changed.conversationId);
  return true;
};

/**
 * La persona leyó lo que le enviamos hasta una hora (`watermark`) o hasta un mensaje (`mid`, Instagram). Solo avanza y nunca toca
 * un mensaje fallido; repetirlo es inofensivo. Devuelve cuántas conversaciones cambiaron.
 */
export const applyReadReceipt = async (
  deps: ConversationDeps,
  tenantId: string,
  receipt: { channel: ConversationChannel; channelId: string; contactPhone: string; watermark: Date | null; mid: string | null },
): Promise<number> => {
  const upTo = receipt.watermark ?? (receipt.mid === null ? null : await deps.store.findProviderMessageTime(tenantId, receipt.mid));
  if (upTo === null || Number.isNaN(upTo.getTime())) return 0;
  const changed = await deps.store.markReadThrough(tenantId, { channel: receipt.channel, channelId: receipt.channelId, contactPhone: receipt.contactPhone }, upTo);
  for (const conversationId of changed) announce(deps, tenantId, conversationId);
  return changed.length;
};

/** Supresión de datos de un contacto en sus conversaciones. Repetirla es inofensivo. */
export const anonymizeContactConversations = async (deps: ConversationDeps, tenantId: string, contactId: string): Promise<void> => {
  const { conversationIds, mediaKeys } = await deps.store.anonymizeContact(tenantId, contactId);
  if (conversationIds.length === 0) return;
  await deps.callbacks.anonymize(tenantId, conversationIds);
  // Un archivo que no se pueda retirar ahora queda sin referencia: el trabajo de caducidad de adjuntos lo recoge.
  for (const key of mediaKeys) await deps.media.remove(key).catch(() => undefined);
  for (const conversationId of conversationIds) announce(deps, tenantId, conversationId);
};

/**
 * Conversación de origen de una compra: la abierta más reciente del contacto con actividad en los últimos días. `null` si no hay
 * (una compra desde la tienda sin conversación sigue siendo normal). Sirve para atar el pedido a su hilo.
 */
export const originConversationOf = async (deps: ConversationDeps, tenantId: string, contactId: string): Promise<string | null> =>
  deps.store.findLatestOpenOfContact(tenantId, contactId, new Date(deps.clock.now().getTime() - ORDER_ORIGIN_WINDOW_DAYS * 86_400_000));

/**
 * Aviso del sistema en el hilo (por ejemplo, un cambio de un pedido). No se envía al cliente por el canal y no mueve la
 * conversación en la bandeja ni cuenta como mensaje sin leer: queda en el hilo como contexto para quien atiende.
 * Devuelve false si la conversación no es de este negocio.
 */
export const postSystemNotice = async (
  deps: ConversationDeps,
  tenantId: string,
  conversationId: string,
  input: { type: 'order_event'; text: string } | Pick<MessageRecord, 'bookingEvent' | 'waitlistEvent'> & { type: 'booking_event' | 'waitlist_event'; text: string },
): Promise<boolean> => {
  const conversation = await deps.store.find(tenantId, conversationId);
  if (!conversation) return false;
  const message: MessageRecord = {
    id: newId('msg'),
    tenantId,
    conversationId,
    direction: 'outbound',
    author: 'system',
    type: input.type,
    content: input.text.slice(0, MESSAGE_TEXT_MAX),
    mediaUrl: null,
    deliveryStatus: null,
    failureCode: null,
    providerMessageId: null,
    ...('bookingEvent' in input && input.bookingEvent ? { bookingEvent: input.bookingEvent } : {}),
    ...('waitlistEvent' in input && input.waitlistEvent ? { waitlistEvent: input.waitlistEvent } : {}),
    createdAt: deps.clock.now(),
  };
  await deps.store.insertMessage(message);
  deps.events.publish({ type: 'message.created', tenantId, data: { conversationId, messageId: message.id } });
  return true;
};
