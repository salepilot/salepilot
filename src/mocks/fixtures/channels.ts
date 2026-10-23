// @ts-nocheck
import type { Channel, Integration } from '@/shared/api';

export const mockChannels: Channel[] = [
  {
    id: 'chan-whatsapp',
    type: 'whatsapp',
    name: 'WhatsApp Oficial Ventas',
    status: 'active',
    phoneNumber: '+57 300 234 5678',
    connectedAt: '2026-01-20T10:00:00Z',
    lastSyncAt: '2026-10-23T09:10:00Z',
  },
  {
    id: 'chan-instagram',
    type: 'instagram',
    name: 'Instagram Direct @modasmedellin',
    status: 'active',
    connectedAt: '2026-02-15T12:00:00Z',
    lastSyncAt: '2026-10-23T08:50:00Z',
  },
  {
    id: 'chan-messenger',
    type: 'messenger',
    name: 'Facebook Messenger Modas',
    status: 'inactive',
    connectedAt: '2026-03-01T15:00:00Z',
    lastSyncAt: '2026-10-10T12:00:00Z',
  },
  {
    id: 'chan-webchat',
    type: 'web_chat',
    name: 'Widget Web Tienda',
    status: 'active',
    connectedAt: '2026-01-25T11:00:00Z',
    lastSyncAt: '2026-10-23T09:14:00Z',
  },
];

export const mockIntegrations: Integration[] = [
  {
    id: 'integ-shopify',
    provider: 'shopify',
    name: 'Shopify Store',
    status: 'connected',
    connectedAt: '2026-02-10T10:00:00Z',
    config: { storeDomain: 'modas-medellin.myshopify.com' },
  },
  {
    id: 'integ-mercadolibre',
    provider: 'mercadolibre',
    name: 'Mercado Libre Colombia',
    status: 'disconnected',
  },
  {
    id: 'integ-odoo',
    provider: 'odoo',
    name: 'Odoo ERP v17',
    status: 'connected',
    connectedAt: '2026-03-05T14:30:00Z',
    config: { serverUrl: 'https://odoo.modasmedellin.co', db: 'modas_prod' },
  },
  {
    id: 'integ-hubspot',
    provider: 'hubspot',
    name: 'HubSpot CRM',
    status: 'disconnected',
  },
];
