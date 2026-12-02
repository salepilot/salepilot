import { z } from 'zod';
import { ApiError, cpClient } from '@/shared/api';
import { INVALID_RESPONSE, PAGE_SIZE } from '@/shared/lib';
import type { UsersParams } from '../lib/usersParams';
import {
  impersonationSchema,
  tenantOptionsSchema,
  userPageSchema,
  userSchema,
  type Impersonation,
  type TenantOption,
  type TenantRole,
  type User,
  type UserPage,
} from './userSchema';

const invalid = (response: Response): ApiError =>
  new ApiError(INVALID_RESPONSE.status, INVALID_RESPONSE.code, '', response.headers.get(INVALID_RESPONSE.requestIdHeader) ?? undefined);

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

export const fetchUser = async (userId: string, signal: AbortSignal): Promise<User> => {
  const { data, response } = await cpClient.GET('/cp/users/{userId}', { params: { path: { userId } }, signal });
  const parsed = userSchema.safeParse(data);
  if (!parsed.success) throw invalid(response);
  return parsed.data;
};

/** Cambia el rol en un negocio. La clave de idempotencia la fija quien llama: una por intento. */
export const changeUserRole = async (
  userId: string,
  input: { tenantId: string; role: TenantRole; reason: string },
  idempotencyKey: string,
): Promise<User> => {
  const { data, response } = await cpClient.PUT('/cp/users/{userId}/role', {
    params: { path: { userId }, header: { 'Idempotency-Key': idempotencyKey } },
    body: input,
  });
  const parsed = userSchema.safeParse(data);
  if (!parsed.success) throw invalid(response);
  return parsed.data;
};

export const resetUserAccess = async (userId: string, reason: string, idempotencyKey: string): Promise<void> => {
  await cpClient.POST('/cp/users/{userId}/reset-access', {
    params: { path: { userId }, header: { 'Idempotency-Key': idempotencyKey } },
    body: { reason },
  });
};

export const inviteUser = async (input: { tenantId: string; email: string; role: TenantRole }, idempotencyKey: string): Promise<void> => {
  await cpClient.POST('/cp/users/invitations', { params: { header: { 'Idempotency-Key': idempotencyKey } }, body: input });
};

/** Hasta 100 negocios (nombre e id) para el selector de la invitación; exige `tenant:read`. */
export const fetchTenantOptions = async (signal: AbortSignal): Promise<TenantOption[]> => {
  const { data, response } = await cpClient.GET('/cp/tenants', { params: { query: { sort: 'name', dir: 'asc', page: 1, pageSize: 100 } }, signal });
  const parsed = tenantOptionsSchema.safeParse(data);
  if (!parsed.success) throw invalid(response);
  return parsed.data.items;
};

/**
 * Inicia la suplantación. El token del panel que devuelve el servidor NO se conserva: en esta versión el traspaso al panel
 * no existe y un token guardado sin uso solo sería superficie de ataque. La suplantación vive en el servidor.
 */
export const startImpersonation = async (
  input: { userId: string; tenantId: string; reason: string; mode: 'read_only' | 'read_write' },
  idempotencyKey: string,
): Promise<Impersonation> => {
  const { data, response } = await cpClient.POST('/cp/impersonation', { params: { header: { 'Idempotency-Key': idempotencyKey } }, body: input });
  const parsed = impersonationSchema.safeParse(data);
  if (!parsed.success) throw invalid(response);
  return parsed.data;
};

/** La suplantación vigente de la cuenta, o `null` si no hay (404). */
export const fetchCurrentImpersonation = async (signal: AbortSignal): Promise<Impersonation | null> => {
  try {
    const { data, response } = await cpClient.GET('/cp/impersonation/current', { signal });
    const parsed = impersonationSchema.safeParse(data);
    if (!parsed.success) throw invalid(response);
    return parsed.data;
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
};

const handoffSchema = z.object({ code: z.string().min(16), expiresIn: z.number().int().positive() });

/** Código de un solo uso (60 s) para abrir el panel suplantado. Se usa de inmediato y no se guarda. */
export const requestHandoffCode = async (): Promise<string> => {
  const { data, response } = await cpClient.POST('/cp/impersonation/handoff');
  const parsed = handoffSchema.safeParse(data);
  if (!parsed.success) throw invalid(response);
  return parsed.data.code;
};

export const endImpersonation = async (): Promise<void> => {
  await cpClient.POST('/cp/impersonation/end');
};
