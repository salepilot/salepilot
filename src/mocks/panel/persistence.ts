import { z } from 'zod';
import { MOCK_ROLES, getDevStateSnapshot, subscribeDevState, updateDevState, type DevState } from '../devState';

/**
 * Excepción autorizada al almacenamiento del navegador (docs/decisiones.md): solo `pnpm dev`, solo la
 * configuración de escenarios del mock. Nunca datos de personas, tokens ni la base simulada.
 */
const STORAGE_KEY = 'salepilot.mock.scenarios.v1';

const overrideSchema = z.object({
  method: z.enum(['GET', 'POST', 'PUT', 'PATCH', 'DELETE', '*']),
  path: z.string().min(1).max(200),
  kind: z.enum(['offline', 'forbidden', 'unauthorized', 'server_error', 'rate_limited', 'empty', 'slow']),
  status: z.number().int().min(400).max(599).optional(),
  delayMs: z.number().int().min(0).max(30000).optional(),
});

export const persistedScenariosSchema = z.object({
  subscriptionStatus: z.enum(['trialing', 'trial_expired', 'free', 'past_due', 'canceled', 'active']),
  usagePercentage: z.number().min(0).max(100),
  canceledDaysLeft: z.number().int().min(0).max(30).default(5),
  scenarios: z.object({
    outOfStockCheckout: z.boolean(),
    priceChangedCheckout: z.boolean(),
    noCoverageAddress: z.boolean(),
    paymentRejected: z.boolean(),
    paymentPending: z.boolean(),
    timeoutCheckout: z.boolean(),
    payOnDelivery: z.boolean(),
  }),
  simulateError500: z.boolean(),
  simulateError429: z.boolean(),
  offline: z.boolean(),
  multiBusiness: z.boolean(),
  roleOverride: z.enum(MOCK_ROLES).nullable().default(null),
  storeVisibleOverride: z.boolean().default(false),
  forbidden: z.boolean(),
  overrides: z.array(overrideSchema).max(30),
  latencyMs: z.number().int().min(0).max(30000),
  triggerCollapsed: z.boolean().default(false),
});

type PersistedScenarios = z.infer<typeof persistedScenariosSchema>;

const pickPersisted = (state: DevState): PersistedScenarios => ({
  subscriptionStatus: state.subscriptionStatus,
  usagePercentage: state.usagePercentage,
  canceledDaysLeft: state.canceledDaysLeft,
  scenarios: state.scenarios,
  simulateError500: state.simulateError500,
  simulateError429: state.simulateError429,
  offline: state.offline,
  multiBusiness: state.multiBusiness,
  roleOverride: state.roleOverride,
  storeVisibleOverride: state.storeVisibleOverride,
  forbidden: state.forbidden,
  overrides: state.overrides,
  latencyMs: state.latencyMs,
  triggerCollapsed: state.triggerCollapsed,
});

const readStored = (): PersistedScenarios | null => {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (raw === null) return null;
    const parsed = persistedScenariosSchema.safeParse(JSON.parse(raw));
    if (parsed.success) return parsed.data;
    sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // Almacenamiento bloqueado o JSON dañado: se arranca con los valores por defecto.
  }
  return null;
};

export const clearStoredScenarios = (): void => {
  try {
    sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // Sin almacenamiento disponible no hay nada que limpiar.
  }
};

/** Atajos de URL para compartir un caso: `?mock=offline,forbidden,error500,error429,storevisible`. */
const applyQueryFlags = (search: string): Partial<DevState> => {
  const flags = new Set((new URLSearchParams(search).get('mock') ?? '').split(',').map((flag) => flag.trim()));
  return {
    ...(flags.has('offline') ? { offline: true } : {}),
    ...(flags.has('forbidden') ? { forbidden: true } : {}),
    ...(flags.has('storevisible') ? { storeVisibleOverride: true } : {}),
    ...(flags.has('error500') ? { simulateError500: true } : {}),
    ...(flags.has('error429') ? { simulateError429: true } : {}),
  };
};

/** Restaura la configuración guardada en esta pestaña y empieza a guardar cada cambio. Devuelve el cierre. */
const persist = (): void => {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(pickPersisted(getDevStateSnapshot())));
  } catch {
    // Cuota llena o almacenamiento bloqueado: el panel sigue funcionando sin persistir.
  }
};

export const startScenarioPersistence = (search: string): (() => void) => {
  const stored = readStored();
  if (stored) updateDevState(stored);
  const fromUrl = applyQueryFlags(search);
  if (Object.keys(fromUrl).length > 0) {
    updateDevState(fromUrl);
    // Los atajos de la URL también se recuerdan en esta pestaña: la siguiente navegación completa no los pierde.
    persist();
  }

  return subscribeDevState(persist);
};
