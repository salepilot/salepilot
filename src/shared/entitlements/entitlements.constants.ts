/** Nombres de plan que se muestran como "plan requerido" (los precios y límites vienen del servidor). */
export const REQUIRED_PLAN = { pro: 'Pro', business: 'Business' } as const;

/** Ruta de planes dentro del panel (identificador, no texto visible). */
export const PLANS_PATH = '/subscription';

/** Ancla de la sección de planes en `/subscription`: ahí, «Ampliar plan» baja a la sección en vez de recargar la ruta. */
export const PLANS_SECTION_ID = 'planes-disponibles';

export const BILLING_QUERY_KEY = ['billing'] as const;
export const SUBSCRIPTION_QUERY_KEY = ['billing', 'subscription'] as const;
export const ENTITLEMENTS_QUERY_KEY = ['billing', 'entitlements'] as const;
export const PLANS_QUERY_KEY = ['billing', 'plans'] as const;

export const BILLING_STALE_MS = 30_000;

/** Planes que el servidor ofrece (el prefijo `plan_` es parte del identificador del contrato). */
export const PLAN_ID_PREFIX = 'plan_';
export type PaidPlanKey = 'pro' | 'business';
export const PLAN_CATALOG_QUERY_KEY = ['billing', 'plans', 'catalog'] as const;

/** Eventos de analítica del flujo de planes. */
export const PLAN_EVENTS = { upgradeClicked: 'upgrade_cta_clicked', checkoutStarted: 'checkout_started' } as const;
export const DEFAULT_PAYMENT_REASON = 'payment_required';

/** Funciones del plan que el front consulta por clave. */
export const FEATURE_KEYS = { customRbac: 'custom_rbac', odooSync: 'odoo_sync' } as const;
