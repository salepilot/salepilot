import type { Collection, Db, Document, Filter } from 'mongodb';
import { MongoServerError } from 'mongodb';
import type { ConversationStore, ListQuery, Page } from '../application/ports.js';
import type { ConversationRecord, DeliveryStatus, MessageRecord } from '../domain/types.js';

const CONVERSATIONS = 'conversations';
const MESSAGES = 'messages';
const DUPLICATE_KEY = 11000;
/** Decisión 18: los mensajes se conservan 90 días. */
const MESSAGE_RETENTION_SECONDS = 90 * 24 * 60 * 60;
/** Ids de mensajes ya aplicados que recuerda cada conversación: cubre los reintentos del proveedor sin crecer sin límite. */
const APPLIED_IDS_KEPT = 50;

interface ConversationDoc extends ConversationRecord {
  _id: string;
  /** `true` mientras está abierta; solo lo llevan las creadas desde que existe el índice único. */
  isOpen?: boolean;
  appliedMessageIds?: string[];
}

interface MessageDoc extends MessageRecord {
  _id: string;
}

export const ensureConversationIndexes = async (db: Db): Promise<void> => {
  const conversations = db.collection(CONVERSATIONS);
  await conversations.createIndex({ tenantId: 1, status: 1, lastMessageAt: -1 });
  // La bandeja por omisión ordena todo el negocio por actividad.
  await conversations.createIndex({ tenantId: 1, lastMessageAt: -1, _id: -1 });
  // Marcar como leído busca por canal y teléfono.
  await conversations.createIndex({ tenantId: 1, channel: 1, channelId: 1, contactPhone: 1 });
  await conversations.createIndex({ tenantId: 1, assigneeId: 1, lastMessageAt: -1 });
  await conversations.createIndex({ tenantId: 1, contactId: 1, channel: 1, status: 1 });
  // Excepción documentada: el trabajo de recuperación del bot recorre todos los negocios. El filtro parcial lo mantiene diminuto (solo
  // conversaciones atendidas por el bot).
  await conversations.createIndex({ lastMessageAt: 1 }, { partialFilterExpression: { status: 'bot_active', lastMessageDirection: 'inbound' } });
  await conversations.createIndex({ botPending: 1, lastMessageAt: 1 }, { partialFilterExpression: { status: 'bot_active', botPending: true } });
  // Una sola conversación abierta por contacto y canal. Parcial: las anteriores no tienen `isOpen` y no se tocan.
  await conversations.createIndex({ tenantId: 1, contactId: 1, channel: 1, channelId: 1 }, { unique: true, partialFilterExpression: { isOpen: true } });
  const messages = db.collection(MESSAGES);
  await messages.createIndex({ tenantId: 1, conversationId: 1, createdAt: -1, _id: -1 });
  // Consumo mensual (`messages_month`) y actividad del bot: cuentan por negocio y fecha.
  await messages.createIndex({ tenantId: 1, createdAt: -1 });
  // Un reintento del proveedor (mismo id de mensaje) no duplica nada.
  await messages.createIndex(
    { tenantId: 1, providerMessageId: 1 },
    { unique: true, partialFilterExpression: { providerMessageId: { $type: 'string' } } },
  );
  // Excepción documentada: el índice TTL no empieza por `tenantId` (MongoDB exige un solo campo de fecha).
  await messages.createIndex({ createdAt: 1 }, { expireAfterSeconds: MESSAGE_RETENTION_SECONDS });
};

interface Cursor {
  t: number;
  id: string;
}

const encodeCursor = (cursor: Cursor): string => Buffer.from(JSON.stringify(cursor)).toString('base64url');

const decodeCursor = (value: string | undefined): Cursor | null => {
  if (!value) return null;
  try {
    const parsed: unknown = JSON.parse(Buffer.from(value, 'base64url').toString('utf8'));
    if (typeof parsed === 'object' && parsed !== null && 't' in parsed && 'id' in parsed && typeof parsed.t === 'number' && typeof parsed.id === 'string') {
      return { t: parsed.t, id: parsed.id };
    }
  } catch {
    return null;
  }
  return null;
};

const escapeRegex = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const toConversation = (doc: ConversationDoc): ConversationRecord => ({
  id: doc.id,
  tenantId: doc.tenantId,
  contactId: doc.contactId,
  contactName: doc.contactName,
  contactPhone: doc.contactPhone,
  searchText: doc.searchText,
  channel: doc.channel,
  channelId: doc.channelId ?? null,
  status: doc.status,
  assigneeId: doc.assigneeId,
  unreadCount: doc.unreadCount,
  lastMessageAt: doc.lastMessageAt,
  lastMessagePreview: doc.lastMessagePreview,
  lastMessageDirection: doc.lastMessageDirection,
  awaitingReplySince: doc.awaitingReplySince,
  whatsappWindowEndsAt: doc.whatsappWindowEndsAt,
  tags: doc.tags,
  // Las conversaciones anteriores a B16 no traen el registro de traspasos: se leen como «sin traspaso».
  handoffReason: doc.handoffReason ?? null,
  handoffRequestedAt: doc.handoffRequestedAt ?? null,
  handoffDeferred: doc.handoffDeferred ?? false,
  callbackOffered: doc.callbackOffered ?? false,
  callbackRequestedAt: doc.callbackRequestedAt ?? null,
  callbackPreferredAt: doc.callbackPreferredAt ?? null,
  botUnanswered: doc.botUnanswered ?? 0,
  botLockedAt: doc.botLockedAt ?? null,
  inboundSeq: doc.inboundSeq ?? 0,
  botSeenSeq: doc.botSeenSeq ?? 0,
  // Las conversaciones anteriores a este registro: pendiente si lo último fue del cliente.
  botPending: doc.botPending ?? doc.lastMessageDirection === 'inbound',
  createdAt: doc.createdAt,
  updatedAt: doc.updatedAt,
});

const toMessage = (doc: MessageDoc): MessageRecord => ({
  id: doc.id,
  tenantId: doc.tenantId,
  conversationId: doc.conversationId,
  direction: doc.direction,
  author: doc.author,
  type: doc.type,
  content: doc.content,
  mediaUrl: doc.mediaUrl,
  deliveryStatus: doc.deliveryStatus,
  failureCode: doc.failureCode,
  providerMessageId: doc.providerMessageId,
  ...(doc.sources ? { sources: doc.sources } : {}),
  ...(doc.confidence !== undefined ? { confidence: doc.confidence } : {}),
  createdAt: doc.createdAt,
});

export const createMongoConversationStore = (db: Db): ConversationStore => {
  const conversations: Collection<ConversationDoc> = db.collection(CONVERSATIONS);
  const messages: Collection<MessageDoc> = db.collection(MESSAGES);

  return {
    insert: async (conversation) => {
      const doc = { _id: conversation.id, ...conversation, isOpen: conversation.status !== 'closed' };
      const tryInsert = async (): Promise<'created' | 'exists'> => {
        try {
          await conversations.insertOne(doc);
          return 'created';
        } catch (error) {
          if (error instanceof MongoServerError && error.code === DUPLICATE_KEY) return 'exists';
          throw error;
        }
      };
      const first = await tryInsert();
      if (first === 'created') return first;
      // Una conversación cerrada por fuera de `change` (una corrección manual) no puede seguir ocupando el cupo.
      const { tenantId, contactId, channel, channelId } = conversation;
      const freed = await conversations.updateMany({ tenantId, contactId, channel, channelId, isOpen: true, status: 'closed' }, { $set: { isOpen: false } });
      return freed.modifiedCount > 0 ? tryInsert() : first;
    },

    find: async (tenantId, id) => {
      const doc = await conversations.findOne({ _id: id, tenantId });
      return doc ? toConversation(doc) : null;
    },

    findOpen: async (tenantId, contactId, channel, channelId = null) => {
      const filter: Filter<ConversationDoc> = { tenantId, contactId, channel, status: { $ne: 'closed' } };
      if (channelId !== null) filter.channelId = channelId;
      const doc = await conversations.findOne(filter, { sort: { createdAt: -1 } });
      return doc ? toConversation(doc) : null;
    },

    list: async (tenantId, query: ListQuery): Promise<Page<ConversationRecord>> => {
      const filter: Filter<ConversationDoc> = { tenantId };
      if (query.status) filter.status = query.status;
      if (query.assigneeId !== undefined) filter.assigneeId = query.assigneeId;
      if (query.unreplied === true) {
        filter.$and = [{ $or: [{ lastMessageDirection: 'inbound' }, { awaitingReplySince: { $ne: null } }] }];
        filter.status = query.status ?? { $in: ['waiting_agent', 'agent_active'] };
      }
      if (query.text) filter.searchText = { $regex: escapeRegex(query.text) };
      const cursor = decodeCursor(query.cursor);
      const direction = query.sort === 'newest' ? -1 : 1;
      if (cursor) {
        const compare = direction === -1 ? '$lt' : '$gt';
        const at = new Date(cursor.t);
        filter.$or = [{ lastMessageAt: { [compare]: at } }, { lastMessageAt: at, _id: { [compare]: cursor.id } }];
      }
      const docs = await conversations
        .find(filter)
        .sort({ lastMessageAt: direction, _id: direction })
        .limit(query.limit + 1)
        .toArray();
      const items = docs.slice(0, query.limit);
      const last = items.at(-1);
      return { items: items.map(toConversation), next: docs.length > query.limit && last ? encodeCursor({ t: last.lastMessageAt.getTime(), id: last.id }) : null };
    },

    change: async (tenantId, id, guard, change, now) => {
      const filter: Filter<ConversationDoc> = { _id: id, tenantId, status: { $in: [...guard.statuses] } };
      if (guard.assigneeId !== 'any') filter.assigneeId = guard.assigneeId;
      const updated = await conversations.findOneAndUpdate(
        filter,
        // Al cerrar se libera el cupo de «una abierta por contacto»; no se vuelve a marcar abierta.
        { $set: { ...change, ...(change.status === 'closed' ? { isOpen: false } : {}), updatedAt: now } },
        { returnDocument: 'after' },
      );
      if (updated) return toConversation(updated);
      return (await conversations.countDocuments({ _id: id, tenantId })) === 0 ? 'missing' : 'conflict';
    },

    touch: async (tenantId, id, update) => {
      const { message, preview, unread, awaitingReplySince, windowEndsAt } = update;
      const at = message.createdAt;
      // Las expresiones leen el documento anterior al cambio. «Último»: no hay registrado nada posterior a este mensaje.
      const whenLatest = (value: unknown, field: string): Document => ({ $cond: [{ $gte: [at, '$lastMessageAt'] }, value, `$${field}`] });
      const set: Document = {
        appliedMessageIds: { $slice: [{ $concatArrays: [{ $ifNull: ['$appliedMessageIds', []] }, [message.id]] }, -APPLIED_IDS_KEPT] },
        lastMessageAt: { $max: ['$lastMessageAt', at] },
        updatedAt: { $max: ['$updatedAt', at] },
        // `$literal`: el texto del cliente nunca se interpreta como expresión o campo.
        lastMessagePreview: whenLatest({ $literal: preview }, 'lastMessagePreview'),
        lastMessageDirection: whenLatest(message.direction, 'lastMessageDirection'),
      };
      if (awaitingReplySince !== 'keep') {
        set['awaitingReplySince'] = awaitingReplySince === null ? whenLatest(null, 'awaitingReplySince') : { $ifNull: ['$awaitingReplySince', awaitingReplySince] };
      }
      // La ventana de 24 h solo se extiende: un mensaje que llega tarde no la recorre hacia atrás.
      if (windowEndsAt !== 'keep' && windowEndsAt !== null) set['whatsappWindowEndsAt'] = { $max: ['$whatsappWindowEndsAt', windowEndsAt] };
      if (typeof unread === 'number') set['unreadCount'] = { $add: [{ $ifNull: ['$unreadCount', 0] }, unread] };
      if (message.direction === 'inbound') {
        set['inboundSeq'] = { $add: [{ $ifNull: ['$inboundSeq', 0] }, 1] };
        set['botPending'] = true;
      }
      if (unread === 'reset') {
        // Respondió una persona: lo anterior queda leído, también para el bot.
        set['unreadCount'] = whenLatest(0, 'unreadCount');
        set['botPending'] = whenLatest(false, 'botPending');
        set['botSeenSeq'] = whenLatest({ $ifNull: ['$inboundSeq', 0] }, 'botSeenSeq');
      }
      const updated = await conversations.findOneAndUpdate({ _id: id, tenantId, appliedMessageIds: { $ne: message.id } }, [{ $set: set }], { returnDocument: 'after' });
      if (updated) return toConversation(updated);
      return (await conversations.countDocuments({ _id: id, tenantId })) === 0 ? 'missing' : 'duplicate';
    },

    anonymizeContact: async (tenantId, contactId) => {
      const owned = await conversations.find({ tenantId, contactId }, { projection: { _id: 1 } }).toArray();
      const conversationIds = owned.map((doc) => doc._id);
      if (conversationIds.length === 0) return { conversationIds, mediaKeys: [] };
      const inThem = { tenantId, conversationId: { $in: conversationIds } };
      const withMedia = await messages.find({ ...inThem, mediaUrl: { $type: 'string' } }, { projection: { mediaUrl: 1 } }).toArray();
      await conversations.updateMany(
        { tenantId, _id: { $in: conversationIds } },
        {
          $set: {
            contactName: 'Contacto suprimido',
            contactPhone: '',
            searchText: '',
            lastMessagePreview: '',
            status: 'closed',
            isOpen: false,
            awaitingReplySince: null,
            whatsappWindowEndsAt: null,
            botPending: false,
          },
        },
      );
      await messages.deleteMany(inThem);
      return { conversationIds, mediaKeys: withMedia.flatMap((doc) => (doc.mediaUrl ? [doc.mediaUrl] : [])) };
    },

    markBotSeen: async (tenantId, id, seq) => {
      await conversations.updateOne({ _id: id, tenantId }, [
        { $set: { botSeenSeq: { $max: [{ $ifNull: ['$botSeenSeq', 0] }, seq] }, botPending: { $gt: [{ $ifNull: ['$inboundSeq', 0] }, seq] } } },
      ]);
    },

    findProviderMessage: async (tenantId, providerMessageId) => {
      const doc = await messages.findOne({ tenantId, providerMessageId });
      return doc ? toMessage(doc) : null;
    },

    insertMessage: async (message) => {
      try {
        await messages.insertOne({ _id: message.id, ...message });
        return 'created';
      } catch (error) {
        if (error instanceof MongoServerError && error.code === DUPLICATE_KEY) return 'duplicate';
        throw error;
      }
    },

    listMessages: async (tenantId, conversationId, query) => {
      const filter: Filter<MessageDoc> = { tenantId, conversationId };
      const cursor = decodeCursor(query.cursor);
      if (cursor) {
        const at = new Date(cursor.t);
        filter.$or = [{ createdAt: { $lt: at } }, { createdAt: at, _id: { $lt: cursor.id } }];
      }
      const docs = await messages
        .find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .limit(query.limit + 1)
        .toArray();
      const items = docs.slice(0, query.limit);
      const oldest = items.at(-1);
      return {
        items: items.reverse().map(toMessage),
        next: docs.length > query.limit && oldest ? encodeCursor({ t: oldest.createdAt.getTime(), id: oldest.id }) : null,
      };
    },

    setDelivery: async (tenantId, messageId, status, failureCode, providerMessageId) => {
      await messages.updateOne(
        { _id: messageId, tenantId },
        { $set: { deliveryStatus: status, failureCode, ...(providerMessageId ? { providerMessageId } : {}) } },
      );
    },

    setDeliveryByProvider: async (tenantId, providerMessageId, status, failureCode) => {
      const from: DeliveryStatus[] = status === 'sent' || status === 'failed' ? ['pending'] : status === 'delivered' ? ['pending', 'sent'] : ['pending', 'sent', 'delivered'];
      if (status === 'failed') from.push('sent');
      const doc = await messages.findOneAndUpdate(
        { tenantId, providerMessageId, direction: 'outbound', deliveryStatus: { $in: from } },
        { $set: { deliveryStatus: status, failureCode } },
        { returnDocument: 'after' },
      );
      return doc ? { conversationId: doc.conversationId } : null;
    },

    findProviderMessageTime: async (tenantId, providerMessageId) => {
      const doc = await messages.findOne({ tenantId, providerMessageId }, { projection: { createdAt: 1 } });
      return doc ? doc.createdAt : null;
    },

    markReadThrough: async (tenantId, target, upTo) => {
      const owners = await conversations
        .find({ tenantId, channel: target.channel, channelId: target.channelId, contactPhone: target.contactPhone }, { projection: { _id: 1 } })
        .limit(20)
        .toArray();
      if (owners.length === 0) return [];
      const pending = await messages
        .find(
          { tenantId, conversationId: { $in: owners.map((owner) => owner._id) }, direction: 'outbound', author: { $ne: 'system' }, deliveryStatus: { $in: ['pending', 'sent', 'delivered'] }, createdAt: { $lte: upTo } },
          { projection: { _id: 1, conversationId: 1 } },
        )
        .limit(500)
        .toArray();
      if (pending.length === 0) return [];
      await messages.updateMany({ tenantId, _id: { $in: pending.map((message) => message._id) } }, { $set: { deliveryStatus: 'read' } });
      return [...new Set(pending.map((message) => message.conversationId))];
    },

    countMessagesSince: (tenantId, since) =>
      messages.countDocuments({ tenantId, createdAt: { $gte: since }, author: { $in: ['customer', 'bot', 'agent'] } }),

    botActivity: async (tenantId, from, to) => {
      const answered = { $and: [{ $ne: ['$firstBotReply', null] }, { $ne: ['$firstCustomer', null] }] };
      const rows = await messages
        .aggregate<{ handled: number; handedOff: number; responses: number; responseMs: number }>(
          [
            { $match: { tenantId, createdAt: { $gte: from, $lte: to }, author: { $in: ['customer', 'bot', 'agent'] } } },
            {
              $group: {
                _id: '$conversationId',
                firstCustomer: { $min: { $cond: [{ $eq: ['$author', 'customer'] }, '$createdAt', null] } },
                botTimes: { $push: { $cond: [{ $eq: ['$author', 'bot'] }, '$createdAt', null] } },
                hasBot: { $max: { $cond: [{ $eq: ['$author', 'bot'] }, 1, 0] } },
                hasAgent: { $max: { $cond: [{ $eq: ['$author', 'agent'] }, 1, 0] } },
              },
            },
            { $match: { hasBot: 1 } },
            { $lookup: { from: CONVERSATIONS, localField: '_id', foreignField: '_id', as: 'conversation' } },
            {
              $addFields: {
                // Traspasada = hay un traspaso registrado y no está diferido (diferido: la conversación sigue con el bot).
                handedOff: {
                  $cond: [
                    {
                      $gt: [
                        {
                          $size: {
                            $filter: {
                              input: '$conversation',
                              as: 'c',
                              cond: {
                                $and: [
                                  { $eq: ['$$c.tenantId', tenantId] },
                                  { $ne: [{ $ifNull: ['$$c.handoffRequestedAt', null] }, null] },
                                  { $ne: [{ $ifNull: ['$$c.handoffDeferred', false] }, true] },
                                ],
                              },
                            },
                          },
                        },
                        0,
                      ],
                    },
                    1,
                    0,
                  ],
                },
                firstBotReply: { $min: { $filter: { input: '$botTimes', as: 'at', cond: { $and: [{ $ne: ['$$at', null] }, { $gte: ['$$at', '$firstCustomer'] }] } } } },
              },
            },
            {
              $group: {
                _id: null,
                handled: { $sum: 1 },
                handedOff: { $sum: '$handedOff' },
                responses: { $sum: { $cond: [answered, 1, 0] } },
                responseMs: { $sum: { $cond: [answered, { $subtract: ['$firstBotReply', '$firstCustomer'] }, 0] } },
              },
            },
          ],
          { allowDiskUse: true },
        )
        .toArray();
      const row = rows[0];
      return row ? { handled: row.handled, handedOff: row.handedOff, responses: row.responses, responseSecondsTotal: row.responseMs / 1000 } : { handled: 0, handedOff: 0, responses: 0, responseSecondsTotal: 0 };
    },

    claimBot: async (tenantId, id, now, staleBefore) => {
      const claimed = await conversations.findOneAndUpdate(
        { _id: id, tenantId, $or: [{ botLockedAt: null }, { botLockedAt: { $exists: false } }, { botLockedAt: { $lt: staleBefore } }] },
        { $set: { botLockedAt: now } },
        { returnDocument: 'after', projection: { _id: 1 } },
      );
      return claimed !== null;
    },

    listStaleBotTurns: async (before, limit) => {
      const docs = await conversations
        .find(
          {
            status: 'bot_active',
            lastMessageAt: { $lt: before },
            $or: [{ botPending: true }, { botPending: { $exists: false }, lastMessageDirection: 'inbound' }],
          },
          { projection: { _id: 1, tenantId: 1 } },
        )
        .sort({ lastMessageAt: 1 })
        .limit(limit)
        .toArray();
      return docs.map((doc) => ({ tenantId: doc.tenantId, id: doc._id }));
    },

    releaseBot: async (tenantId, id) => {
      await conversations.updateOne({ _id: id, tenantId }, { $set: { botLockedAt: null } });
    },

    findLatestOpenOfContact: async (tenantId, contactId, since) => {
      const doc = await conversations.findOne(
        { tenantId, contactId, status: { $ne: 'closed' }, lastMessageAt: { $gte: since } },
        { sort: { lastMessageAt: -1 }, projection: { _id: 1 } },
      );
      return doc ? doc._id : null;
    },
  };
};
