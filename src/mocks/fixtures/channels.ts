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
    lastSyncAt: new Date().toISOString(),
  },
  {
    id: 'ch_instagram',
    type: 'instagram',
    name: 'Instagram Direct',
    status: 'needs_attention',
    phoneNumber: null,
    lastSyncAt: null,
  },
];

export const integrationsFixture: IntegrationFixture[] = [
  {
    id: 'int_shopify',
    provider: 'shopify',
    name: 'Tienda Shopify',
    status: 'connected',
    lastSyncAt: new Date().toISOString(),
  },
  {
    id: 'int_woo',
    provider: 'woocommerce',
    name: 'WooCommerce',
    status: 'disconnected',
    lastSyncAt: null,
  },
];
