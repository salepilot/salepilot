import { useCpQuery, type CpQueryState } from '@/shared/api';
import { fetchPlans } from '../api/plansApi';
import type { PlanCatalog } from '../api/planSchema';
import { PLANS_QUERY_KEY } from '../lib/plans.constants';

/** Catálogo de planes sobre `useCpQuery`: UNA petición por carga o reintento, sin polling. */
export const usePlans = (enabled: boolean): CpQueryState<PlanCatalog> =>
  useCpQuery(PLANS_QUERY_KEY, (signal) => fetchPlans(signal), enabled);
