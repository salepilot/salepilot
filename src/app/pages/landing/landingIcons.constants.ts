import type { IconName } from '@/shared/ui';

/** Iconos de las secciones de la página de inicio pública (nombres de lucide, no texto visible). */
export const LANDING_ICONS = {
  trendingUp: 'TrendingUp',
  zap: 'Zap',
  clock: 'Clock',
  verified: 'CircleCheck',
  chat: 'MessageSquare',
  catalog: 'Package',
  orders: 'ShoppingBag',
  mobile: 'Smartphone',
  sales: 'Banknote',
} as const satisfies Record<string, IconName>;
