// @ts-nocheck
export * from './tenants';
export * from './team';
export * from './channels';
export * from './contacts';
export * from './conversations';
export * from './products';
export * from './orders';
export * from './billing';
export * from './botConfig';

// Compatibilidad con imports antiguos
import { mockProducts } from './products';
import { mockContacts } from './contacts';
import { mockBotConfigData } from './botConfig';
import type { Product, Lead, BotConfig, Subscription } from '@/shared/api';

export const mockProductsCompat: Product[] = mockProducts.slice(0, 4).map((p) => ({
  id: p.id,
  name: p.name,
  sku: p.sku,
  price: p.price,
  stock: p.stock,
}));

export const mockLeads: Lead[] = mockContacts.slice(0, 3).map((c) => ({
  id: c.id,
  name: c.name,
  lastMessage: '¿Tienen envíos contra entrega?',
  status: 'active',
}));

export const mockBotConfig: BotConfig = {
  welcomeMessage: mockBotConfigData.welcomeMessage,
  defaultFallbackMessage: mockBotConfigData.defaultFallbackMessage,
};

export const mockSubscription: Subscription = {
  plan: 'pro',
  status: 'active',
  nextBillingDate: '2026-11-22T00:00:00Z',
};
