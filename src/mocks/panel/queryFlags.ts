import { MOCK_TENANT_SLUG } from '../fixtures/jugueteria/constants';
import { env } from '@/shared/config/env';
import type { DevState } from '../devState';

/** Parámetro de la URL con los atajos de escenarios: `?mock=offline,paymentrejected`. */
export const MOCK_QUERY_PARAM = 'mock';

interface QueryFlag {
  flag: string;
  isActive: (state: DevState) => boolean;
  apply: (state: DevState) => Partial<DevState>;
}

const scenarioFlag = (flag: string, key: keyof DevState['scenarios']): QueryFlag => ({
  flag,
  isActive: (state) => state.scenarios[key],
  apply: (state) => ({ scenarios: { ...state.scenarios, [key]: true } }),
});

/**
 * Atajos de URL. La tienda no tiene panel de desarrollo (es una superficie pública): sus escenarios llegan
 * por la URL, que el panel arma con «Abrir la tienda con estos escenarios».
 */
export const QUERY_FLAGS: readonly QueryFlag[] = [
  { flag: 'offline', isActive: (state) => state.offline, apply: () => ({ offline: true }) },
  { flag: 'forbidden', isActive: (state) => state.forbidden, apply: () => ({ forbidden: true }) },
  { flag: 'storevisible', isActive: (state) => state.storeVisibleOverride, apply: () => ({ storeVisibleOverride: true }) },
  { flag: 'error500', isActive: (state) => state.simulateError500, apply: () => ({ simulateError500: true }) },
  { flag: 'error429', isActive: (state) => state.simulateError429, apply: () => ({ simulateError429: true }) },
  scenarioFlag('outofstock', 'outOfStockCheckout'),
  scenarioFlag('pricechanged', 'priceChangedCheckout'),
  scenarioFlag('nocoverage', 'noCoverageAddress'),
  scenarioFlag('paymentrejected', 'paymentRejected'),
  scenarioFlag('paymentpending', 'paymentPending'),
  scenarioFlag('timeout', 'timeoutCheckout'),
  scenarioFlag('payondelivery', 'payOnDelivery'),
  scenarioFlag('storetemplates', 'storeTemplates'),
];

/** Cambios de estado que piden los atajos de la URL (cada uno parte del estado ya acumulado). */
export const readQueryFlags = (search: string, current: DevState): Partial<DevState> => {
  const requested = new Set((new URLSearchParams(search).get(MOCK_QUERY_PARAM) ?? '').split(',').map((flag) => flag.trim()));
  let state = current;
  let patch: Partial<DevState> = {};
  for (const entry of QUERY_FLAGS) {
    if (!requested.has(entry.flag)) continue;
    const next = entry.apply(state);
    patch = { ...patch, ...next };
    state = { ...state, ...next };
  }
  return patch;
};

/** URL de la tienda mock con los escenarios activos como atajos. */
export const buildStoreUrl = (state: DevState): string => {
  const port = window.location.port ? `:${window.location.port}` : '';
  const base = `${window.location.protocol}//${MOCK_TENANT_SLUG}.${env.VITE_LOCAL_DOMAIN}${port}/`;
  const flags = QUERY_FLAGS.filter((entry) => entry.isActive(state)).map((entry) => entry.flag);
  return flags.length > 0 ? `${base}?${MOCK_QUERY_PARAM}=${flags.join(',')}` : base;
};
