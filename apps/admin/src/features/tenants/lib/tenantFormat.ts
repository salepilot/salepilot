import { formatDateTime, t, type TranslationKey } from '@/shared/i18n';

const KNOWN_PLANS = ['free', 'pro', 'business'] as const;
type KnownPlan = (typeof KNOWN_PLANS)[number];

const isKnownPlan = (plan: string): plan is KnownPlan => KNOWN_PLANS.some((known) => known === plan);

/** Fecha de alta en America/Bogota (la misma en el listado, las tarjetas y la ficha). Sin hora. */
export const formatTenantCreatedAt = (createdAt: string): string => formatDateTime(createdAt, { timeStyle: undefined });

/** Nombre del plan. Un plan que la interfaz no conoce se muestra tal cual en vez de inventar un nombre. */
export const planLabel = (plan: string): string => {
  if (!isKnownPlan(plan)) return plan;
  const key: TranslationKey = `tenants.plans.${plan}`;
  return t(key);
};
