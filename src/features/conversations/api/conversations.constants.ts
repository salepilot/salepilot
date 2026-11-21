import type { TranslationKey } from '@/shared/i18n/types';
import { panelPath } from '@/shared/navigation';
import type { ConversationChannel } from './queryKeys';
import type { ConversationViewModel } from './mappers';

export const CONVERSATIONS_PAGE_SIZE = 20;
export const MESSAGES_PAGE_SIZE = 30;

/** Raíz de la clave de caché de Contactos (la feature Contactos es dueña de las subclaves). */
export const CONTACTS_QUERY_ROOT = ['contacts'] as const;

/** Mensaje técnico interno (la UI usa el catálogo i18n). */
export const EMPTY_CONVERSATION_ERROR = 'Respuesta vacía del servidor (conversaciones)';

export const CHANNEL_LABEL: Record<ConversationChannel, TranslationKey> = {
  whatsapp: 'contacts.channel.whatsapp',
  instagram: 'contacts.channel.instagram',
  messenger: 'contacts.channel.messenger',
  webchat: 'contacts.channel.webchat',
  store_assistant: 'conversations.channel.store_assistant',
};

export const CONVERSATION_STATUS_LABEL: Record<ConversationViewModel['status'], TranslationKey> = {
  bot_active: 'conversations.status.bot',
  waiting_agent: 'conversations.status.waiting',
  agent_active: 'conversations.status.agent',
  closed: 'conversations.status.closed',
};

export const CONVERSATION_STATUS_VARIANT: Record<ConversationViewModel['status'], 'info' | 'warning' | 'success' | 'neutral'> = {
  bot_active: 'info',
  waiting_agent: 'warning',
  agent_active: 'success',
  closed: 'neutral',
};

export const HANDOFF_REASON_LABEL: Record<NonNullable<ConversationViewModel['handoffReason']>, TranslationKey> = {
  keyword: 'conversations.handoffReason.keyword',
  repeated_failure: 'conversations.handoffReason.repeated_failure',
  complaint: 'conversations.handoffReason.complaint',
  customer_request: 'conversations.handoffReason.customer_request',
};

/** Parámetro de URL del filtro de estado. */
export const STATUS_PARAM = 'status';
export const VIEW_PARAM = 'view';
export const SORT_PARAM = 'sort';
/** Filtro por id opaco de contacto (viene de «Ir al chat»; reemplaza al teléfono en la dirección). */
export const CONTACT_PARAM = 'contactId';
/** Tope de páginas que se piden para encontrar las conversaciones de un contacto. */
export const CONTACT_FILTER_MAX_PAGES = 25;
export const UNREPLIED_PARAM = 'unreplied';
export const CONVERSATION_VIEWS = ['all', 'mine', 'unassigned'] as const;
export type ConversationView = (typeof CONVERSATION_VIEWS)[number];

/** Presentación de la lista: tarjetas o tabla. Vive en la dirección, como en Pedidos y Contactos. */
export const LAYOUT_PARAM = 'layout';
export const CONVERSATION_LAYOUTS = ['table', 'cards'] as const;
export type ConversationLayout = (typeof CONVERSATION_LAYOUTS)[number];

export const parseConversationView = (value: string | null | undefined): ConversationView =>
  CONVERSATION_VIEWS.find((view) => view === value) ?? 'all';

/** Canales que se pueden elegir al registrar un contacto a mano. */
export const LEAD_CHANNELS = ['whatsapp', 'instagram', 'messenger', 'webchat'] as const;
export type LeadChannel = (typeof LEAD_CHANNELS)[number];

/** Rutas internas (identificadores, no texto visible). */
export const CONVERSATIONS_PATH = panelPath.conversations();
export const conversationNewPath = (): string => panelPath.conversationNew();
export const conversationPath = (id: string): string => panelPath.conversation(id);
export const contactPath = (id: string): string => panelPath.contact(id);

/** Identificadores y valores técnicos de la bandeja (no son texto visible). */
export const SORT_VALUES = { newest: 'newest', oldest: 'oldest' } as const;
/** Valor de `assignee` que pide las conversaciones sin responsable. */
export const UNASSIGNED_ASSIGNEE = 'unassigned';
/** Valor del parámetro de URL de un filtro activado. */

/**
 * Origen de la navegación hacia un chat, para que «Volver» describa a dónde lleva de verdad.
 * Desde la propia bandeja (lista o chats vecinos) el destino fijo es la lista con sus filtros.
 */
export type BackOrigin = 'conversations' | 'order' | 'orders' | 'contact' | 'contacts' | 'other';

export const resolveBackOrigin = (previousPathname: string | null | undefined): BackOrigin => {
  if (!previousPathname) return 'conversations';
  const matches = (base: string): boolean => previousPathname === base || previousPathname.startsWith(`${base}/`);
  if (matches(panelPath.conversations())) return 'conversations';
  if (previousPathname.startsWith(`${panelPath.orders()}/`)) return 'order';
  if (previousPathname === panelPath.orders()) return 'orders';
  if (previousPathname.startsWith(`${panelPath.contacts()}/`)) return 'contact';
  if (previousPathname === panelPath.contacts()) return 'contacts';
  return 'other';
};
export const ACTIVE_PARAM = 'true';

/** Claves de los chips de filtros activos y clases del selector de vistas (no son texto de la interfaz). */
export const ACTIVE_CHIP_KEYS = { view: 'view', status: 'status', unreplied: 'unreplied' } as const;
export const VIEW_CONTROL_CLASSES = { sheet: '', inline: 'sm:w-auto' } as const;
