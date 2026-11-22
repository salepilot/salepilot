import { ApiError, CLIENT_HEADERS, cpClient } from '@/shared/api';
import { INVALID_RESPONSE, NOT_FOUND_STATUS } from '../lib/design.constants';
import { draftSchema, versionListSchema, versionSchema, type DesignDraft, type DesignTokens, type DesignVersion, type DesignVersionList } from './designSchema';

const invalid = (response: Response): ApiError =>
  new ApiError(INVALID_RESPONSE.status, INVALID_RESPONSE.code, '', response.headers.get(INVALID_RESPONSE.requestIdHeader) ?? '');

export const fetchVersions = async (signal: AbortSignal): Promise<DesignVersionList> => {
  const { data, response } = await cpClient.GET('/cp/design/versions', { signal });
  const parsed = versionListSchema.safeParse(data);
  if (!parsed.success) throw invalid(response);
  return parsed.data;
};

/** Borrador de la cuenta. 404 no es un error: todavía no hay borrador (`null`); cualquier otro fallo sigue siendo un error. */
export const fetchDraft = async (signal: AbortSignal): Promise<DesignDraft | null> => {
  try {
    const { data, response } = await cpClient.GET('/cp/design/draft', { signal });
    const parsed = draftSchema.safeParse(data);
    if (!parsed.success) throw invalid(response);
    return parsed.data;
  } catch (failure) {
    if (failure instanceof ApiError && failure.status === NOT_FOUND_STATUS) return null;
    throw failure;
  }
};

/** Guarda el borrador. `version` viaja en `If-Match` (0 = aún sin borrador; 409 si ya cambió). */
export const saveDraft = async (tokens: DesignTokens, version: number): Promise<DesignDraft> => {
  const { data, response } = await cpClient.PUT('/cp/design/draft', {
    params: { header: { ...CLIENT_HEADERS, 'If-Match': `"${version}"` } },
    body: tokens,
  });
  const parsed = draftSchema.safeParse(data);
  if (!parsed.success) throw invalid(response);
  return parsed.data;
};

/** Publica el borrador con su versión en `If-Match`. La clave de idempotencia la fija quien llama: una por intento. */
export const publishDraft = async (note: string, version: number, idempotencyKey: string): Promise<DesignVersion> => {
  const { data, response } = await cpClient.POST('/cp/design/publish', {
    params: { header: { ...CLIENT_HEADERS, 'If-Match': `"${version}"`, 'Idempotency-Key': idempotencyKey } },
    body: { note },
  });
  const parsed = versionSchema.safeParse(data);
  if (!parsed.success) throw invalid(response);
  return parsed.data;
};

export const rollbackTo = async (versionId: string, reason: string, idempotencyKey: string): Promise<DesignVersion> => {
  const { data, response } = await cpClient.POST('/cp/design/rollback', {
    params: { header: { ...CLIENT_HEADERS, 'Idempotency-Key': idempotencyKey } },
    body: { versionId, reason },
  });
  const parsed = versionSchema.safeParse(data);
  if (!parsed.success) throw invalid(response);
  return parsed.data;
};
