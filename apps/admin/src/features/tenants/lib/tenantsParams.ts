import { z } from 'zod';
import {
  DEFAULT_SORT,
  MAX_PAGE,
  PARAM,
  SEARCH_MAX_LENGTH,
  TENANT_SORT_FIELDS,
  TENANT_STATUSES,
  type SortDirection,
  type TenantSortField,
  type TenantStatus,
} from './tenants.constants';

export interface TenantsParams {
  q: string;
  status: TenantStatus | null;
  sort: TenantSortField;
  dir: SortDirection;
  page: number;
}

const statusSchema = z.enum(TENANT_STATUSES);
const sortSchema = z.enum(TENANT_SORT_FIELDS);
const dirSchema = z.enum(['asc', 'desc']);
const pageSchema = z.coerce.number().int().min(1).max(MAX_PAGE);

/**
 * Lee y valida los parámetros de la URL. Todo valor inválido (estado o campo de orden desconocidos, página fuera de
 * rango, búsqueda demasiado larga) vuelve a su valor por defecto: la pantalla no se rompe por un enlace manipulado.
 */
export const parseTenantsParams = (search: URLSearchParams): TenantsParams => {
  const q = (search.get(PARAM.q) ?? '').trim();
  const status = statusSchema.safeParse(search.get(PARAM.status));
  const sort = sortSchema.safeParse(search.get(PARAM.sort));
  const dir = dirSchema.safeParse(search.get(PARAM.dir));
  const page = pageSchema.safeParse(search.get(PARAM.page));
  return {
    q: q.length <= SEARCH_MAX_LENGTH ? q : '',
    status: status.success ? status.data : null,
    sort: sort.success ? sort.data : DEFAULT_SORT.sort,
    dir: dir.success ? dir.data : DEFAULT_SORT.dir,
    page: page.success ? page.data : 1,
  };
};

const KNOWN_PARAMS: readonly string[] = Object.values(PARAM);

/** `true` si la URL lleva algún parámetro propio del listado (otros, como `mock`, no cuentan). */
export const hasTenantsParams = (search: URLSearchParams): boolean => KNOWN_PARAMS.some((key) => search.has(key));

/**
 * Parámetros → URL. Se omiten los valores por defecto para que el enlace compartido sea corto y se conservan los
 * parámetros ajenos al listado (p. ej. `mock` en desarrollo).
 */
export const toTenantsSearch = (params: TenantsParams, base: URLSearchParams = new URLSearchParams()): URLSearchParams => {
  const search = new URLSearchParams(base);
  for (const key of KNOWN_PARAMS) search.delete(key);
  if (params.q !== '') search.set(PARAM.q, params.q);
  if (params.status !== null) search.set(PARAM.status, params.status);
  if (params.sort !== DEFAULT_SORT.sort || params.dir !== DEFAULT_SORT.dir) {
    search.set(PARAM.sort, params.sort);
    search.set(PARAM.dir, params.dir);
  }
  if (params.page > 1) search.set(PARAM.page, String(params.page));
  return search;
};

/** Total de páginas de un resultado (al menos 1, también con 0 resultados). */
export const totalPagesOf = (total: number, pageSize: number): number => Math.max(1, Math.ceil(total / pageSize));
