import type { components } from '@salepilot/contract';

export type ChannelView = components['schemas']['Channel'];
export type ChannelType = ChannelView['type'];
export type ChannelStatus = ChannelView['status'];
export type ChannelStatusReason = components['schemas']['ChannelStatusReason'];
export type ChannelConnectErrorCode = components['schemas']['ChannelConnectErrorCode'];

/** Canales que se conectan con Meta. El webchat nace con la tienda y no pasa por la conexión. */
export type MetaChannelType = Exclude<ChannelType, 'webchat'>;

/**
 * Canal de un negocio. El token de acceso vive cifrado por campo (`sealedToken`) y nunca sale de este módulo: ni en una
 * respuesta, ni en un log, ni en un evento.
 */
export interface ChannelRecord {
  id: string;
  tenantId: string;
  type: ChannelType;
  name: string;
  status: ChannelStatus;
  statusReason: ChannelStatusReason | null;
  /** Identificador que Meta pone en el webhook (`phone_number_id`, id de la página o de la cuenta de Instagram): resuelve el negocio. */
  externalId: string | null;
  /** Identificador desde el que se envía (`/{sendId}/messages`). */
  sendId: string | null;
  /** Identificador al que se suscribe la app para recibir eventos (cuenta de WhatsApp Business o página). */
  subscribeId: string | null;
  phoneNumber: string | null;
  accountLabel: string | null;
  sealedToken: string | null;
  connectedBy: string | null;
  lastSyncAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

/** Sesión de conexión: vive 10 minutos y se consume una sola vez. Solo guarda el hash del `state`. */
export interface ConnectSessionRecord {
  stateHash: string;
  tenantId: string;
  userId: string;
  type: MetaChannelType;
  name: string;
  reconnectChannelId: string | null;
  /** Hash del valor que solo tiene el navegador que empezó la conexión (cookie `httpOnly`). */
  bindingHash: string;
  expiresAt: Date;
}

/** Lo que Meta dice de la cuenta que la persona autorizó. */
export interface DiscoveredAccount {
  externalId: string;
  sendId: string;
  subscribeId: string;
  /** Token con el que se envía: el de la página en Messenger e Instagram, el mismo de la persona en WhatsApp. */
  accessToken: string;
  phoneNumber: string | null;
  accountLabel: string | null;
}
