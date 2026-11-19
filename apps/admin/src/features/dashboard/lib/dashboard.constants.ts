/**
 * PROPUESTA (ajustable): presets y límites del dashboard. Espejo de `CP_METRICS_POLICY` de la API (366 días);
 * el servidor valida siempre: esto solo evita una petición que se sabe inválida.
 */
export const MAX_RANGE_DAYS = 366;
export const DEFAULT_PRESET_DAYS = 30;
export const PRESET_DAYS = [7, 30, 90] as const;
export type PresetDays = (typeof PRESET_DAYS)[number];

export const TENANT_STATUSES = ['active', 'trial', 'suspended'] as const;
export type TenantStatus = (typeof TENANT_STATUSES)[number];

export const DASHBOARD_VIEWS = ['chart', 'table'] as const;
export type DashboardView = (typeof DASHBOARD_VIEWS)[number];

/** Parámetros de la URL. */
export const PARAM = { from: 'from', to: 'to', status: 'status', tenantId: 'tenantId', view: 'view' } as const;

/** Revalidar al volver a la pestaña solo si pasó al menos este tiempo desde la última carga (sin polling). */
export const REVALIDATE_AFTER_MS = 60_000;

/** Contrato de error cuando la respuesta no cumple el esquema (502 propio del cliente). */
export const INVALID_RESPONSE = { status: 502, code: 'invalid_response', requestIdHeader: 'x-request-id' } as const;

/** Opciones del selector de periodo (los presets de `PRESET_DAYS` más el personalizado, que solo se muestra). */
export const PRESET_OPTIONS = [
  { value: 'd7', labelKey: 'dashboard.filters.presets.d7', disabled: false },
  { value: 'd30', labelKey: 'dashboard.filters.presets.d30', disabled: false },
  { value: 'd90', labelKey: 'dashboard.filters.presets.d90', disabled: false },
  { value: 'custom', labelKey: 'dashboard.filters.presets.custom', disabled: true },
] as const;

/** Trazos del SVG de las gráficas. */
export const PATH = { move: 'M', line: 'L' } as const;
