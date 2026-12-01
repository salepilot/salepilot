import { z } from 'zod';
import { MAX_PAGE, SEARCH_MAX_LENGTH } from '@/shared/lib';
import { USER_STATUSES, type UserStatus } from '../api/userSchema';

export interface UsersParams {
  q: string;
  status: UserStatus | null;
  tenantId: string;
  page: number;
}

export const USERS_PARAM = { q: 'q', status: 'status', tenantId: 'tenant', page: 'page' } as const;
const KNOWN: readonly string[] = Object.values(USERS_PARAM);

const statusSchema = z.enum(USER_STATUSES);
const pageSchema = z.coerce.number().int().min(1).max(MAX_PAGE);
const tenantSchema = z.string().trim().min(1).max(64).regex(/^[A-Za-z0-9_-]+$/);

/** Todo valor inválido de la URL vuelve a su valor por defecto: la pantalla no se rompe por un enlace manipulado. */
export const parseUsersParams = (search: URLSearchParams): UsersParams => {
  const q = (search.get(USERS_PARAM.q) ?? '').trim();
  const status = statusSchema.safeParse(search.get(USERS_PARAM.status));
  const tenant = tenantSchema.safeParse(search.get(USERS_PARAM.tenantId));
  const page = pageSchema.safeParse(search.get(USERS_PARAM.page));
  return {
    q: q.length <= SEARCH_MAX_LENGTH ? q : '',
    status: status.success ? status.data : null,
    tenantId: tenant.success ? tenant.data : '',
    page: page.success ? page.data : 1,
  };
};

export const hasUsersParams = (search: URLSearchParams): boolean => KNOWN.some((key) => search.has(key));

export const toUsersSearch = (params: UsersParams, base: URLSearchParams = new URLSearchParams()): URLSearchParams => {
  const search = new URLSearchParams(base);
  for (const key of KNOWN) search.delete(key);
  if (params.q !== '') search.set(USERS_PARAM.q, params.q);
  if (params.status !== null) search.set(USERS_PARAM.status, params.status);
  if (params.tenantId !== '') search.set(USERS_PARAM.tenantId, params.tenantId);
  if (params.page > 1) search.set(USERS_PARAM.page, String(params.page));
  return search;
};

export const totalPagesOf = (total: number, pageSize: number): number => Math.max(1, Math.ceil(total / pageSize));
