import type { Db, Filter } from 'mongodb';
import { tenantCollection } from '../../../infrastructure/mongo/tenantCollection.js';
import { MongoServerError } from 'mongodb';
import type { ConversationStore, ListQuery, Page } from '../application/ports.js';
import type { ConversationRecord, DeliveryStatus, MessageRecord } from '../domain/types.js';

const CONVERSATIONS = 'conversations';
const MESSAGES = 'messages';
const DUPLICATE_KEY = 11000;
/** Decisión 18: los mensajes se conservan 90 días. */
const MESSAGE_RETENTION_SECONDS = 90 * 24 * 60 * 60;

interface ConversationDoc extends ConversationRecord {
  _id: string;
}

interface MessageDoc extends MessageRecord {
  _id: string;
}

export const ensureConversationIndexes = async (db: Db): Promise<void> => {
  const conversations = tenantCollection(db, CONVERSATIONS);
  await conversations.ensureIndex({ tenantId: 1, status: 1, lastMessageAt: -1 });
  await conversations.ensureIndex({ tenantId: 1, assigneeId: 1, lastMessageAt: -1 });
  await conversations.ensureIndex({ tenantId: 1, contactId: 1, channel: 1, status: 1 });
  await conversations.ensureIndex({ tenantId: 1, contactId: 1, lastMessageAt: -1 });
  const messages = tenantCollection(db, MESSAGES);
  await messages.ensureIndex({ tenantId: 1, conversationId: 1, createdAt: -1, _id: -1 });
  // Un reintento del proveedor (mismo id de mensaje) no duplica nada.
  await messages.ensureIndex(
    { tenantId: 1, providerMessageId: 1 },
    { unique: true, partialFilterExpression: { providerMessageId: { $type: 'string' } } },
  );
  // Excepción documentada: el índice TTL no empieza por `tenantId` (MongoDB exige un solo campo de fecha).
  await messages.ensureIndex({ createdAt: 1 }, { expireAfterSeconds: MESSAGE_RETENTION_SECONDS });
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
  createdAt: doc.createdAt,
});

export const createMongoConversationStore = (db: Db): ConversationStore => {
  const conversations = tenantCollection<ConversationDoc>(db, CONVERSATIONS);
  const messages = tenantCollection<MessageDoc>(db, MESSAGES);

  return {
    insert: async (conversation) => {
      await conversations.forTenant(conversation.tenantId).insertOne({ _id: conversation.id, ...conversation });
    },

    find: async (tenantId, id) => {
      const doc = await conversations.forTenant(tenantId).findOne({ _id: id, tenantId });
      return doc ? toConversation(doc) : null;
    },

    findOpen: async (tenantId, contactId, channel, channelId = null) => {
      const filter: Filter<ConversationDoc> = { tenantId, contactId, channel, status: { $ne: 'closed' } };
      if (channelId !== null) filter.channelId = channelId;
      const doc = await conversations.forTenant(tenantId).findOne(filter, { sort: { createdAt: -1 } });
      return doc ? toConversation(doc) : null;
    },

    list: async (tenantId, query: ListQuery): Promise<Page<ConversationRecord>> => {
      const filter: Filter<ConversationDoc> = { tenantId };
      if (query.status) filter.status = query.status;
      if (query.assigneeId !== undefined) filter.assigneeId = query.assigneeId;
      if (query.unreplied === true) {
        filter.lastMessageDirection = 'inbound';
        filter.status = query.status ?? { $in: ['waiting_agent', 'agent_active'] };
      }
      if (query.contactId) filter.contactId = query.contactId;
      if (query.text) filter.searchText = { $regex: escapeRegex(query.text) };
      const cursor = decodeCursor(query.cursor);
      const direction = query.sort === 'newest' ? -1 : 1;
      if (cursor) {
        const compare = direction === -1 ? '$lt' : '$gt';
        const at = new Date(cursor.t);
        filter.$or = [{ lastMessageAt: { [compare]: at } }, { lastMessageAt: at, _id: { [compare]: cursor.id } }];
      }
      const docs = await conversations
        .forTenant(tenantId)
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
      const updated = await conversations.forTenant(tenantId).findOneAndUpdate(
        filter,
        { $set: { ...change, updatedAt: now } },
        { returnDocument: 'after' },
      );
      if (updated) return toConversation(updated);
      return (await conversations.forTenant(tenantId).countDocuments({ _id: id, tenantId })) === 0 ? 'missing' : 'conflict';
    },

    touch: async (tenantId, id, update) => {
      const set: Record<string, unknown> = {
        lastMessageAt: update.message.createdAt,
        lastMessagePreview: update.preview,
        lastMessageDirection: update.message.direction,
        updatedAt: update.message.createdAt,
      };
      if (update.awaitingReplySince !== 'keep') set['awaitingReplySince'] = update.awaitingReplySince;
      if (update.windowEndsAt !== 'keep') set['whatsappWindowEndsAt'] = update.windowEndsAt;
      if (update.unread === 'reset') set['unreadCount'] = 0;
      const updated = await conversations.forTenant(tenantId).findOneAndUpdate(
        { _id: id, tenantId },
        { $set: set, ...(typeof update.unread === 'number' ? { $inc: { unreadCount: update.unread } } : {}) },
        { returnDocument: 'after' },
      );
      return updated ? toConversation(updated) : 'missing';
    },

    hasProviderMessage: async (tenantId, providerMessageId) =>
      (await messages.forTenant(tenantId).countDocuments({ tenantId, providerMessageId }, { limit: 1 })) > 0,

    insertMessage: async (message) => {
      try {
        await messages.forTenant(message.tenantId).insertOne({ _id: message.id, ...message });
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
        .forTenant(tenantId)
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
      await messages.forTenant(tenantId).updateOne(
        { _id: messageId, tenantId },
        { $set: { deliveryStatus: status, failureCode, ...(providerMessageId ? { providerMessageId } : {}) } },
      );
    },

    setDeliveryByProvider: async (tenantId, providerMessageId, status, failureCode) => {
      const from: DeliveryStatus[] = status === 'sent' || status === 'failed' ? ['pending'] : status === 'delivered' ? ['pending', 'sent'] : ['pending', 'sent', 'delivered'];
      if (status === 'failed') from.push('sent');
      const doc = await messages.forTenant(tenantId).findOneAndUpdate(
        { tenantId, providerMessageId, direction: 'outbound', deliveryStatus: { $in: from } },
        { $set: { deliveryStatus: status, failureCode } },
        { returnDocument: 'after' },
      );
      return doc ? { conversationId: doc.conversationId } : null;
    },

    findProviderMessageTime: async (tenantId, providerMessageId) => {
      const doc = await messages.forTenant(tenantId).findOne({ tenantId, providerMessageId }, { projection: { createdAt: 1 } });
      return doc ? doc.createdAt : null;
    },

    markReadThrough: async (tenantId, target, upTo) => {
      const owners = await conversations
        .forTenant(tenantId)
        .find({ tenantId, channel: target.channel, channelId: target.channelId, contactPhone: target.contactPhone }, { projection: { _id: 1 } })
        .limit(20)
        .toArray();
      if (owners.length === 0) return [];
      const pending = await messages
        .forTenant(tenantId)
        .find(
          { tenantId, conversationId: { $in: owners.map((owner) => owner._id) }, direction: 'outbound', author: { $ne: 'system' }, deliveryStatus: { $in: ['pending', 'sent', 'delivered'] }, createdAt: { $lte: upTo } },
          { projection: { _id: 1, conversationId: 1 } },
        )
        .limit(500)
        .toArray();
      if (pending.length === 0) return [];
      await messages.forTenant(tenantId).updateMany({ tenantId, _id: { $in: pending.map((message) => message._id) } }, { $set: { deliveryStatus: 'read' } });
      return [...new Set(pending.map((message) => message.conversationId))];
    },

    botActivity: async (tenantId, from, to) => {
      const answered = { $and: [{ $ne: ['$firstBotReply', null] }, { $ne: ['$firstCustomer', null] }] };
      const rows = await messages
        .forTenant(tenantId)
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
            {
              $addFields: {
                firstBotReply: { $min: { $filter: { input: '$botTimes', as: 'at', cond: { $and: [{ $ne: ['$$at', null] }, { $gte: ['$$at', '$firstCustomer'] }] } } } },
              },
            },
            {
              $group: {
                _id: null,
                handled: { $sum: 1 },
                handedOff: { $sum: '$hasAgent' },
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

    findLatestOpenOfContact: async (tenantId, contactId, since) => {
      const doc = await conversations.forTenant(tenantId).findOne(
        { tenantId, contactId, status: { $ne: 'closed' }, lastMessageAt: { $gte: since } },
        { sort: { lastMessageAt: -1 }, projection: { _id: 1 } },
      );
      return doc ? doc._id : null;
    },
  };
};
