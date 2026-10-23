// @ts-nocheck
import type { Plan, Entitlements } from '@/shared/api';

export const mockPlans: Plan[] = [
  {
    id: 'free',
    name: 'Gratuito',
    description: 'Funciones básicas para pequeños negocios empezando a vender',
    priceMonthly: 0,
    priceAnnually: 0,
    currency: 'COP',
    features: [
      'Hasta 100 mensajes al mes',
      '1 canal conectado (WhatsApp o Web Chat)',
      '1 usuario',
      'Sin integraciones externas',
    ],
    limits: {
      messages_month: 100,
      channels: 1,
      seats: 1,
      connectors: 0,
      ai_tokens: 10000,
    },
  },
  {
    id: 'pro',
    name: 'Pro',
    description: 'Para negocios en crecimiento que buscan automatizar sus ventas con IA',
    priceMonthly: 189000,
    priceAnnually: 1890000,
    currency: 'COP',
    features: [
      'Hasta 2.500 mensajes al mes',
      'Hasta 4 canales conectados (WhatsApp, Instagram, Messenger, Web)',
      'Hasta 5 usuarios de equipo',
      'Integración con Shopify, Mercado Libre y Odoo ERP',
      'Simulador de Bot y asistente virtual',
      'Exportación de métricas y analítica avanzada',
    ],
    limits: {
      messages_month: 2500,
      channels: 4,
      seats: 5,
      connectors: 3,
      ai_tokens: 250000,
    },
  },
  {
    id: 'business',
    name: 'Business',
    description: 'Para medianas y grandes empresas con operaciones omnicanal de alto volumen',
    priceMonthly: 399000,
    priceAnnually: 3990000,
    currency: 'COP',
    features: [
      'Hasta 10.000 mensajes al mes',
      'Canales ilimitados',
      'Hasta 15 usuarios',
      'Conectores ilimitados y soporte prioritario',
      'Modelos de IA personalizados y SLA 99.9%',
    ],
    limits: {
      messages_month: 10000,
      channels: 10,
      seats: 15,
      connectors: 10,
      ai_tokens: 1000000,
    },
  },
];

export const mockBaseEntitlements: Entitlements = {
  limits: {
    messages_month: 2500,
    channels: 4,
    seats: 5,
    connectors: 3,
    ai_tokens: 250000,
  },
  features: {
    'channels.instagram': true,
    'bot.simulator': true,
    'analytics.export': true,
    'store.assistant': true,
  },
};
