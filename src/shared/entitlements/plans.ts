/**
 * Catálogo de Planes y Formato de Precios en COP (es-CO)
 * Los precios se expresan en pesos colombianos (COP) con impuestos incluidos.
 */

export interface PlanDefinition {
  id: 'free' | 'pro' | 'business';
  name: string;
  priceCopMonth: number;
  priceCopYear: number;
  trialDays: number;
  description: string;
  features: string[];
  limits: {
    messages_month: number;
    channels: number;
    seats: number;
    connectors: number;
    ai_tokens: number;
  };
}

export const COP_FORMATTER = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  maximumFractionDigits: 0,
});

export function formatCopPrice(amountInCop: number): string {
  return COP_FORMATTER.format(amountInCop);
}

export const PLANS_CATALOG: Record<'free' | 'pro' | 'business', PlanDefinition> = {
  free: {
    id: 'free',
    name: 'Gratuito',
    description: 'Funciones básicas para pequeños negocios que están comenzando',
    priceCopMonth: 0,
    priceCopYear: 0,
    trialDays: 0,
    features: [
      'Hasta 100 mensajes al mes',
      '1 canal conectado (WhatsApp o Web Chat)',
      '1 usuario',
      'Sin integraciones externas',
      'Exportación de datos siempre disponible',
    ],
    limits: {
      messages_month: 100,
      channels: 1,
      seats: 1,
      connectors: 0,
      ai_tokens: 10000,
    },
  },
  pro: {
    id: 'pro',
    name: 'Pro',
    description: 'Para negocios en crecimiento que buscan automatizar sus ventas con IA',
    priceCopMonth: 189000,
    priceCopYear: 1890000,
    trialDays: 14,
    features: [
      'Hasta 2.500 mensajes al mes',
      'Hasta 4 canales conectados (WhatsApp, Instagram, Web)',
      'Hasta 5 usuarios de equipo',
      'Integración con Shopify, Mercado Libre y Odoo ERP',
      'Simulador de bot y asistente virtual',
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
  business: {
    id: 'business',
    name: 'Negocios',
    description: 'Para empresas con operaciones omnicanal de alto volumen',
    priceCopMonth: 399000,
    priceCopYear: 3990000,
    trialDays: 14,
    features: [
      'Hasta 10.000 mensajes al mes',
      'Canales ilimitados (hasta 10 simultáneos)',
      'Hasta 15 usuarios de equipo',
      'Conectores ilimitados y soporte prioritario',
      'Modelos de IA personalizados y SLA garantizado',
    ],
    limits: {
      messages_month: 10000,
      channels: 10,
      seats: 15,
      connectors: 10,
      ai_tokens: 1000000,
    },
  },
};

// Legacy compatibility shim for previous components
export const PLAN_CONFIGS = {
  starter: {
    ...PLANS_CATALOG.free,
    price: formatCopPrice(0),
    maxBots: 1,
    maxLeadsPerDay: 50,
    maxUsers: 1,
    maxOdooSyncs: 0,
    allowedChannels: ['WhatsApp'],
    hasOdoo: false,
    canManageTeam: false,
  },
  pro: {
    ...PLANS_CATALOG.pro,
    price: formatCopPrice(189000),
    maxBots: 4,
    maxLeadsPerDay: 500,
    maxUsers: 5,
    maxOdooSyncs: 100,
    allowedChannels: ['WhatsApp', 'Instagram', 'Web'],
    hasOdoo: true,
    canManageTeam: true,
  },
  business: {
    ...PLANS_CATALOG.business,
    price: formatCopPrice(399000),
    maxBots: 10,
    maxLeadsPerDay: 5000,
    maxUsers: 15,
    maxOdooSyncs: 1000,
    allowedChannels: ['WhatsApp', 'Instagram', 'Web'],
    hasOdoo: true,
    canManageTeam: true,
  },
};
export type PlanConfig = typeof PLAN_CONFIGS['pro'];

export const isPlanFeature = (feature: string): boolean => {
  return [
    'odoo_sync',
    'unlimited_bots',
    'custom_rbac',
    'multi_channel',
    'export_data',
    'team_management',
    'channels.instagram',
    'bot.simulator',
    'analytics.export',
    'store.assistant',
  ].includes(feature);
};

