import { ApiError, CLIENT_HEADERS, cpClient } from '@/shared/api';
import type { PlanChange } from '../lib/planForm';
import { INVALID_RESPONSE, type PlanId } from '../lib/plans.constants';
import { planCatalogSchema, type PlanCatalog } from './planSchema';

const invalid = (response: Response): ApiError =>
  new ApiError(INVALID_RESPONSE.status, INVALID_RESPONSE.code, '', response.headers.get(INVALID_RESPONSE.requestIdHeader) ?? '');

export const fetchPlans = async (signal: AbortSignal): Promise<PlanCatalog> => {
  const { data, response } = await cpClient.GET('/cp/plans', { signal });
  const parsed = planCatalogSchema.safeParse(data);
  if (!parsed.success) throw invalid(response);
  return parsed.data;
};

/**
 * Guarda un plan. `version` viaja en `If-Match` (el servidor responde 409 si ya cambió). La clave de idempotencia la
 * fija quien llama: una por intento y la misma en los reintentos, así repetir la petición no repite el efecto.
 */
export const savePlan = async (
  planId: PlanId,
  change: PlanChange,
  reason: string,
  version: number,
  idempotencyKey: string,
): Promise<PlanCatalog> => {
  const { data, response } = await cpClient.PUT('/cp/plans/{planId}', {
    params: { path: { planId }, header: { ...CLIENT_HEADERS, 'If-Match': `"${version}"`, 'Idempotency-Key': idempotencyKey } },
    body: { ...change, reason },
  });
  const parsed = planCatalogSchema.safeParse(data);
  if (!parsed.success) throw invalid(response);
  return parsed.data;
};
