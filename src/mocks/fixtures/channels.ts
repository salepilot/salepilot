import type { components } from '@/shared/api';

/** Canales e integraciones tal como los define el contrato (api/openapi.yaml). */
export type ChannelFixture = components['schemas']['Channel'];
export type IntegrationFixture = components['schemas']['Integration'];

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
    status: 'needs_attention',
    phoneNumber: null,
    accountLabel: '@mi_tienda',
    statusReason: 'token_expired',
    lastSyncAt: null,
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
