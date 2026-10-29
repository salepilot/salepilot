/**
 * Claves del feature de planes. Llevan el segmento "view" porque la caché compartida de
 * `@/shared/entitlements` guarda otra forma de los mismos recursos bajo ['billing', <recurso>].
 */
export const billingKeys = {
  all: ['billing'] as const,
  plans: () => [...billingKeys.all, 'view', 'plans'] as const,
  subscription: () => [...billingKeys.all, 'view', 'subscription'] as const,
  entitlements: () => [...billingKeys.all, 'view', 'entitlements'] as const,
  invoices: () => [...billingKeys.all, 'view', 'invoices'] as const,
  usage: () => [...billingKeys.all, 'view', 'usage'] as const,
};
