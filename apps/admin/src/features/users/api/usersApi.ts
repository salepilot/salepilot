import { ApiError, CLIENT_HEADERS, cpClient } from '@/shared/api';
import { INVALID_RESPONSE, PAGE_SIZE, type TenantRole } from '../lib/users.constants';
import type { UsersParams } from '../lib/usersParams';
import { userPageSchema, userSchema, type CpUser, type UserPage } from './userSchema';

const invalid = (response: Response): ApiError =>
  new ApiError(INVALID_RESPONSE.status, INVALID_RESPONSE.code, '', response.headers.get(INVALID_RESPONSE.requestIdHeader) ?? '');

/** Una página del listado, con búsqueda y filtros resueltos en el servidor. `signal` cancela la petición anterior. */
export const fetchUsers = async (params: UsersParams, signal: AbortSignal): Promise<UserPage> => {
  const { data, response } = await cpClient.GET('/cp/users', {
    params: {
      query: {
        ...(params.q === '' ? {} : { q: params.q }),
        ...(params.status === null ? {} : { status: params.status }),
        ...(params.tenantId === '' ? {} : { tenantId: params.tenantId }),
        page: params.page,
        pageSize: PAGE_SIZE,
      },
    },
    signal,
  });
  const parsed = userPageSchema.safeParse(data);
  if (!parsed.success) throw invalid(response);
  return parsed.data;
};

export interface RoleChange {
  tenantId: string;
  role: TenantRole;
}

/** Cambia el rol de una persona en un negocio. La clave de idempotencia la fija quien llama (una por intento). */
export const changeUserRole = async (userId: string, change: RoleChange, reason: string, idempotencyKey: string): Promise<CpUser> => {
  const { data, response } = await cpClient.PUT('/cp/users/{userId}/role', {
    params: { path: { userId }, header: { ...CLIENT_HEADERS, 'Idempotency-Key': idempotencyKey } },
    body: { tenantId: change.tenantId, role: change.role, reason },
  });
  const parsed = userSchema.safeParse(data);
  if (!parsed.success) throw invalid(response);
  return parsed.data;
};

/** Restablece el acceso: el servidor cierra las sesiones y la persona define su contraseña; el administrador nunca la ve. */
export const resetUserAccess = async (userId: string, reason: string, idempotencyKey: string): Promise<void> => {
  await cpClient.POST('/cp/users/{userId}/reset-access', {
    params: { path: { userId }, header: { ...CLIENT_HEADERS, 'Idempotency-Key': idempotencyKey } },
    body: { reason },
  });
};
