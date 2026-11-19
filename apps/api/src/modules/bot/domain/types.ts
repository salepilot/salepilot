import type { components } from '@salepilot/contract';

type Schemas = components['schemas'];

export type BotConfigView = Schemas['BotConfig'];
export type WhatsappTemplate = BotConfigView['whatsappTemplates'][number];
export type WeeklyRange = BotConfigView['businessHours']['schedule'][number];
export type ScheduleException = Schemas['ScheduleException'];
export type HandoffChannelHours = Schemas['HandoffChannelHours'];
export type BotRunState = Schemas['BotRunState'];
export type MetricsRange = Schemas['BotMetrics']['range'];

/** Lo que edita la persona: la configuración sin identificación, versión, etag ni fecha (esas las pone el servidor). */
export type BotConfigBody = Omit<BotConfigView, 'id' | 'version' | 'etag' | 'updatedAt'>;

/**
 * Una fila por negocio. `revision` es la versión del borrador (sube con cada guardado, restauración o publicación);
 * `publishedRevision` es la de lo publicado (sube solo al publicar). El bot en vivo lee solo `published`.
 */
export interface BotConfigRecord {
  tenantId: string;
  revision: number;
  publishedRevision: number;
  draft: BotConfigBody;
  published: BotConfigBody;
  /** Versión inmutable que corresponde a lo publicado; `null` mientras se usa la configuración inicial. */
  publishedVersionId: string | null;
  publishedAt: Date | null;
  status: BotRunState;
  statusUpdatedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

/** Copia inmutable de lo que se publicó (se conservan las últimas 10). */
export interface BotConfigVersionRecord {
  id: string;
  tenantId: string;
  config: BotConfigBody;
  publishedAt: Date;
  publishedById: string;
  publishedByName: string;
}

/** Actividad del bot en un periodo, ya agregada por quien guarda los mensajes. */
export interface BotActivity {
  /** Conversaciones donde el bot respondió. */
  handled: number;
  /** De ellas, las que además atendió una persona del equipo. */
  handedOff: number;
  /** Conversaciones con respuesta del bot a un mensaje del cliente, y la suma de segundos que tardó la primera. */
  responses: number;
  responseSecondsTotal: number;
}

/** Motivos de traspaso que registra el servidor. El contrato publica cuatro en `handoffReason` y el resto en `handoffOrigin`. */
export type HandoffReason =
  | NonNullable<Schemas['Conversation']['handoffReason']>
  | NonNullable<Schemas['Conversation']['handoffOrigin']>;
export type BotSource = Schemas['BotSource'];

/** Producto real del catálogo del negocio que el bot puede mencionar (lectura pública: solo activos y visibles). */
export interface CatalogCandidate {
  id: string;
  title: string;
  /** Descripción en texto plano y corta (el HTML del negocio nunca llega al modelo). */
  description: string;
  /** El precio del catálogo ya incluye el IVA cuando aplica. */
  taxApplies: boolean;
  variants: Array<{ title: string; priceCop: number; available: boolean }>;
}

/** Un mensaje de la conversación, en orden, que el bot usa como contexto. */
export interface BotHistoryItem {
  author: 'customer' | 'bot' | 'agent';
  text: string;
}
