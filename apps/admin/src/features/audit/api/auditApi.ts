import { ApiError, cpClient } from '@/shared/api';
import { INVALID_RESPONSE, PAGE_LIMIT } from '../lib/audit.constants';
import { toApiRange, type AuditParams } from '../lib/auditParams';
import { auditPageSchema, type AuditPage } from './auditSchema';

const invalid = (response: Response): ApiError =>
  new ApiError(INVALID_RESPONSE.status, INVALID_RESPONSE.code, '', response.headers.get(INVALID_RESPONSE.requestIdHeader) ?? '');

/** Una página del Audit Log (del más reciente al más antiguo). `cursor` pide la siguiente; `signal` cancela la anterior. */
export const fetchAudit = async (params: AuditParams, cursor: string | null, signal: AbortSignal): Promise<AuditPage> => {
  const { data, response } = await cpClient.GET('/cp/audit', {
    params: {
      query: {
        ...(params.action === '' ? {} : { action: params.action }),
        ...(params.resourceType === '' ? {} : { resourceType: params.resourceType }),
        ...(params.tenantId === '' ? {} : { tenantId: params.tenantId }),
        ...(params.actorId === '' ? {} : { actorId: params.actorId }),
        ...toApiRange(params),
        ...(cursor === null ? {} : { cursor }),
        limit: PAGE_LIMIT,
      },
    },
    signal,
  });
  const parsed = auditPageSchema.safeParse(data);
  if (!parsed.success) throw invalid(response);
  return parsed.data;
};
