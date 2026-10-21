import { Lead, Product, BotConfig, Subscription, SubscriptionPlan } from '../types/api';

const API_BASE = '/api'; // Backend proxy

export const api = {
  leads: {
    list: (): Promise<Lead[]> => fetch(`${API_BASE}/leads`).then(res => res.json()),
  },
  catalog: {
    list: (): Promise<Product[]> => fetch(`${API_BASE}/products`).then(res => res.json()),
  },
  bots: {
    getConfig: (): Promise<BotConfig> => fetch(`${API_BASE}/bots/config`).then(res => res.json()),
    updateConfig: (config: BotConfig) => fetch(`${API_BASE}/bots/config`, {
      method: 'POST',
      body: JSON.stringify(config),
      headers: { 'Content-Type': 'application/json' },
    }),
  },
  billing: {
    getSubscription: (): Promise<Subscription> => fetch(`${API_BASE}/billing/subscription`).then(res => res.json()),
    upgradePlan: (plan: SubscriptionPlan) => fetch(`${API_BASE}/billing/upgrade`, {
      method: 'POST',
      body: JSON.stringify({ plan }),
      headers: { 'Content-Type': 'application/json' },
    }),
  },
  system: {
    archiveOldConversations: () => fetch(`${API_BASE}/system/archive`, { method: 'POST' }),
  },
};
