import type { SubscriptionPlan } from '@/shared/api';

import type { PlanFeature } from './types';

export const isPlanFeature = (feature: string): feature is PlanFeature => {
  return [
    'odoo_sync',
    'unlimited_bots',
    'custom_rbac',
    'multi_channel',
    'export_data',
    'team_management',
  ].includes(feature);
};

export interface PlanConfig {
  id: SubscriptionPlan;
  name: string;
  price: string;
  maxBots: number;
  maxLeadsPerDay: number;
  maxUsers: number;
  maxOdooSyncs: number;
  allowedChannels: string[];
  features: string[];
  hasOdoo: boolean;
  canManageTeam: boolean;
}

export const PLAN_CONFIGS: Record<SubscriptionPlan, PlanConfig> = {
  starter: {
    id: 'starter',
    name: 'Iniciador',
    price: '$29',
    maxBots: 1,
    maxLeadsPerDay: 50,
    maxUsers: 1,
    maxOdooSyncs: 0,
    allowedChannels: ['WhatsApp'],
    hasOdoo: false,
    canManageTeam: false,
    features: ['1 Bot de WhatsApp', 'Hasta 50 leads/día', '1 Usuario administrador', 'Soporte por email']
  },
  pro: {
    id: 'pro',
    name: 'Pro',
    price: '$79',
    maxBots: 5,
    maxLeadsPerDay: 500,
    maxUsers: 5,
    maxOdooSyncs: 100,
    allowedChannels: ['WhatsApp', 'Instagram', 'Facebook Messenger'],
    hasOdoo: true,
    canManageTeam: true,
    features: ['5 Bots multicanal', 'WhatsApp & Instagram', 'Hasta 500 leads/día', '5 Vendedores incluidos', 'Sincronización Odoo ERP']
  },
  business: {
    id: 'business',
    name: 'Negocios',
    price: '$199',
    maxBots: 20,
    maxLeadsPerDay: 5000,
    maxUsers: 20,
    maxOdooSyncs: 1000,
    allowedChannels: ['WhatsApp', 'Instagram', 'Facebook Messenger'],
    hasOdoo: true,
    canManageTeam: true,
    features: ['20 Bots ilimitados', 'Todos los canales incluidos', 'Leads de alto volumen', 'Hasta 20 usuarios', 'Soporte prioritario 24/7']
  }
};
