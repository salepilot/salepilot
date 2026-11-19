import { t, type TranslationKey } from '@/shared/i18n';

const KNOWN_PLANS = ['free', 'pro', 'business'] as const;
type KnownPlan = (typeof KNOWN_PLANS)[number];

const isKnownPlan = (plan: string): plan is KnownPlan => KNOWN_PLANS.some((known) => known === plan);

/** Nombre del plan. Un plan que la interfaz no conoce se muestra tal cual en vez de inventar un nombre. */
export const planLabel = (plan: string): string => {
  if (!isKnownPlan(plan)) return plan;
  const key: TranslationKey = `tenants.plans.${plan}`;
  return t(key);
};
