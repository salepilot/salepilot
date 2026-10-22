import type { Product, Lead, BotConfig, Subscription } from '@/shared/api';

export const mockProducts: Product[] = [
  { id: 'prod-1', name: 'Zapatos de Cuero Formal', sku: 'ZAP-001', price: 189000, stock: 15 },
  { id: 'prod-2', name: 'Bolso de Mano Elegante', sku: 'BOL-002', price: 145000, stock: 8 },
  { id: 'prod-3', name: 'Cinturón Clásico Negro', sku: 'CIN-003', price: 59000, stock: 24 },
  { id: 'prod-4', name: 'Billetera Bifold Cuero', sku: 'BIL-004', price: 79000, stock: 30 },
];

export const mockLeads: Lead[] = [
  { id: 'lead-1', name: 'Mariana Gómez', lastMessage: '¿Tienen envíos a Medellín?', status: 'active' },
  { id: 'lead-2', name: 'Andrés López', lastMessage: 'Quiero hacer el pedido del bolso', status: 'active' },
  { id: 'lead-3', name: 'Valentina Restrepo', lastMessage: 'Gracias por la atención', status: 'closed' },
];

export const mockBotConfig: BotConfig = {
  welcomeMessage: '¡Hola! Bienvenido a SalePilot. ¿En qué te puedo asesorar hoy?',
};

export const mockSubscription: Subscription = {
  plan: 'pro',
  status: 'active',
  nextBillingDate: '2026-11-22T00:00:00Z',
};
