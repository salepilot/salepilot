import { z } from 'zod';
import { MAX_PAGE, PARAM, SEARCH_MAX_LENGTH, TENANT_ID_MAX_LENGTH, USER_STATUSES, type UserStatus } from './users.constants';

export interface UsersParams {
  q: string;
  status: UserStatus | null;
  tenantId: string;
  page: number;
}

const statusSchema = z.enum(USER_STATUSES);
const pageSchema = z.coerce.number().int().min(1).max(MAX_PAGE);

/** Lee y valida la URL; todo valor inválido vuelve a su valor por defecto (la pantalla no se rompe por un enlace manipulado). */
export const parseUsersParams = (search: URLSearchParams): UsersParams => {
  const q = (search.get(PARAM.q) ?? '').trim();
  const tenantId = (search.get(PARAM.tenantId) ?? '').trim();
  const status = statusSchema.safeParse(search.get(PARAM.status));
  const page = pageSchema.safeParse(search.get(PARAM.page));
  return {
    q: q.length <= SEARCH_MAX_LENGTH ? q : '',
    status: status.success ? status.data : null,
    tenantId: tenantId.length <= TENANT_ID_MAX_LENGTH ? tenantId : '',
    page: page.success ? page.data : 1,
  };
};

const KNOWN: readonly string[] = Object.values(PARAM);

export const hasUsersParams = (search: URLSearchParams): boolean => KNOWN.some((key) => search.has(key));

/** Parámetros → URL sin los valores por defecto, conservando los ajenos (p. ej. `mock`). */
export const toUsersSearch = (params: UsersParams, base: URLSearchParams = new URLSearchParams()): URLSearchParams => {
  const search = new URLSearchParams(base);
  for (const key of KNOWN) search.delete(key);
  if (params.q !== '') search.set(PARAM.q, params.q);
  if (params.status !== null) search.set(PARAM.status, params.status);
  if (params.tenantId !== '') search.set(PARAM.tenantId, params.tenantId);
  if (params.page > 1) search.set(PARAM.page, String(params.page));
  return search;
};

export const totalPagesOf = (total: number, pageSize: number): number => Math.max(1, Math.ceil(total / pageSize));
