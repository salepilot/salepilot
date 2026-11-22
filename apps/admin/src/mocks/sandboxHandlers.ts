import { http, HttpResponse } from 'msw';
import type { components } from '@salepilot/contract';
import { fail, guard, isRecord, validationFailed } from './mockKit';

type Scenarios = components['schemas']['CpSandboxScenarios'];

const LATENCY_MAX = 10_000;
const KEY_PATTERN = /^[a-z][a-z0-9_.-]{1,63}$/;
const FLAG_OVERRIDES_MAX = 50;

const byAccount = new Map<string, Scenarios>();
const DEFAULT: Scenarios = { emptyState: false, forceError: false, latencyMs: 0, quotaExceeded: false, flagOverrides: {} };

export const resetSandboxMock = (): void => byAccount.clear();

const problemsOf = (body: Record<string, unknown>): { field: string; error: string }[] => {
  const problems: { field: string; error: string }[] = [];
  for (const field of ['emptyState', 'forceError', 'quotaExceeded']) {
    if (typeof body[field] !== 'boolean') problems.push({ field, error: 'Debe ser verdadero o falso.' });
  }
  const latency = body['latencyMs'];
  if (typeof latency !== 'number' || !Number.isInteger(latency) || latency < 0 || latency > LATENCY_MAX) {
    problems.push({ field: 'latencyMs', error: `Debe ser un entero entre 0 y ${LATENCY_MAX}.` });
  }
  const flags = body['flagOverrides'];
  if (!isRecord(flags)) {
    problems.push({ field: 'flagOverrides', error: 'Este campo es obligatorio.' });
  } else {
    const entries = Object.entries(flags);
    if (entries.length > FLAG_OVERRIDES_MAX) problems.push({ field: 'flagOverrides', error: `Máximo ${FLAG_OVERRIDES_MAX} banderas.` });
    for (const [key, value] of entries) {
      if (!KEY_PATTERN.test(key) || typeof value !== 'boolean') problems.push({ field: `flagOverrides.${key}`, error: 'Bandera inválida.' });
    }
  }
  return problems;
};

/** Mocks de `/cp/sandbox/*` (solo desarrollo y pruebas): salud simulada y escenarios guardados por cuenta. */
export const sandboxHandlers = [
  http.get('*/api/v1/cp/sandbox/health', async ({ request }) => {
    const guarded = await guard(request, 'sandbox:use');
    if (guarded instanceof Response) return guarded;
    return HttpResponse.json({
      status: 'ok',
      environment: 'sandbox',
      checks: [
        { name: 'api', status: 'ok', latencyMs: 0 },
        { name: 'database', status: 'ok', latencyMs: 12 },
      ],
    });
  }),

  http.get('*/api/v1/cp/sandbox/scenarios', async ({ request }) => {
    const guarded = await guard(request, 'sandbox:use');
    if (guarded instanceof Response) return guarded;
    return HttpResponse.json(byAccount.get(guarded.id) ?? DEFAULT);
  }),

  http.put('*/api/v1/cp/sandbox/scenarios', async ({ request }) => {
    const guarded = await guard(request, 'sandbox:use');
    if (guarded instanceof Response) return guarded;
    const raw: unknown = await request.json().catch(() => null);
    if (!isRecord(raw)) return fail(422, 'validation_failed', 'Verifica los campos ingresados.');
    const problems = problemsOf(raw);
    if (problems.length > 0) return validationFailed(problems);
    const saved: Scenarios = {
      emptyState: raw['emptyState'] === true,
      forceError: raw['forceError'] === true,
      latencyMs: Number(raw['latencyMs']),
      quotaExceeded: raw['quotaExceeded'] === true,
      flagOverrides: Object.fromEntries(Object.entries(isRecord(raw['flagOverrides']) ? raw['flagOverrides'] : {}).map(([key, value]) => [key, value === true])),
    };
    byAccount.set(guarded.id, saved);
    return HttpResponse.json(saved);
  }),
];
