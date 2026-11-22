import { http, HttpResponse } from 'msw';
import type { components } from '@salepilot/contract';
import { addAuditEntry } from './auditDb';
import { createReplayStore, fail, guard, idempotencyProblem, isRecord, reasonProblems, validationFailed } from './mockKit';
import { hasScenario } from './scenarios';

type Flag = components['schemas']['CpFlag'];
type Override = components['schemas']['CpFlagOverride'];

const KEY_PATTERN = /^[a-z][a-z0-9_.-]{1,63}$/;
const OVERRIDES_MAX = 200;

const initial = (): Flag[] => [
  { key: 'store.templates.showcase', description: 'Plantilla «showcase» de la tienda.', enabled: true, overrides: [], version: 0 },
  { key: 'store.templates.services', description: 'Plantilla «services» de la tienda.', enabled: true, overrides: [], version: 0 },
  { key: 'store.assistant', description: 'Asistente de compras en la tienda.', enabled: true, overrides: [], version: 0 },
  { key: 'bot.simulator.ai', description: 'Simulador del bot con respuestas generadas por IA.', enabled: true, overrides: [], version: 0 },
  { key: 'bookings.waitlist', description: 'Lista de espera en las reservas.', enabled: false, overrides: [], version: 0 },
  { key: 'payments.in_chat', description: 'Cobro dentro de la conversación.', enabled: false, overrides: [{ scope: { kind: 'tenant', id: 'ten_alfa_moda' }, enabled: true }], version: 0 },
  { key: 'analytics.export', description: 'Exportación de las analíticas.', enabled: true, overrides: [], version: 0 },
  { key: 'channels.instagram', description: 'Canal de Instagram.', enabled: false, overrides: [], version: 0 },
];

let flags: Flag[] = initial();
const replays = createReplayStore<Flag>();

/** Vuelve a los valores de fábrica (pruebas). */
export const resetFlagsMock = (): void => {
  flags = initial();
  replays.clear();
};

const overridesOf = (value: unknown): Override[] | null => {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > OVERRIDES_MAX) return null;
  const result: Override[] = [];
  for (const item of value) {
    if (!isRecord(item) || typeof item['enabled'] !== 'boolean' || !isRecord(item['scope'])) return null;
    const { kind, id } = item['scope'];
    if ((kind !== 'tenant' && kind !== 'segment') || typeof id !== 'string' || id.length === 0) return null;
    result.push({ scope: { kind, id }, enabled: item['enabled'] });
  }
  return result;
};

/** Mocks de `/cp/flags` (solo desarrollo y pruebas): mismas validaciones, versión (If-Match) e idempotencia que el servidor. */
export const flagsHandlers = [
  http.get('*/api/v1/cp/flags', async ({ request }) => {
    const guarded = await guard(request, 'flags:read');
    if (guarded instanceof Response) return guarded;
    return HttpResponse.json({ items: hasScenario('empty') ? [] : flags });
  }),

  http.put('*/api/v1/cp/flags/:key', async ({ request, params }) => {
    const guarded = await guard(request, 'flags:write');
    if (guarded instanceof Response) return guarded;
    const key = String(params['key']);
    const index = flags.findIndex((flag) => flag.key === key);
    if (!KEY_PATTERN.test(key) || index < 0) return fail(404, 'not_found', 'No encontramos lo que buscas.');
    const problem = idempotencyProblem(request);
    if (problem) return problem;
    const ifMatch = request.headers.get('if-match');
    if (ifMatch === null) return fail(428, 'precondition_required', 'Falta la versión que estás editando.');
    const expected = Number(ifMatch.replace(/^W\//, '').replaceAll('"', ''));
    const raw: unknown = await request.json().catch(() => null);
    const body = isRecord(raw) ? raw : {};
    const overrides = overridesOf(body['overrides']);
    const problems = [
      ...reasonProblems(body),
      ...(typeof body['enabled'] === 'boolean' ? [] : [{ field: 'enabled', error: 'Debe ser verdadero o falso.' }]),
      ...(overrides === null ? [{ field: 'overrides', error: 'Excepciones inválidas.' }] : []),
    ];
    if (problems.length > 0 || overrides === null) return validationFailed(problems);

    const storeKey = `${guarded.id}:${key}:${request.headers.get('idempotency-key') ?? ''}`;
    const fingerprint = JSON.stringify([expected, body]);
    const replay = replays.replay(storeKey, fingerprint);
    if (replay) return replay;
    const current = flags[index];
    if (!current) return fail(404, 'not_found', 'No encontramos lo que buscas.');
    // Escenario `conflict`: otra persona guardó antes (la versión sube sin cambiar valores).
    if (hasScenario('conflict')) {
      flags = flags.map((flag) => (flag.key === key ? { ...flag, version: flag.version + 1 } : flag));
      return fail(409, 'version_conflict', 'La bandera cambió mientras la editabas.');
    }
    if (expected !== current.version) return fail(409, 'version_conflict', 'La bandera cambió mientras la editabas.');

    const updated: Flag = { ...current, enabled: body['enabled'] === true, overrides, version: current.version + 1, updatedAt: new Date().toISOString() };
    flags = flags.map((flag) => (flag.key === key ? updated : flag));
    addAuditEntry({
      actor: { accountId: guarded.id, role: guarded.role },
      action: 'flags.set',
      resource: { type: 'flag', id: key, tenantId: null },
      reason: String(body['reason']).trim(),
      summary: `Valor global ${current.enabled === updated.enabled ? 'sin cambios' : `${current.enabled ? 'activa' : 'inactiva'} → ${updated.enabled ? 'activa' : 'inactiva'}`}; excepciones: ${current.overrides.length} → ${overrides.length}.`,
    });
    replays.remember(storeKey, fingerprint, updated);
    return HttpResponse.json(updated);
  }),
];
