import { delay, http, HttpResponse } from 'msw';
import type { components } from '@salepilot/contract';
import { findMockAccountById } from './accounts';
import { hasScenario } from './scenarios';
import {
  activateTenantMock,
  allTenants,
  findTenant,
  flipTenantMock,
  SCOPED_TENANT_COUNT,
  suspendTenantMock,
  type MockTenant,
} from './tenantsDb';

type CpAccount = components['schemas']['CpAccount'];

const ACCESS_PREFIX = 'mock.';
const SLOW_MS = 2_500;
const RETRY_AFTER_SECONDS = '30';
const DEFAULT_PAGE_SIZE = 25;
const MAX_PAGE_SIZE = 100;
const MAX_SEARCH = 100;
const REASON_MIN = 10;
const REASON_MAX = 500;
const KEY_PATTERN = /^[A-Za-z0-9_-]{16,128}$/;
const SORTS = ['name', 'createdAt', 'usersCount', 'status'] as const;
const STATUSES = ['active', 'trial', 'suspended'] as const;
const STATUS_RANK: Record<MockTenant['status'], number> = { active: 0, trial: 1, suspended: 2 };

const requestId = (): string => `req_mock_${Math.random().toString(36).slice(2, 9)}`;
const fail = (status: number, code: string, message: string, extra: Record<string, unknown> = {}, headers?: Record<string, string>) =>
  HttpResponse.json({ code, message, requestId: requestId(), ...extra }, { status, ...(headers ? { headers } : {}) });

const accountOf = (request: Request): CpAccount | undefined => {
  const header = request.headers.get('authorization') ?? '';
  const id = header.startsWith(`Bearer ${ACCESS_PREFIX}`) ? header.slice(`Bearer ${ACCESS_PREFIX}`.length).split('.')[0] : undefined;
  return id ? findMockAccountById(id) : undefined;
};

/** Negocios visibles: con el escenario `scoped`, la cuenta está limitada a los primeros; si no, todos. */
const visibleTenants = (): readonly MockTenant[] => (hasScenario('scoped') ? allTenants().slice(0, SCOPED_TENANT_COUNT) : allTenants());
const inScope = (id: string): boolean => visibleTenants().some((tenant) => tenant.id === id);

const isMember = <T extends string>(values: readonly T[], value: string | null): value is T => value !== null && values.some((candidate) => candidate === value);

interface Guarded {
  account: CpAccount;
}

/** Escenarios y permisos comunes a las cuatro operaciones; devuelve la respuesta de error o la cuenta. */
const guard = async (request: Request, permission: 'tenant:read' | 'tenant:suspend'): Promise<Response | Guarded> => {
  if (hasScenario('offline')) return HttpResponse.error();
  if (hasScenario('server-error')) return fail(500, 'internal_error', 'Error simulado.');
  const account = accountOf(request);
  if (!account) return fail(401, 'unauthenticated', 'Sesión inválida.');
  if (hasScenario('rate-limit')) return fail(429, 'rate_limited', 'Demasiadas solicitudes.', {}, { 'Retry-After': RETRY_AFTER_SECONDS });
  if (hasScenario('slow')) await delay(SLOW_MS);
  if (hasScenario('forbidden') || !account.permissions.includes(permission)) return fail(403, 'forbidden', 'No tienes permiso para esta acción.');
  return { account };
};

const isGuarded = (value: Response | Guarded): value is Guarded => 'account' in value;

const problemsOfList = (query: URLSearchParams): { field: string; error: string }[] => {
  const problems: { field: string; error: string }[] = [];
  const q = query.get('q');
  if (q !== null && q.length > MAX_SEARCH) problems.push({ field: 'q', error: `La búsqueda no puede superar ${MAX_SEARCH} caracteres.` });
  const status = query.get('status');
  if (status !== null && !isMember(STATUSES, status)) problems.push({ field: 'status', error: 'Estado desconocido.' });
  const sort = query.get('sort');
  if (sort !== null && !isMember(SORTS, sort)) problems.push({ field: 'sort', error: 'Campo de orden desconocido.' });
  const dir = query.get('dir');
  if (dir !== null && dir !== 'asc' && dir !== 'desc') problems.push({ field: 'dir', error: 'Dirección de orden desconocida.' });
  const page = query.get('page');
  if (page !== null && !(Number.isInteger(Number(page)) && Number(page) >= 1)) problems.push({ field: 'page', error: 'La página debe ser un entero desde 1.' });
  const pageSize = query.get('pageSize');
  if (pageSize !== null && !(Number.isInteger(Number(pageSize)) && Number(pageSize) >= 1 && Number(pageSize) <= MAX_PAGE_SIZE)) {
    problems.push({ field: 'pageSize', error: `El tamaño de página va de 1 a ${MAX_PAGE_SIZE}.` });
  }
  return problems;
};

const compare = (field: (typeof SORTS)[number]) => (left: MockTenant, right: MockTenant): number => {
  switch (field) {
    case 'name':
      return left.name.localeCompare(right.name, 'es');
    case 'usersCount':
      return left.usersCount - right.usersCount;
    case 'status':
      return STATUS_RANK[left.status] - STATUS_RANK[right.status];
    default:
      return left.createdAt.localeCompare(right.createdAt);
  }
};

/** Memoria de idempotencia: misma clave y mismos datos devuelven lo guardado; con otros datos, 409. */
const remembered = new Map<string, { fingerprint: string; body: MockTenant }>();
export const resetIdempotencyMemory = (): void => remembered.clear();

interface ReasonInput {
  reason: string;
  key: string;
}

const readReason = async (request: Request): Promise<ReasonInput | Response> => {
  const key = request.headers.get('idempotency-key');
  if (key === null || !KEY_PATTERN.test(key)) {
    return fail(422, 'validation_failed', 'Verifica los campos ingresados.', { details: [{ field: 'Idempotency-Key', error: 'Envía una clave única de 16 a 128 caracteres.' }] });
  }
  const body: unknown = await request.json().catch(() => null);
  const raw = body && typeof body === 'object' && 'reason' in body && typeof body.reason === 'string' ? body.reason.trim() : '';
  if (raw.length < REASON_MIN || raw.length > REASON_MAX) {
    return fail(422, 'validation_failed', 'Verifica los campos ingresados.', {
      details: [{ field: 'reason', error: `El motivo debe tener entre ${REASON_MIN} y ${REASON_MAX} caracteres.` }],
    });
  }
  return { reason: raw, key };
};

const mutate = async (request: Request, tenantId: string, operation: 'suspend' | 'activate') => {
  const guarded = await guard(request, 'tenant:suspend');
  if (!isGuarded(guarded)) return guarded;
  if (hasScenario('empty') || !findTenant(tenantId)) return fail(404, 'not_found', 'No encontramos lo que buscas.');
  if (!inScope(tenantId)) return fail(403, 'forbidden', 'No tienes permiso para esta acción.');
  const input = await readReason(request);
  if (input instanceof Response) return input;

  const storeKey = `${guarded.account.id}:${operation}:${input.key}`;
  const fingerprint = `${tenantId}|${input.reason}`;
  const previous = remembered.get(storeKey);
  if (previous) {
    return previous.fingerprint === fingerprint
      ? HttpResponse.json(previous.body)
      : fail(409, 'idempotency_key_reused', 'Esa clave ya se usó con otros datos.');
  }
  // Escenario `conflict`: otra persona cambió el estado mientras se revisaba la ficha.
  if (hasScenario('conflict')) {
    flipTenantMock(tenantId);
    return fail(409, 'tenant_state_conflict', 'El estado del negocio cambió mientras lo revisabas.');
  }
  const updated = operation === 'suspend' ? suspendTenantMock(tenantId, input.reason) : activateTenantMock(tenantId);
  if (!updated) return fail(409, 'tenant_state_conflict', 'El estado del negocio cambió mientras lo revisabas.');
  remembered.set(storeKey, { fingerprint, body: updated });
  return HttpResponse.json(updated);
};

/** Mocks de `/cp/tenants` (solo desarrollo y pruebas): mismas validaciones, errores y alcance que el servidor. */
export const tenantsHandlers = [
  http.get('*/api/v1/cp/tenants', async ({ request }) => {
    const guarded = await guard(request, 'tenant:read');
    if (!isGuarded(guarded)) return guarded;
    const query = new URL(request.url).searchParams;
    const problems = problemsOfList(query);
    if (problems.length > 0) return fail(422, 'validation_failed', 'Verifica los campos ingresados.', { details: problems });

    const q = (query.get('q') ?? '').trim().toLowerCase();
    const status = query.get('status');
    const sortValue = query.get('sort');
    const sort = isMember(SORTS, sortValue) ? sortValue : 'createdAt';
    // Por defecto descendente, igual que el servidor.
    const dir = query.get('dir') === 'asc' ? 1 : -1;
    const page = Number(query.get('page') ?? 1);
    const pageSize = Number(query.get('pageSize') ?? DEFAULT_PAGE_SIZE);

    const matches = hasScenario('empty')
      ? []
      : visibleTenants()
          .filter((tenant) => (status === null ? true : tenant.status === status))
          .filter((tenant) => q === '' || tenant.name.toLowerCase().includes(q) || tenant.slug.includes(q))
          // Orden sobre TODO el resultado, antes de paginar; `id` desempata para que sea estable entre páginas.
          .sort((left, right) => compare(sort)(left, right) * dir || left.id.localeCompare(right.id));
    const items = matches.slice((page - 1) * pageSize, page * pageSize);
    return HttpResponse.json({ items, page, pageSize, total: matches.length });
  }),

  http.get('*/api/v1/cp/tenants/:tenantId', async ({ request, params }) => {
    const guarded = await guard(request, 'tenant:read');
    if (!isGuarded(guarded)) return guarded;
    const tenantId = String(params['tenantId']);
    const tenant = hasScenario('empty') ? undefined : findTenant(tenantId);
    if (!tenant) return fail(404, 'not_found', 'No encontramos lo que buscas.');
    if (!inScope(tenantId)) return fail(403, 'forbidden', 'No tienes permiso para esta acción.');
    return HttpResponse.json(tenant);
  }),

  http.post('*/api/v1/cp/tenants/:tenantId/suspend', ({ request, params }) => mutate(request, String(params['tenantId']), 'suspend')),
  http.post('*/api/v1/cp/tenants/:tenantId/activate', ({ request, params }) => mutate(request, String(params['tenantId']), 'activate')),
];
