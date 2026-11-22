import { ApiError, CLIENT_HEADERS, cpClient } from '@/shared/api';
import { INVALID_RESPONSE } from '../lib/sandbox.constants';
import { healthSchema, scenariosSchema, type SandboxHealth, type SandboxScenarios } from './sandboxSchema';

const invalid = (response: Response): ApiError =>
  new ApiError(INVALID_RESPONSE.status, INVALID_RESPONSE.code, '', response.headers.get(INVALID_RESPONSE.requestIdHeader) ?? '');

export const fetchHealth = async (signal: AbortSignal): Promise<SandboxHealth> => {
  const { data, response } = await cpClient.GET('/cp/sandbox/health', { signal });
  const parsed = healthSchema.safeParse(data);
  if (!parsed.success) throw invalid(response);
  return parsed.data;
};

export const fetchScenarios = async (signal: AbortSignal): Promise<SandboxScenarios> => {
  const { data, response } = await cpClient.GET('/cp/sandbox/scenarios', { signal });
  const parsed = scenariosSchema.safeParse(data);
  if (!parsed.success) throw invalid(response);
  return parsed.data;
};

/** Guarda los escenarios de la cuenta (idempotente por naturaleza: el último gana; no lleva motivo en el contrato). */
export const saveScenarios = async (scenarios: SandboxScenarios): Promise<SandboxScenarios> => {
  const { data, response } = await cpClient.PUT('/cp/sandbox/scenarios', { params: { header: { ...CLIENT_HEADERS } }, body: scenarios });
  const parsed = scenariosSchema.safeParse(data);
  if (!parsed.success) throw invalid(response);
  return parsed.data;
};
