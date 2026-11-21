import { newId } from '../shared/ids.js';
import type { ChannelDeps } from '../modules/channels/application/useCases.js';
import type { MetaWebhookDeps } from '../modules/channels/application/metaWebhook.js';
import { sendThroughChannel } from '../modules/channels/application/outbound.js';
import { createChannelRoutes } from '../modules/channels/http/routes.js';
import { createMetaGraph } from '../modules/channels/infrastructure/metaGraph.js';
import { createMongoConnectSessionStore } from '../modules/channels/infrastructure/mongoChannelStore.js';
import type { ContactDeps } from '../modules/contacts/application/useCases.js';
import { findOrCreateContact } from '../modules/contacts/application/useCases.js';
import { applyDeliveryStatus, applyReadReceipt, receiveInbound } from '../modules/conversations/application/useCases.js';
import { MEDIA_FOLDER } from '../modules/conversations/domain/rules.js';
import type { InboundExtrasDeps } from '../modules/channels/application/inboundExtras.js';
import type { ConversationDeps } from '../modules/conversations/application/useCases.js';
import { createBotRoutes } from '../modules/bot/http/routes.js';
import { isBotActive, type BotDeps } from '../modules/bot/application/useCases.js';
import { createMongoBotStore } from '../modules/bot/infrastructure/mongoBotStore.js';
import { createMongoConversationStore } from '../modules/conversations/infrastructure/mongoConversationStore.js';
import { createConversationRoutes } from '../modules/conversations/http/routes.js';
import { createPanelEventsRoutes } from '../modules/conversations/http/events.js';
import type { Platform } from './platform.js';
import type { Access } from './access.js';

/** Conversaciones, bot, canales (Meta) y avisos en tiempo real. */
export const composeMessaging = (p: Platform, access: Access, contactDeps: ContactDeps) => {
  const { config, mongo, overrides, httpFor, clock, cipher, channelStore, eventBus, storage } = p;
  const { guards, authStore, members } = access;
  // Conversaciones y avisos en tiempo real.
  const meta = createMetaGraph({
    appId: config.META_APP_ID,
    appSecret: config.META_APP_SECRET,
    oauthUrl: config.META_OAUTH_URL,
    graphUrl: config.META_GRAPH_URL,
    redirectUri: config.META_REDIRECT_URI ?? `${(config.API_PUBLIC_URL ?? `http://localhost:${config.PORT}`).replace(/\/+$/, '')}/api/v1/channels/connect/callback`,
    http: httpFor('Meta'),
  });
  const conversationStore = createMongoConversationStore(mongo.db);
  // Bot: configuración, estado y métricas. Hasta B16 (LlmPort) nadie responde, así que `isActive` es falso aunque el negocio lo active.
  const botDeps: BotDeps = {
    store: createMongoBotStore(mongo.db),
    people: { nameOf: async (userId) => (await authStore.findUserById(userId))?.fullName ?? null },
    activity: { between: (tenantId, from, to) => conversationStore.botActivity(tenantId, from, to) },
    responder: overrides.botResponder ?? { available: () => false },
    gate: guards,
    clock,
  };
  const botRoutes = createBotRoutes(botDeps);
  const conversationDeps: ConversationDeps = {
    store: conversationStore,
    team: {
      canHandle: async (tenantId, userId) => {
        const member = await members.find(tenantId, userId);
        return member !== null && member.status === 'active' && member.role !== 'viewer';
      },
    },
    contacts: {
      findOrCreate: (tenantId, input) =>
        findOrCreateContact(contactDeps, tenantId, {
          fullName: input.fullName,
          phone: input.phone,
          email: null,
          channel: input.channel === 'store_assistant' ? 'webchat' : input.channel,
          ...(input.resolveName ? { resolveName: input.resolveName } : {}),
        }),
    },
    bot: { isActive: (tenantId) => isBotActive(botDeps, tenantId) },
    // Adjuntos entrantes: carpeta privada `{tenantId}/media/`, una clave nueva por archivo; se ven con una dirección temporal.
    media: {
      put: async (tenantId, extension, contentType, bytes) => {
        const key = `${tenantId}/${MEDIA_FOLDER}/${newId('att')}.${extension}`;
        await storage.put(key, bytes, contentType);
        return key;
      },
      remove: (key) => storage.remove(key),
      readUrl: (key, expiresSeconds) => storage.presign(key, { method: 'GET', expiresSeconds }),
    },
    // Webchat y asistente de la tienda no salen a un proveedor; WhatsApp, Instagram y Messenger salen por Meta.
    sender: {
      send: async (conversation, message) =>
        conversation.channel === 'webchat' || conversation.channel === 'store_assistant'
          ? { status: 'sent', providerMessageId: null }
          : sendThroughChannel(
              { channels: channelStore, transport: meta, cipher, clock },
              { tenantId: conversation.tenantId, channelType: conversation.channel, channelId: conversation.channelId, recipient: conversation.contactPhone, text: message.content },
            ),
    },
    events: eventBus,
    gate: guards,
    clock,
  };
  const conversationRoutes = createConversationRoutes(conversationDeps);

  // Canales: conexión con Meta (OAuth), webhook de entrada y estados de entrega. Implementada, sin validar contra el proveedor.
  const channelDeps: ChannelDeps = {
    channels: channelStore,
    sessions: createMongoConnectSessionStore(mongo.db),
    provider: meta,
    cipher,
    gate: guards,
    clock,
  };
  // Archivos y nombre de perfil de los mensajes entrantes: usan el token del canal y el mismo cliente HTTP de Meta.
  const extras: InboundExtrasDeps = { channels: channelStore, transport: meta, cipher };
  const metaWebhookDeps: MetaWebhookDeps = {
    channels: channelStore,
    inbound: {
      receive: async (tenantId, message) => {
        await receiveInbound(conversationDeps, tenantId, {
          channel: message.channelType,
          channelId: message.channelId,
          phone: message.contactKey,
          name: message.contactName,
          providerMessageId: message.providerMessageId,
          text: message.text,
          type: message.type,
          receivedAt: message.receivedAt,
          ...(message.attachment ? { attachment: message.attachment } : {}),
          ...(message.resolveName ? { resolveName: message.resolveName } : {}),
        });
      },
    },
    delivery: {
      update: async (tenantId, providerMessageId, status, failureCode) => {
        await applyDeliveryStatus(conversationDeps, tenantId, providerMessageId, status, failureCode);
      },
      markRead: async (tenantId, receipt) => {
        await applyReadReceipt(conversationDeps, tenantId, {
          channel: receipt.channelType,
          channelId: receipt.channelId,
          contactPhone: receipt.contactKey,
          watermark: receipt.watermark,
          mid: receipt.mid,
        });
      },
    },
    extras,
    appSecret: config.META_APP_SECRET,
    verifyToken: config.META_VERIFY_TOKEN,
    clock,
  };
  const channelRoutes = createChannelRoutes(channelDeps, metaWebhookDeps, { panelBaseUrl: config.APP_BASE_URL.replace(/\/+$/, '') });
  const panelEventsRoutes = createPanelEventsRoutes(eventBus);
  return { conversationDeps, botRoutes, conversationRoutes, channelRoutes, panelEventsRoutes };
};
