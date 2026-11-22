import { http, HttpResponse } from 'msw';
import type { components } from '@salepilot/contract';
import { addAuditEntry } from './auditDb';
import { createReplayStore, fail, guard, idempotencyProblem, isRecord, reasonProblems, validationFailed } from './mockKit';
import { hasScenario } from './scenarios';

type User = components['schemas']['CpUser'];
type Role = 'owner' | 'admin' | 'agent' | 'viewer';
type Status = User['status'];

const ROLES: readonly Role[] = ['owner', 'admin', 'agent', 'viewer'];
const STATUSES: readonly Status[] = ['active', 'invited', 'suspended'];
const TENANTS: readonly string[] = ['Alfa Moda', 'Bravo Calzado', 'Café Andino', 'Dulces del Valle', 'Eco Muebles', 'Floristería Primavera', 'Gran Ferretería Central'];
const FIRST = ['Ana', 'Beatriz', 'Camilo', 'Daniela', 'Esteban', 'Fabiola', 'Gustavo', 'Helena', 'Iván', 'Juliana'];
const LAST = ['Gómez', 'Rojas', 'Pérez', 'Torres', 'Ramírez', 'Castaño'];
const COUNT = 30;
const PAGE_SIZE_MAX = 100;
const BASE_TIME = Date.parse('2026-11-01T15:00:00Z');
const DAY_MS = 86_400_000;

const seed = (): User[] =>
  Array.from({ length: COUNT }, (_, index) => {
    const first = FIRST[index % FIRST.length] ?? 'Ana';
    const last = LAST[index % LAST.length] ?? 'Gómez';
    const tenantIndex = index % TENANTS.length;
    const status = index % 11 === 0 ? 'invited' : index % 7 === 0 ? 'suspended' : 'active';
    const memberships = [{ tenantId: `ten_${tenantIndex + 1}`, tenantName: TENANTS[tenantIndex] ?? '', role: index % 5 === 0 ? 'owner' : ROLES[(index % 3) + 1] ?? 'agent' }];
    if (index % 4 === 0) {
      const other = (tenantIndex + 1) % TENANTS.length;
      memberships.push({ tenantId: `ten_${other + 1}`, tenantName: TENANTS[other] ?? '', role: 'viewer' });
    }
    return {
      id: `usr_${index + 1}`,
      emailMasked: `${first.slice(0, 1).toLowerCase()}***@ejemplo.co`,
      fullName: `${first} ${last} ${index + 1}`,
      status,
      memberships,
      lastActiveAt: status === 'invited' ? null : new Date(BASE_TIME - index * DAY_MS).toISOString(),
    };
  });

let users: User[] = seed();
const roleReplays = createReplayStore<User>();
const resetReplays = createReplayStore<null>();

export const resetUsersMock = (): void => {
  users = seed();
  roleReplays.clear();
  resetReplays.clear();
};

/** Mocks de `/cp/users*` (solo desarrollo y pruebas): correo siempre enmascarado, permisos, motivo e idempotencia. */
export const usersHandlers = [
  http.get('*/api/v1/cp/users', async ({ request }) => {
    const guarded = await guard(request, 'user:read');
    if (guarded instanceof Response) return guarded;
    const url = new URL(request.url);
    const q = (url.searchParams.get('q') ?? '').trim().toLowerCase();
    const tenantId = url.searchParams.get('tenantId');
    const status = url.searchParams.get('status');
    const page = Number(url.searchParams.get('page') ?? 1);
    const pageSize = Number(url.searchParams.get('pageSize') ?? 25);
    if (status !== null && !STATUSES.some((candidate) => candidate === status)) return validationFailed([{ field: 'status', error: 'Estado inválido.' }]);
    if (!Number.isInteger(page) || page < 1 || !Number.isInteger(pageSize) || pageSize < 1 || pageSize > PAGE_SIZE_MAX) {
      return validationFailed([{ field: 'page', error: 'Paginación inválida.' }]);
    }
    const matching = hasScenario('empty')
      ? []
      : users.filter(
          (user) =>
            (q === '' || user.fullName.toLowerCase().includes(q) || user.emailMasked.toLowerCase().includes(q)) &&
            (status === null || user.status === status) &&
            (tenantId === null || tenantId === '' || user.memberships.some((membership) => membership.tenantId === tenantId)),
        );
    const start = (page - 1) * pageSize;
    return HttpResponse.json({ items: matching.slice(start, start + pageSize), page, pageSize, total: matching.length });
  }),

  http.put('*/api/v1/cp/users/:userId/role', async ({ request, params }) => {
    const guarded = await guard(request, 'user:role_change');
    if (guarded instanceof Response) return guarded;
    const userId = String(params['userId']);
    const problem = idempotencyProblem(request);
    if (problem) return problem;
    const raw: unknown = await request.json().catch(() => null);
    const body = isRecord(raw) ? raw : {};
    const tenantId = typeof body['tenantId'] === 'string' ? body['tenantId'] : '';
    const role = ROLES.find((candidate) => candidate === body['role']);
    const problems = [
      ...reasonProblems(body),
      ...(tenantId === '' ? [{ field: 'tenantId', error: 'Este campo es obligatorio.' }] : []),
      ...(role === undefined ? [{ field: 'role', error: 'Rol inválido.' }] : []),
    ];
    if (problems.length > 0 || role === undefined) return validationFailed(problems);
    // Otorgar propietario o administrador exige además `user:role_grant_admin` (solo SUPER_ADMIN).
    if ((role === 'owner' || role === 'admin') && !guarded.permissions.includes('user:role_grant_admin')) {
      return fail(403, 'forbidden', 'No tienes permiso para esta acción.');
    }
    const user = users.find((candidate) => candidate.id === userId);
    const membership = user?.memberships.find((candidate) => candidate.tenantId === tenantId);
    if (!user || !membership) return fail(404, 'not_found', 'No encontramos lo que buscas.');

    const storeKey = `${guarded.id}:${userId}:${request.headers.get('idempotency-key') ?? ''}`;
    const fingerprint = JSON.stringify(body);
    const replay = roleReplays.replay(storeKey, fingerprint);
    if (replay) return replay;
    const owners = users.filter((candidate) => candidate.memberships.some((item) => item.tenantId === tenantId && item.role === 'owner')).length;
    if (hasScenario('conflict') || (membership.role === 'owner' && role !== 'owner' && owners <= 1)) {
      return fail(409, 'last_owner', 'El negocio debe conservar al menos un owner.');
    }
    const updated: User = { ...user, memberships: user.memberships.map((item) => (item.tenantId === tenantId ? { ...item, role } : item)) };
    users = users.map((candidate) => (candidate.id === userId ? updated : candidate));
    addAuditEntry({
      actor: { accountId: guarded.id, role: guarded.role },
      action: 'user.role_change',
      resource: { type: 'user', id: userId, tenantId },
      reason: String(body['reason']).trim(),
      summary: `Rol en el negocio ${membership.role} → ${role}.`,
    });
    roleReplays.remember(storeKey, fingerprint, updated);
    return HttpResponse.json(updated);
  }),

  http.post('*/api/v1/cp/users/:userId/reset-access', async ({ request, params }) => {
    const guarded = await guard(request, 'user:reset_access');
    if (guarded instanceof Response) return guarded;
    const userId = String(params['userId']);
    const problem = idempotencyProblem(request);
    if (problem) return problem;
    const raw: unknown = await request.json().catch(() => null);
    const body = isRecord(raw) ? raw : {};
    const problems = reasonProblems(body);
    if (problems.length > 0) return validationFailed(problems);
    if (!users.some((candidate) => candidate.id === userId)) return fail(404, 'not_found', 'No encontramos lo que buscas.');
    const storeKey = `${guarded.id}:${userId}:${request.headers.get('idempotency-key') ?? ''}`;
    const replay = resetReplays.replay(storeKey, JSON.stringify(body));
    if (replay && replay.status === 409) return replay;
    if (!replay) {
      addAuditEntry({
        actor: { accountId: guarded.id, role: guarded.role },
        action: 'user.reset_access',
        resource: { type: 'user', id: userId, tenantId: null },
        reason: String(body['reason']).trim(),
        summary: 'Sesiones cerradas y restablecimiento de acceso solicitado.',
      });
      resetReplays.remember(storeKey, JSON.stringify(body), null);
    }
    return new HttpResponse(null, { status: 202 });
  }),
];
