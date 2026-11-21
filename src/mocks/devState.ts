import { setDevEnvironmentPreview } from '@/shared/config/devEnvironment';

export type SubscriptionStatus =
  | 'trialing'
  | 'trial_expired'
  | 'free'
  | 'past_due'
  | 'canceled'
  | 'active';

/** Roles del contrato que el panel de desarrollo permite probar. */
export const MOCK_ROLES = ['owner', 'admin', 'agent', 'viewer'] as const;
export type MockRole = (typeof MOCK_ROLES)[number];

/** Latencia base del mock en el navegador: deja ver los skeletons de carga. En pruebas queda en 0. */
export const BROWSER_LATENCY_MS = 300;

/** Escenario de UX aplicado a un endpoint concreto; `path` admite `:param` y `*` (relativo a /api/v1). */
export interface EndpointOverride {
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | '*';
  path: string;
  kind: 'offline' | 'forbidden' | 'unauthorized' | 'server_error' | 'rate_limited' | 'empty' | 'slow';
  status?: number;
  delayMs?: number;
}

export interface DevState {
  subscriptionStatus: SubscriptionStatus;
  trialDay: number;
  /** Días de servicio que quedan con la suscripción cancelada (fin del periodo pagado). */
  canceledDaysLeft: number;
  usagePercentage: number;
  serverTimeOffsetMs: number;
  /** Ignora el estado de la tienda al visitarla. En pruebas es true; el navegador (pnpm dev) lo apaga al arrancar. */
  storeVisibleOverride: boolean;
  storeSettings: {
    legalName: string;
    nit: string;
    phone: string;
    email: string;
    address: string;
    version: number;
  };
  scenarios: {
    outOfStockCheckout: boolean;
    priceChangedCheckout: boolean;
    noCoverageAddress: boolean;
    paymentRejected: boolean;
    paymentPending: boolean;
    timeoutCheckout: boolean;
    payOnDelivery: boolean;
    /** La tienda publica plantillas de categoría, búsqueda, carrito y 404 (con una sección extra de preguntas). */
    storeTemplates: boolean;
  };
  simulateError500: boolean;
  simulateError429: boolean;
  /** Todas las peticiones fallan como si no hubiera red. */
  offline: boolean;
  /** La persona pertenece a dos negocios: activa el selector de negocio (solo para probarlo). */
  multiBusiness: boolean;
  /** Rol que el servidor simulado entrega en el negocio activo; null = el rol real de la membresía. */
  roleOverride: MockRole | null;
  /** Todas las peticiones responden 403 (estado «sin permiso»). */
  forbidden: boolean;
  overrides: EndpointOverride[];
  latencyMs: number;
  /** El servidor simulado da todos los pasos de la guía de activación por completos (para ver cómo queda la app). */
  setupGuideCompleted: boolean;
  /** El negocio ya eligió un sector en la bienvenida (para ver las sugerencias del bot y de la tienda). */
  sectorChosen: boolean;
}

const defaultDevState: DevState = {
  subscriptionStatus: 'active',
  trialDay: 0,
  canceledDaysLeft: 5,
  usagePercentage: 15,
  serverTimeOffsetMs: 18000000, // 5 horas de diferencia respecto al navegador
  storeVisibleOverride: true,
  storeSettings: {
    legalName: 'La Juguetería S.A.S.',
    nit: '900123456-1',
    phone: '+5744444444',
    email: 'contacto@lajugueteria.co',
    address: 'Calle 50 # 40-10, Medellín',
    version: 1,
  },
  scenarios: {
    outOfStockCheckout: false,
    priceChangedCheckout: false,
    noCoverageAddress: false,
    paymentRejected: false,
    paymentPending: false,
    timeoutCheckout: false,
    payOnDelivery: false,
    storeTemplates: false,
  },
  simulateError500: false,
  simulateError429: false,
  offline: false,
  multiBusiness: false,
  roleOverride: null,
  forbidden: false,
  overrides: [],
  // 0 en pruebas; el navegador sube la latencia al arrancar para que se vean los skeletons.
  latencyMs: 0,
  setupGuideCompleted: false,
  sectorChosen: false,
};

let currentDevState: DevState = { ...defaultDevState };
const listeners = new Set<() => void>();

const notify = (): void => {
  listeners.forEach((listener) => listener());
};

export const getDevState = (): DevState => ({ ...currentDevState });

/** Referencia estable entre cambios (cada actualización crea un objeto nuevo); para `useSyncExternalStore`. */
export const getDevStateSnapshot = (): DevState => currentDevState;

export const subscribeDevState = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const updateDevState = (updates: Partial<DevState>): DevState => {
  currentDevState = { ...currentDevState, ...updates };
  notify();
  return currentDevState;
};

export const getServerTime = (): string => {
  return new Date(Date.now() + currentDevState.serverTimeOffsetMs).toISOString();
};

export const resetDevState = (): DevState => {
  currentDevState = { ...defaultDevState };
  setDevEnvironmentPreview('development');
  notify();
  return currentDevState;
};
