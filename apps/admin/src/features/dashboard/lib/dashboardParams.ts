import { z } from 'zod';
import {
  DASHBOARD_VIEWS,
  DEFAULT_PRESET_DAYS,
  PARAM,
  PRESET_DAYS,
  TENANT_STATUSES,
  type DashboardView,
  type TenantStatus,
} from './dashboard.constants';
import { presetRange, rangeLength, rangeProblem } from './dateRange';

export interface DashboardParams {
  from: string;
  to: string;
  status: TenantStatus | null;
  tenantId: string | null;
  view: DashboardView;
}

const statusSchema = z.enum(TENANT_STATUSES);
const viewSchema = z.enum(DASHBOARD_VIEWS);
const tenantSchema = z.string().trim().min(1).max(64);

/**
 * Lee y valida los parámetros de la URL. Todo valor inválido (fecha mal escrita, rango al revés, futuro o demasiado
 * largo, estado desconocido) vuelve a su valor por defecto: la pantalla no se rompe por un enlace manipulado.
 */
export const parseDashboardParams = (search: URLSearchParams, today: string): DashboardParams => {
  const fallback = presetRange(DEFAULT_PRESET_DAYS, today);
  const from = search.get(PARAM.from);
  const to = search.get(PARAM.to);
  const validRange = from !== null && to !== null && rangeProblem(from, to, today) === null;
  const status = statusSchema.safeParse(search.get(PARAM.status));
  const view = viewSchema.safeParse(search.get(PARAM.view));
  const tenant = tenantSchema.safeParse(search.get(PARAM.tenantId));
  return {
    from: validRange ? from : fallback.from,
    to: validRange ? to : fallback.to,
    status: status.success ? status.data : null,
    tenantId: tenant.success ? tenant.data : null,
    view: view.success ? view.data : 'chart',
  };
};

const KNOWN_PARAMS: readonly string[] = Object.values(PARAM);

/** `true` si la URL lleva algún parámetro propio del dashboard (otros, como `mock`, no cuentan). */
export const hasDashboardParams = (search: URLSearchParams): boolean => KNOWN_PARAMS.some((key) => search.has(key));

/**
 * Parámetros → URL. Se omiten los valores por defecto para que el enlace compartido sea corto y se conservan los
 * parámetros ajenos al dashboard (p. ej. `mock` en desarrollo).
 */
export const toSearchParams = (params: DashboardParams, today: string, base: URLSearchParams = new URLSearchParams()): URLSearchParams => {
  const search = new URLSearchParams(base);
  for (const key of KNOWN_PARAMS) search.delete(key);
  const fallback = presetRange(DEFAULT_PRESET_DAYS, today);
  if (params.from !== fallback.from || params.to !== fallback.to) {
    search.set(PARAM.from, params.from);
    search.set(PARAM.to, params.to);
  }
  if (params.status !== null) search.set(PARAM.status, params.status);
  if (params.tenantId !== null) search.set(PARAM.tenantId, params.tenantId);
  if (params.view !== 'chart') search.set(PARAM.view, params.view);
  return search;
};

export type PresetId = 'd7' | 'd30' | 'd90' | 'custom';

/** Preset que describe el rango (termina hoy y dura 7, 30 o 90 días); si no, personalizado. */
export const presetOf = (from: string, to: string, today: string): PresetId => {
  if (to !== today) return 'custom';
  const length = rangeLength(from, to);
  const match = PRESET_DAYS.find((days) => days === length);
  return match === 7 ? 'd7' : match === 30 ? 'd30' : match === 90 ? 'd90' : 'custom';
};
