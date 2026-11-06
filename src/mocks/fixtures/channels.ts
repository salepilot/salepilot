import type { components } from '@/shared/api';

/** Canales e integraciones tal como los define el contrato (api/openapi.yaml). */
export type ChannelFixture = components['schemas']['Channel'];
export type IntegrationFixture = components['schemas']['Integration'];

/**
 * Canales de ejemplo todos conectados: WhatsApp, Instagram, Messenger y chat web. Así «Canales»
 * enseña el uso real de cada tarjeta, el estado activo y la sincronización, sin dejar canales a medias.
 */
export const channelsFixture: ChannelFixture[] = [
  {
    id: 'ch_whatsapp',
    type: 'whatsapp',
    name: 'WhatsApp Business Principal',
    status: 'connected',
    phoneNumber: '+573001234567',
    accountLabel: null,
    statusReason: null,
    lastSyncAt: new Date().toISOString(),
  },
  {
    id: 'ch_instagram',
    type: 'instagram',
    name: 'Instagram Direct',
    status: 'connected',
    phoneNumber: null,
    accountLabel: '@mi_tienda',
    statusReason: null,
    lastSyncAt: new Date().toISOString(),
  },
  {
    id: 'ch_messenger',
    type: 'messenger',
    name: 'Messenger de la página',
    status: 'connected',
    phoneNumber: null,
    accountLabel: 'La Juguetería',
    statusReason: null,
    lastSyncAt: new Date().toISOString(),
  },
  {
    id: 'ch_webchat',
    type: 'webchat',
    name: 'Chat de la tienda',
    status: 'connected',
    phoneNumber: null,
    accountLabel: 'lajugueteria.co',
    statusReason: null,
    lastSyncAt: new Date().toISOString(),
  },
];

export const integrationsFixture: IntegrationFixture[] = [
  {
    id: 'int_shopify',
    provider: 'shopify',
    name: 'Tienda Shopify',
    status: 'connected',
    lastErrorCode: null,
    lastSyncAt: new Date().toISOString(),
  },
  {
    id: 'int_woo',
    provider: 'woocommerce',
    name: 'WooCommerce',
    status: 'disconnected',
    lastErrorCode: null,
    lastSyncAt: null,
  },
];
