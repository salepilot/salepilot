import { z } from 'zod';
import { readQueryFlags } from './queryFlags';
import {
  getDevEnvironmentPreview,
  setDevEnvironmentPreview,
  subscribeDevEnvironment,
} from '@/shared/config/devEnvironment';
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
  status: z.number().int().min(400).max(599).exactOptional(),
  delayMs: z.number().int().min(0).max(30000).exactOptional(),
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
    storeTemplates: z.boolean().default(false),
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
  setupGuideCompleted: z.boolean().default(false),
  sectorChosen: z.boolean().default(false),
  /** Ambiente simulado desde el panel: al recargar se conserva para seguir viendo la app como producción. */
  devEnvironment: z.enum(['development', 'production']).default('development'),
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
  setupGuideCompleted: state.setupGuideCompleted,
  sectorChosen: state.sectorChosen,
  devEnvironment: getDevEnvironmentPreview(),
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
  if (stored) {
    updateDevState(stored);
    setDevEnvironmentPreview(stored.devEnvironment);
  }
  const fromUrl = readQueryFlags(search, getDevStateSnapshot());
  if (Object.keys(fromUrl).length > 0) {
    updateDevState(fromUrl);
    // Los atajos de la URL también se recuerdan en esta pestaña: la siguiente navegación completa no los pierde.
    persist();
  }

  const unsubscribeState = subscribeDevState(persist);
  const unsubscribeEnvironment = subscribeDevEnvironment(persist);
  return () => {
    unsubscribeState();
    unsubscribeEnvironment();
  };
};
