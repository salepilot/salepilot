import { delay, http, HttpResponse } from 'msw';
import type { components } from '@salepilot/contract';
import { findMockAccountById } from './accounts';
import { hasScenario } from './scenarios';
import { validationFail } from './mockKit';

type Overview = components['schemas']['CpMetricsOverview'];

const ACCESS_PREFIX = 'mock.';
const SLOW_MS = 2_500;
const MAX_RANGE_DAYS = 366;
const DAY_MS = 86_400_000;
const STATUSES = ['active', 'trial', 'suspended'] as const;

const requestId = (): string => `req_mock_${Math.random().toString(36).slice(2, 9)}`;
const fail = (status: number, code: string, message: string, extra: Record<string, unknown> = {}) =>
  HttpResponse.json({ code, message, requestId: requestId(), ...extra }, { status });

/** Hash estable de un texto (FNV-1a): la misma entrada produce siempre la misma salida. */
const hash = (text: string): number => {
  let value = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    value ^= text.charCodeAt(index);
    value = Math.imul(value, 16777619);
  }
  return value >>> 0;
};

const isCalendarDate = (value: string | null): value is string => {
  if (value === null || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = new Date(`${value}T00:00:00Z`).getTime();
  return !Number.isNaN(time) && new Date(time).toISOString().slice(0, 10) === value;
};

const bogotaToday = (): string => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());

const eachDay = (from: string, to: string): string[] => {
  const total = Math.round((new Date(`${to}T00:00:00Z`).getTime() - new Date(`${from}T00:00:00Z`).getTime()) / DAY_MS);
  return Array.from({ length: total + 1 }, (_, index) => new Date(new Date(`${from}T00:00:00Z`).getTime() + index * DAY_MS).toISOString().slice(0, 10));
};

/** Escala de la base según el filtro: un negocio concreto o un estado reducen las cifras de forma estable. */
const scaleOf = (tenantId: string | null, status: string | null): number => {
  if (tenantId !== null) return 0.04 + (hash(tenantId) % 8) / 200;
  if (status === 'active') return 0.7;
  if (status === 'trial') return 0.2;
  if (status === 'suspended') return 0.08;
  return 1;
};

/** Serie determinista por día y filtro: dos rangos que se solapan coinciden en los días comunes. */
export const buildOverview = (from: string, to: string, tenantId: string | null, status: string | null, empty: boolean): Overview => {
  const key = `${tenantId ?? '-'}|${status ?? '-'}`;
  const scale = scaleOf(tenantId, status);
  const series = eachDay(from, to).map((date) => {
    if (empty) return { date, activeUsers: 0, signups: 0, messages: 0 };
    const noise = hash(`${date}|${key}`) % 1000;
    const weekday = new Date(`${date}T12:00:00Z`).getUTCDay();
    const weekend = weekday === 0 || weekday === 6 ? 0.6 : 1;
    const activeUsers = Math.round((900 + (noise % 400)) * scale * weekend);
    return {
      date,
      activeUsers,
      signups: Math.round((12 + (noise % 17)) * scale * weekend),
      messages: Math.round((18_000 + noise * 25) * scale * weekend),
    };
  });
  const dailyActiveUsers = series[series.length - 1]?.activeUsers ?? 0;
  const average = series.length === 0 ? 0 : series.reduce((sum, point) => sum + point.activeUsers, 0) / series.length;
  const messages = series.reduce((sum, point) => sum + point.messages, 0);
  const tenantsBase = tenantId !== null ? 1 : Math.round(240 * scale);
  return {
    range: { from, to },
    kpis: {
      dailyActiveUsers,
      monthlyActiveUsers: empty ? 0 : Math.max(dailyActiveUsers, Math.round(average * 3.4)),
      newSignups: series.reduce((sum, point) => sum + point.signups, 0),
      retentionRate: empty ? 0 : Math.round((0.55 + (hash(`${from}|${to}|${key}`) % 300) / 1000) * 1000) / 1000,
      activeTenants: empty ? 0 : status === 'suspended' ? 0 : tenantsBase,
      suspendedTenants: empty ? 0 : status === 'suspended' || status === null ? Math.round(tenantsBase * 0.07) : 0,
      usage: { messages, orders: Math.round(messages / 38) },
    },
    series,
    health: 'ok',
  };
};

/** Mock de `GET /cp/metrics/overview` (solo desarrollo): valida como el servidor y responde con datos coherentes. */
export const metricsHandlers = [
  http.get('*/api/v1/cp/metrics/overview', async ({ request }) => {
    if (hasScenario('offline')) return HttpResponse.error();
    if (hasScenario('server-error')) return fail(500, 'internal_server_error', 'Ocurrió un error inesperado. Inténtalo de nuevo.');
    const header = request.headers.get('authorization') ?? '';
    const accountId = header.startsWith(`Bearer ${ACCESS_PREFIX}`) ? header.slice(`Bearer ${ACCESS_PREFIX}`.length).split('.')[0] : undefined;
    const account = accountId ? findMockAccountById(accountId) : undefined;
    if (!account) return fail(401, 'unauthenticated', 'Sesión inválida.');
    if (hasScenario('slow')) await delay(SLOW_MS);

    const query = new URL(request.url).searchParams;
    const tenantId = query.get('tenantId');
    const status = query.get('status');
    if (hasScenario('forbidden') || !account.permissions.includes('metrics:read_aggregate') || (tenantId !== null && !account.permissions.includes('tenant:read'))) {
      return fail(403, 'forbidden', 'No tienes permiso para esta acción.');
    }

    const from = query.get('from');
    const to = query.get('to');
    const problems: { field: string; error: string }[] = [];
    if (!isCalendarDate(from)) problems.push({ field: 'from', error: 'Usa una fecha válida con el formato AAAA-MM-DD.' });
    if (!isCalendarDate(to)) problems.push({ field: 'to', error: 'Usa una fecha válida con el formato AAAA-MM-DD.' });
    if (status !== null && !STATUSES.some((value) => value === status)) problems.push({ field: 'status', error: 'Estado desconocido.' });
    if (isCalendarDate(from) && isCalendarDate(to)) {
      if (from > to) problems.push({ field: 'from', error: 'La fecha inicial no puede ser posterior a la final.' });
      else if (to > bogotaToday()) problems.push({ field: 'to', error: 'La fecha final no puede estar en el futuro.' });
      else if (eachDay(from, to).length > MAX_RANGE_DAYS) problems.push({ field: 'from', error: `El rango no puede superar ${MAX_RANGE_DAYS} días.` });
    }
    if (problems.length > 0 || !isCalendarDate(from) || !isCalendarDate(to)) {
      return validationFail(problems);
    }
    return HttpResponse.json(buildOverview(from, to, tenantId, status, hasScenario('empty')));
  }),
];
