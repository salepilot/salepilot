import { delay, http, HttpResponse } from 'msw';
import type { components } from '@salepilot/contract';
import { findMockAccountById } from './accounts';
import { hasScenario } from './scenarios';

type CpAccount = components['schemas']['CpAccount'];
type Catalog = components['schemas']['CpPlanCatalog'];
type Plan = components['schemas']['CpPlan'];

const ACCESS_PREFIX = 'mock.';
const SLOW_MS = 2_500;
const RETRY_AFTER_SECONDS = '30';
const REASON_MIN = 10;
const REASON_MAX = 500;
const KEY_PATTERN = /^[A-Za-z0-9_-]{16,128}$/;
const PLAN_IDS = ['plan_free', 'plan_pro', 'plan_business'] as const;
const LIMIT_MAX = 10_000_000_000;

const requestId = (): string => `req_mock_${Math.random().toString(36).slice(2, 9)}`;
const fail = (status: number, code: string, message: string, extra: Record<string, unknown> = {}, headers?: Record<string, string>) =>
  HttpResponse.json({ code, message, requestId: requestId(), ...extra }, { status, ...(headers ? { headers } : {}) });

const allOn = {
  'channels.instagram': true,
  'bot.simulator': true,
  'bot.simulator.ai': true,
  'analytics.export': true,
  'store.assistant': true,
  'assistant.citations': true,
  'payments.in_chat': true,
  bookings: true,
  'bookings.recurrence': true,
  'bookings.waitlist': true,
  'bookings.deposits': true,
  'crm.pipeline': true,
  'connectors.custom_webhook': true,
};

/** Reglas de precio (espejo del servidor): lanzamiento = costo × multiplicador; regular = lanzamiento × multiplicador. */
const priced = (
  plan: Pick<Plan, 'id' | 'name' | 'costCopMonth' | 'limits' | 'features'>,
  commercial: Catalog['commercial'],
): Plan => {
  const launch = Math.round(plan.costCopMonth * commercial.launchMultiplier);
  const regular = Math.round(launch * commercial.regularMultiplier);
  const keep = 1 - commercial.annualDiscountPercent / 100;
  return {
    ...plan,
    launchPriceCopMonth: launch,
    regularPriceCopMonth: regular,
    priceCopYear: Math.round((commercial.launchMonths * launch + (12 - commercial.launchMonths) * regular) * keep),
    regularPriceCopYear: Math.round(12 * regular * keep),
  };
};

const initialCommercial = (): Catalog['commercial'] => ({
  launchMultiplier: 1.3,
  regularMultiplier: 1.5,
  launchMonths: 3,
  annualDiscountPercent: 20,
  trialDays: 3,
  trialDataRetentionDays: 90,
});

const initialCatalog = (): Catalog => {
  const commercial = initialCommercial();
  return {
    commercial,
    version: 0,
    updatedAt: null,
    updatedByRole: null,
    items: [
      priced(
        {
          id: 'plan_free',
          name: 'Plan Gratuito',
          costCopMonth: 0,
          limits: { messages_month: 500, channels: 2, seats: 5, connectors: 1, ai_tokens: 1_000_000, import_rows_per_job: 1_000, bookings_month: 50, 'booking.professionals': 2 },
          features: { ...allOn },
        },
        commercial,
      ),
      priced(
        {
          id: 'plan_pro',
          name: 'Plan Pro',
          costCopMonth: 70_000,
          limits: { messages_month: 5_000, channels: 5, seats: 10, connectors: 5, ai_tokens: 10_000_000, import_rows_per_job: 50_000, bookings_month: 500, 'booking.professionals': 5 },
          features: { ...allOn },
        },
        commercial,
      ),
      priced(
        {
          id: 'plan_business',
          name: 'Plan Business',
          costCopMonth: 200_000,
          limits: { messages_month: 25_000, channels: 20, seats: 20, connectors: 20, ai_tokens: 50_000_000, import_rows_per_job: 200_000, bookings_month: 3_000, 'booking.professionals': 25 },
          features: { ...allOn },
        },
        commercial,
      ),
    ],
  };
};

let catalog: Catalog = initialCatalog();
const remembered = new Map<string, { fingerprint: string; body: Catalog }>();

/** Vuelve a los valores por defecto (pruebas). */
export const resetPlansMock = (): void => {
  catalog = initialCatalog();
  remembered.clear();
};

const accountOf = (request: Request): CpAccount | undefined => {
  const header = request.headers.get('authorization') ?? '';
  const id = header.startsWith(`Bearer ${ACCESS_PREFIX}`) ? header.slice(`Bearer ${ACCESS_PREFIX}`.length).split('.')[0] : undefined;
  return id ? findMockAccountById(id) : undefined;
};

const guard = async (request: Request, permission: 'plans:read' | 'plans:write'): Promise<Response | CpAccount> => {
  if (hasScenario('offline')) return HttpResponse.error();
  if (hasScenario('server-error')) return fail(500, 'internal_error', 'Error simulado.');
  const account = accountOf(request);
  if (!account) return fail(401, 'unauthenticated', 'Sesión inválida.');
  if (hasScenario('rate-limit')) return fail(429, 'rate_limited', 'Demasiadas solicitudes.', {}, { 'Retry-After': RETRY_AFTER_SECONDS });
  if (hasScenario('slow')) await delay(SLOW_MS);
  if (hasScenario('forbidden') || !account.permissions.includes(permission)) return fail(403, 'forbidden', 'No tienes permiso para esta acción.');
  return account;
};

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const intIn = (value: unknown, min: number, max: number): value is number => typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;

const problemsOf = (body: Record<string, unknown>): { field: string; error: string }[] => {
  const problems: { field: string; error: string }[] = [];
  const reason = typeof body['reason'] === 'string' ? body['reason'].trim() : '';
  if (reason.length < REASON_MIN || reason.length > REASON_MAX) {
    problems.push({ field: 'reason', error: `El motivo debe tener entre ${REASON_MIN} y ${REASON_MAX} caracteres.` });
  }
  if (!intIn(body['costCopMonth'], 0, 100_000_000)) problems.push({ field: 'costCopMonth', error: 'Debe ser un entero entre 0 y 100000000.' });
  const limits = body['limits'];
  if (!isRecord(limits)) {
    problems.push({ field: 'limits', error: 'Este campo es obligatorio.' });
  } else {
    for (const [key, value] of Object.entries(limits)) {
      if (!intIn(value, 0, LIMIT_MAX)) problems.push({ field: `limits.${key}`, error: `Debe ser un entero entre 0 y ${LIMIT_MAX}.` });
    }
  }
  if (!isRecord(body['features'])) problems.push({ field: 'features', error: 'Este campo es obligatorio.' });
  return problems;
};

/** Mocks de `/cp/plans` (solo desarrollo y pruebas): mismas validaciones, versión (If-Match) e idempotencia que el servidor. */
export const plansHandlers = [
  http.get('*/api/v1/cp/plans', async ({ request }) => {
    const guarded = await guard(request, 'plans:read');
    if (guarded instanceof Response) return guarded;
    return HttpResponse.json(hasScenario('empty') ? { ...catalog, items: [] } : catalog);
  }),

  http.put('*/api/v1/cp/plans/:planId', async ({ request, params }) => {
    const guarded = await guard(request, 'plans:write');
    if (guarded instanceof Response) return guarded;
    const planId = String(params['planId']);
    const index = PLAN_IDS.findIndex((id) => id === planId);
    if (index < 0 || hasScenario('empty')) return fail(404, 'not_found', 'No encontramos lo que buscas.');
    const key = request.headers.get('idempotency-key');
    if (key === null || !KEY_PATTERN.test(key)) {
      return fail(422, 'validation_failed', 'Verifica los campos ingresados.', { details: [{ field: 'Idempotency-Key', error: 'Envía una clave única de 16 a 128 caracteres.' }] });
    }
    const ifMatch = request.headers.get('if-match');
    if (ifMatch === null) return fail(428, 'precondition_required', 'Falta la versión que estás editando.');
    const expected = Number(ifMatch.replace(/^W\//, '').replaceAll('"', ''));
    const raw: unknown = await request.json().catch(() => null);
    const body = isRecord(raw) ? raw : {};
    const problems = problemsOf(body);
    if (problems.length > 0) return fail(422, 'validation_failed', 'Verifica los campos ingresados.', { details: problems });

    const storeKey = `${guarded.id}:${planId}:${key}`;
    const fingerprint = JSON.stringify([expected, body]);
    const previous = remembered.get(storeKey);
    if (previous) {
      return previous.fingerprint === fingerprint ? HttpResponse.json(previous.body) : fail(409, 'idempotency_key_reused', 'Esa clave ya se usó con otros datos.');
    }
    // Escenario `conflict`: otra persona guardó antes (la versión sube sin cambiar valores).
    if (hasScenario('conflict')) {
      catalog = { ...catalog, version: catalog.version + 1 };
      return fail(409, 'version_conflict', 'La configuración cambió mientras la editabas.');
    }
    if (expected !== catalog.version) return fail(409, 'version_conflict', 'La configuración cambió mientras la editabas.');

    const commercial = isRecord(body['commercial']) ? { ...catalog.commercial, ...body['commercial'] } : catalog.commercial;
    const current = catalog.items[index];
    if (!current) return fail(404, 'not_found', 'No encontramos lo que buscas.');
    const updated: Catalog = {
      commercial,
      version: catalog.version + 1,
      updatedAt: new Date().toISOString(),
      updatedByRole: guarded.role,
      items: catalog.items.map((plan) =>
        priced(
          plan.id === planId
            ? {
                id: plan.id,
                name: plan.name,
                costCopMonth: Number(body['costCopMonth']),
                limits: { ...current.limits, ...(isRecord(body['limits']) ? body['limits'] : {}) },
                features: { ...current.features, ...(isRecord(body['features']) ? body['features'] : {}) },
              }
            : plan,
          commercial,
        ),
      ),
    };
    catalog = updated;
    remembered.set(storeKey, { fingerprint, body: updated });
    return HttpResponse.json(updated);
  }),
];
