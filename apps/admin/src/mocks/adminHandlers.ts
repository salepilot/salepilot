import { http, HttpResponse } from 'msw';
import { canAssignTenantRole, CP_PERMISSIONS, CP_ROLES, cpPermissionSchema, cpRoleSchema, NON_GRANTABLE_PERMISSIONS, IMPERSONATION_LIMITS } from '@salepilot/auth-rbac';
import {
  billingOf,
  planLimits,
  saveBilling,
  allBanners,
  lifecycleOf,
  allPromotions,
  currentPricing,
  findBanner,
  findPromotion,
  saveBanner,
  savePromotion,
  setPricing,
  activateVersion,
  activeVersion,
  allAudit,
  allFlags,
  allUsers,
  countOwners,
  defaultVersion,
  draftOf,
  FLAG_SEGMENTS,
  findFlag,
  findUser,
  findVersion,
  impersonationOf,
  listVersions,
  mockAccounts,
  publishDraftOf,
  pushAudit,
  replaceFlag,
  saveDraftOf,
  scenariosOf,
  setImpersonation,
  setMockAccountRole,
  setScenariosOf,
  setUserRole,
  statusOfUser,
  type MockTokens,
  type MockUser,
} from './adminDb';
import {
  cleanReason,
  fail,
  forbiddenFail,
  guard,
  idempotent,
  isGuarded,
  jsonBody,
  notFoundFail,
  readIfMatch,
  readKey,
  validationFail,
  versionConflictFail,
  type FieldProblem,
} from './mockKit';
import { hasScenario } from './scenarios';
import { allTenants, SCOPED_TENANT_COUNT } from './tenantsDb';

const BASE = '*/api/v1/cp';
const DEFAULT_PAGE_SIZE = 25;
const MAX_PAGE_SIZE = 100;
const AUDIT_LIMIT = 25;
const MAX_OVERRIDES = 200;
const BILLING_MAX_EXTENSIONS = 3;
const NOTE_MIN = 3;
const NOTE_MAX = 300;
const TENANT_ROLES = ['owner', 'admin', 'agent', 'viewer'] as const;
const USER_STATUSES = ['active', 'invited', 'suspended'] as const;
const HEX = /^#[0-9a-fA-F]{6}$/;

const isMember = <T extends string>(values: readonly T[], value: unknown): value is T => typeof value === 'string' && values.some((candidate) => candidate === value);

/** Negocios visibles: con el escenario `scoped` la cuenta está limitada a los primeros; si no, todos. */
const visibleTenantIds = (): readonly string[] | null => (hasScenario('scoped') ? allTenants().slice(0, SCOPED_TENANT_COUNT).map((tenant) => tenant.id) : null);

/** Las pertenencias que el alcance de la cuenta cubre; sin ninguna, la persona no es visible. */
const scopedUser = (user: MockUser): MockUser | null => {
  const visible = visibleTenantIds();
  if (visible === null) return user;
  const memberships = user.memberships.filter((membership) => visible.includes(membership.tenantId));
  return memberships.length === 0 ? null : { ...user, memberships };
};

const withStatus = (user: MockUser): MockUser => ({ ...user, status: statusOfUser(user) });

/* ───────────── Contraste (misma regla que el servidor) ───────────── */

const channel = (value: number): number => {
  const v = value / 255;
  return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};
const luminance = (hex: string): number =>
  0.2126 * channel(Number.parseInt(hex.slice(1, 3), 16)) + 0.7152 * channel(Number.parseInt(hex.slice(3, 5), 16)) + 0.0722 * channel(Number.parseInt(hex.slice(5, 7), 16));
const contrast = (a: string, b: string): number => {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return ((light ?? 0) + 0.05) / ((dark ?? 0) + 0.05);
};
const contrastProblems = (tokens: MockTokens): FieldProblem[] => {
  const problems: FieldProblem[] = [];
  for (const key of ['primary', 'accent', 'success', 'danger', 'warning'] as const) {
    const text = key === 'warning' ? '#111827' : '#ffffff';
    const ratio = contrast(tokens.palette[key], text);
    if (ratio < 4.5) problems.push({ field: `palette.${key}`, error: `El contraste con ${key === 'warning' ? 'el texto oscuro' : 'el texto blanco'} es ${ratio.toFixed(2)}:1; el mínimo AA es 4.5:1.` });
  }
  return problems;
};

const isTokens = (value: unknown): value is MockTokens => {
  if (typeof value !== 'object' || value === null) return false;
  const palette: unknown = Reflect.get(value, 'palette');
  if (typeof palette !== 'object' || palette === null) return false;
  return ['primary', 'accent', 'success', 'warning', 'danger'].every((key) => {
    const color: unknown = Reflect.get(palette, key);
    return typeof color === 'string' && HEX.test(color);
  });
};

const PLAN_IDS = ['plan_pro', 'plan_business'] as const;
const TONES = ['info', 'promo', 'warning'] as const;
const PLACEMENTS = ['top_bar', 'pricing'] as const;
const hasMarkup = (value: string): boolean => value.includes('<') || value.includes('>');
const isoOf = (value: unknown): string | null => {
  const date = typeof value === 'string' ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? date.toISOString() : null;
};
const safeLink = (value: string): boolean => {
  if (value.startsWith('/')) return !value.startsWith('//') && !value.includes('\\');
  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
};

/** Cuerpo de una promoción con las mismas reglas que el servidor; devuelve los campos y el motivo, o el 422. */
const promotionInput = async (request: Request) => {
  const body = await jsonBody(request);
  const reason = cleanReason(body['reason']);
  if (reason instanceof Response) return reason;
  const problems: FieldProblem[] = [];
  const name = typeof body['name'] === 'string' ? body['name'].trim() : '';
  if (name.length < 3 || name.length > 80 || hasMarkup(name)) problems.push({ field: 'name', error: 'El nombre tiene de 3 a 80 caracteres, sin símbolos < ni >.' });
  const percentOff = Number(body['percentOff']);
  if (!Number.isInteger(percentOff) || percentOff < 1 || percentOff > 90) problems.push({ field: 'percentOff', error: 'El descuento va de 1 a 90 %.' });
  const planIds = Array.isArray(body['planIds']) ? body['planIds'].filter((id: unknown): id is (typeof PLAN_IDS)[number] => isMember(PLAN_IDS, typeof id === 'string' ? id : null)) : [];
  if (planIds.length === 0) problems.push({ field: 'planIds', error: 'Elige al menos un plan, sin repetir.' });
  const startsAt = isoOf(body['startsAt']);
  const endsAt = isoOf(body['endsAt']);
  if (startsAt === null || endsAt === null || Date.parse(endsAt) <= Date.parse(startsAt)) problems.push({ field: 'endsAt', error: 'La fecha final debe ser posterior a la inicial.' });
  else if (Date.parse(endsAt) - Date.parse(startsAt) > 366 * 86_400_000) problems.push({ field: 'endsAt', error: 'Una promoción dura como máximo 366 días.' });
  if (problems.length > 0) return validationFail(problems);
  return { reason, fields: { name, percentOff, planIds, startsAt: startsAt ?? '', endsAt: endsAt ?? '', active: body['active'] === true } };
};

const bannerInput = async (request: Request) => {
  const body = await jsonBody(request);
  const problems: FieldProblem[] = [];
  const message = typeof body['message'] === 'string' ? body['message'].trim() : '';
  if (message.length < 3 || message.length > 160 || hasMarkup(message)) problems.push({ field: 'message', error: 'El mensaje tiene de 3 a 160 caracteres, en texto plano.' });
  const linkUrl = typeof body['linkUrl'] === 'string' && body['linkUrl'].trim() !== '' ? body['linkUrl'].trim() : null;
  const linkLabel = typeof body['linkLabel'] === 'string' && body['linkLabel'].trim() !== '' ? body['linkLabel'].trim() : null;
  if (linkUrl !== null && !safeLink(linkUrl)) problems.push({ field: 'linkUrl', error: 'Usa una dirección https:// o una ruta interna que empiece con /.' });
  if (linkUrl !== null && (linkLabel === null || linkLabel.length > 40)) problems.push({ field: 'linkLabel', error: 'Con enlace, el texto del botón tiene de 1 a 40 caracteres.' });
  const placement = typeof body['placement'] === 'string' && isMember(PLACEMENTS, body['placement']) ? body['placement'] : null;
  const tone = typeof body['tone'] === 'string' && isMember(TONES, body['tone']) ? body['tone'] : null;
  if (placement === null || tone === null) problems.push({ field: placement === null ? 'placement' : 'tone', error: 'Valor no válido.' });
  const startsAt = isoOf(body['startsAt']);
  const endsAt = body['endsAt'] === null || body['endsAt'] === undefined ? null : isoOf(body['endsAt']);
  if (startsAt === null || (endsAt !== null && Date.parse(endsAt) <= Date.parse(startsAt))) problems.push({ field: 'endsAt', error: 'La fecha final debe ser posterior a la inicial.' });
  if (problems.length > 0 || placement === null || tone === null || startsAt === null) return validationFail(problems.length > 0 ? problems : [{ field: 'message', error: 'Dato no válido.' }]);
  return { placement, message, linkLabel: linkUrl === null ? null : linkLabel, linkUrl, tone, startsAt, endsAt, active: body['active'] === true };
};

export const adminHandlers = [
  /* ───────────── Usuarios ───────────── */
  http.get(`${BASE}/users`, async ({ request }) => {
    const guarded = await guard(request, 'user:read');
    if (!isGuarded(guarded)) return guarded;
    if (hasScenario('empty')) return HttpResponse.json({ items: [], page: 1, pageSize: DEFAULT_PAGE_SIZE, total: 0 });
    const query = new URL(request.url).searchParams;
    const problems: FieldProblem[] = [];
    const status = query.get('status');
    if (status !== null && !isMember(USER_STATUSES, status)) problems.push({ field: 'status', error: 'Estado desconocido.' });
    const page = Number(query.get('page') ?? '1');
    const pageSize = Number(query.get('pageSize') ?? String(DEFAULT_PAGE_SIZE));
    if (!Number.isInteger(page) || page < 1) problems.push({ field: 'page', error: 'La página debe ser un entero desde 1.' });
    if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > MAX_PAGE_SIZE) problems.push({ field: 'pageSize', error: `El tamaño de página va de 1 a ${MAX_PAGE_SIZE}.` });
    if (problems.length > 0) return validationFail(problems);
    const tenantId = query.get('tenantId');
    const visible = visibleTenantIds();
    if (tenantId !== null && visible !== null && !visible.includes(tenantId)) return forbiddenFail();
    const q = (query.get('q') ?? '').trim().toLowerCase();
    const matches = allUsers()
      .map(scopedUser)
      .flatMap((user) => (user ? [withStatus(user)] : []))
      .filter((user) => (status === null ? true : user.status === status))
      .filter((user) => (tenantId === null ? true : user.memberships.some((membership) => membership.tenantId === tenantId)))
      .filter((user) => (q === '' ? true : user.fullName.toLowerCase().includes(q) || user.emailMasked.toLowerCase().includes(q)));
    return HttpResponse.json({ items: matches.slice((page - 1) * pageSize, page * pageSize), page, pageSize, total: matches.length });
  }),

  http.get(`${BASE}/users/:userId`, async ({ request, params }) => {
    const guarded = await guard(request, 'user:read');
    if (!isGuarded(guarded)) return guarded;
    const user = hasScenario('empty') ? undefined : findUser(String(params['userId']));
    if (!user) return notFoundFail();
    const visible = scopedUser(user);
    return visible ? HttpResponse.json(withStatus(visible)) : forbiddenFail();
  }),

  http.put(`${BASE}/users/:userId/role`, async ({ request, params }) => {
    const guarded = await guard(request, 'user:role_change');
    if (!isGuarded(guarded)) return guarded;
    const key = readKey(request);
    if (key instanceof Response) return key;
    const body = await jsonBody(request);
    const reason = cleanReason(body['reason']);
    if (reason instanceof Response) return reason;
    const tenantId = body['tenantId'];
    const role = body['role'];
    if (typeof tenantId !== 'string' || !isMember(TENANT_ROLES, role)) {
      return validationFail([{ field: typeof tenantId !== 'string' ? 'tenantId' : 'role', error: 'Dato no válido.' }]);
    }
    const user = findUser(String(params['userId']));
    const current = user?.memberships.find((membership) => membership.tenantId === tenantId);
    if (!user || !current) return notFoundFail();
    const visible = visibleTenantIds();
    if (visible !== null && !visible.includes(tenantId)) return forbiddenFail();
    const principal = { accountId: guarded.account.id, role: guarded.account.role };
    const target = { kind: 'tenant', tenantId } as const;
    if (!canAssignTenantRole(principal, role, target).allowed || !canAssignTenantRole(principal, current.role, target).allowed) return forbiddenFail();
    return idempotent(guarded.account, 'role', key, JSON.stringify([user.id, tenantId, role, reason]), () => {
      if (current.role === role) return validationFail([{ field: 'role', error: 'La persona ya tiene ese rol en el negocio.' }]);
      if (current.role === 'owner' && countOwners(tenantId) <= 1) return fail(409, 'last_owner', 'El negocio debe conservar al menos un propietario.');
      setUserRole(user.id, tenantId, role);
      pushAudit({ actor: principal, action: 'user.role_change', summary: `Rol en el negocio: ${current.role} → ${role}.`, resource: { type: 'user', id: user.id, tenantId }, reason });
      return { status: 200, body: withStatus(user) };
    });
  }),

  http.post(`${BASE}/users/invitations`, async ({ request }) => {
    const guarded = await guard(request, 'user:invite');
    if (!isGuarded(guarded)) return guarded;
    const key = readKey(request);
    if (key instanceof Response) return key;
    const body = await jsonBody(request);
    const email = typeof body['email'] === 'string' ? body['email'].trim().toLowerCase() : '';
    const tenantId = body['tenantId'];
    const role = body['role'];
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return validationFail([{ field: 'email', error: 'Escribe un correo válido.' }]);
    if (typeof tenantId !== 'string' || !isMember(TENANT_ROLES, role)) return validationFail([{ field: 'role', error: 'Dato no válido.' }]);
    if (role === 'owner') return validationFail([{ field: 'role', error: 'El propietario se crea con el alta del negocio; invita como administrador, agente o lector.' }]);
    const tenant = allTenants().find((candidate) => candidate.id === tenantId);
    if (!tenant) return notFoundFail();
    const visible = visibleTenantIds();
    if (visible !== null && !visible.includes(tenantId)) return forbiddenFail();
    return idempotent(guarded.account, 'invite', key, JSON.stringify([tenantId, email, role]), () => {
      // Correo de una persona que ya pertenece al negocio: la simulación lo reconoce por su inicial enmascarada.
      if (email.startsWith('ya-pertenece@')) return fail(409, 'already_member', 'Esta persona ya pertenece al negocio.');
      if (email.startsWith('pendiente@')) return fail(409, 'invitation_pending', 'Ya hay una invitación pendiente para este correo.');
      const invitationId = `inv_mock_${Math.random().toString(36).slice(2, 8)}`;
      pushAudit({ actor: { accountId: guarded.account.id, role: guarded.account.role }, action: 'user.invite', summary: `Invitación enviada con el rol ${role}.`, resource: { type: 'invitation', id: invitationId, tenantId }, reason: null });
      return { status: 202, body: { invitationId } };
    });
  }),

  http.post(`${BASE}/users/:userId/reset-access`, async ({ request, params }) => {
    const guarded = await guard(request, 'user:reset_access');
    if (!isGuarded(guarded)) return guarded;
    const key = readKey(request);
    if (key instanceof Response) return key;
    const reason = cleanReason((await jsonBody(request))['reason']);
    if (reason instanceof Response) return reason;
    const user = findUser(String(params['userId']));
    if (!user) return notFoundFail();
    const visible = visibleTenantIds();
    if (visible !== null && user.memberships.some((membership) => !visible.includes(membership.tenantId))) return forbiddenFail();
    return idempotent(guarded.account, 'reset', key, JSON.stringify([user.id, reason]), () => {
      pushAudit({ actor: { accountId: guarded.account.id, role: guarded.account.role }, action: 'user.reset_access', summary: `Sesiones cerradas en ${user.memberships.length} negocio(s); entra de nuevo con un código por correo.`, resource: { type: 'user', id: user.id, tenantId: null }, reason });
      return { status: 202, body: null };
    });
  }),

  /* ───────────── Suplantación ───────────── */
  http.post(`${BASE}/impersonation`, async ({ request }) => {
    const guarded = await guard(request, 'impersonation:start');
    if (!isGuarded(guarded)) return guarded;
    const key = readKey(request);
    if (key instanceof Response) return key;
    const body = await jsonBody(request);
    const reason = cleanReason(body['reason']);
    if (reason instanceof Response) return reason;
    const mode = body['mode'] === 'read_write' ? 'read_write' : 'read_only';
    if (mode === 'read_write' && guarded.account.role !== 'SUPER_ADMIN') return forbiddenFail();
    const user = findUser(String(body['userId']));
    const tenantId = String(body['tenantId']);
    if (!user || !user.memberships.some((membership) => membership.tenantId === tenantId)) return notFoundFail();
    const visible = visibleTenantIds();
    if (visible !== null && !visible.includes(tenantId)) return forbiddenFail();
    const tenant = allTenants().find((candidate) => candidate.id === tenantId);
    if (tenant?.status === 'suspended') return validationFail([{ field: 'tenantId', error: 'El negocio está suspendido: reactívalo antes de suplantar a una de sus personas.' }]);
    return idempotent(guarded.account, 'impersonation', key, JSON.stringify([user.id, tenantId, mode, reason]), () => {
      const now = Date.now();
      const record = {
        id: `imp_mock_${Math.random().toString(36).slice(2, 8)}`,
        userId: user.id,
        tenantId,
        actor: { accountId: guarded.account.id, role: guarded.account.role },
        reason,
        mode,
        startedAt: new Date(now).toISOString(),
        expiresAt: new Date(now + IMPERSONATION_LIMITS.maxDurationSeconds * 1000).toISOString(),
      } as const;
      setImpersonation(guarded.account.id, record);
      pushAudit({ actor: record.actor, action: 'impersonation.start', summary: `Suplantación en modo ${mode === 'read_only' ? 'solo lectura' : 'lectura y escritura'} por 15 minutos como máximo.`, resource: { type: 'user', id: user.id, tenantId }, reason, impersonationId: record.id });
      // El token del panel solo viaja aquí; la interfaz del Control Plane lo descarta (no hay traspaso al panel).
      return { status: 201, body: { ...record, accessToken: 'mock.impersonated' } };
    });
  }),

  http.get(`${BASE}/impersonation/current`, async ({ request }) => {
    const guarded = await guard(request, 'session');
    if (!isGuarded(guarded)) return guarded;
    const current = impersonationOf(guarded.account.id);
    return current ? HttpResponse.json(current) : notFoundFail();
  }),

  http.post(`${BASE}/impersonation/handoff`, async ({ request }) => {
    const guarded = await guard(request, 'session');
    if (!isGuarded(guarded)) return guarded;
    const current = impersonationOf(guarded.account.id);
    if (!current) return notFoundFail();
    pushAudit({ actor: current.actor, action: 'impersonation.handoff', summary: 'Código de un solo uso emitido para abrir el panel suplantado.', resource: { type: 'user', id: current.userId, tenantId: current.tenantId }, reason: null, impersonationId: current.id });
    return HttpResponse.json({ code: `mock-handoff-${Math.random().toString(36).slice(2, 12)}`, expiresIn: 60 }, { status: 201 });
  }),

  http.post(`${BASE}/impersonation/end`, async ({ request }) => {
    const guarded = await guard(request, 'session');
    if (!isGuarded(guarded)) return guarded;
    const current = impersonationOf(guarded.account.id);
    if (current) {
      setImpersonation(guarded.account.id, null);
      pushAudit({ actor: current.actor, action: 'impersonation.end', summary: 'Suplantación terminada por quien la inició.', resource: { type: 'user', id: current.userId, tenantId: current.tenantId }, reason: null, impersonationId: current.id });
    }
    return new HttpResponse(null, { status: 204 });
  }),

  /* ───────────── Banderas ───────────── */
  http.get(`${BASE}/flags`, async ({ request }) => {
    const guarded = await guard(request, 'flags:read');
    if (!isGuarded(guarded)) return guarded;
    return HttpResponse.json({ items: hasScenario('empty') ? [] : allFlags() });
  }),

  http.put(`${BASE}/flags/:key`, async ({ request, params }) => {
    const guarded = await guard(request, 'flags:write');
    if (!isGuarded(guarded)) return guarded;
    const key = readKey(request);
    if (key instanceof Response) return key;
    const expected = readIfMatch(request);
    if (expected instanceof Response) return expected;
    const flag = findFlag(String(params['key']));
    if (!flag) return notFoundFail();
    const body = await jsonBody(request);
    const enabled = body['enabled'];
    const overrides = Array.isArray(body['overrides']) ? body['overrides'] : [];
    if (typeof enabled !== 'boolean') return validationFail([{ field: 'enabled', error: 'Indica si la bandera está encendida.' }]);
    if (overrides.length > MAX_OVERRIDES) return validationFail([{ field: 'overrides', error: `Máximo ${MAX_OVERRIDES} excepciones por bandera.` }]);
    const clean: typeof flag.overrides = [];
    for (const [index, override] of overrides.entries()) {
      const kind: unknown = override && typeof override === 'object' ? Reflect.get(override, 'scope')?.kind : undefined;
      const id: unknown = override && typeof override === 'object' ? Reflect.get(override, 'scope')?.id : undefined;
      const on: unknown = override && typeof override === 'object' ? Reflect.get(override, 'enabled') : undefined;
      const field = `overrides.${index}.scope.id`;
      if (!isMember(['tenant', 'segment'] as const, kind) || typeof id !== 'string' || typeof on !== 'boolean') return validationFail([{ field, error: 'Excepción no válida.' }]);
      if (kind === 'segment' && !FLAG_SEGMENTS.includes(id)) return validationFail([{ field, error: `Segmento desconocido. Los válidos son: ${FLAG_SEGMENTS.join(', ')}.` }]);
      if (kind === 'tenant' && !allTenants().some((tenant) => tenant.id === id)) return validationFail([{ field, error: 'El negocio no existe.' }]);
      if (clean.some((item) => item.scope.kind === kind && item.scope.id === id)) return validationFail([{ field, error: 'Esa excepción está repetida.' }]);
      clean.push({ scope: { kind, id }, enabled: on });
    }
    return idempotent(guarded.account, 'flag', key, JSON.stringify([flag.key, expected, enabled, clean]), () => {
      // Escenario `conflict`: otra persona cambió la bandera mientras se editaba.
      if (hasScenario('conflict') || flag.version !== expected) {
        if (hasScenario('conflict')) replaceFlag({ ...flag, version: flag.version + 1 });
        return versionConflictFail();
      }
      const next = { ...flag, enabled, overrides: clean, version: flag.version + 1, updatedAt: new Date().toISOString() };
      replaceFlag(next);
      pushAudit({ actor: { accountId: guarded.account.id, role: guarded.account.role }, action: 'flag.set', summary: `Bandera ${enabled ? 'encendida' : 'apagada'} de forma global; excepciones: ${clean.length}.`, resource: { type: 'flag', id: flag.key, tenantId: null }, reason: null });
      return { status: 200, body: next };
    });
  }),

  /* ───────────── Pruebas ───────────── */
  http.get(`${BASE}/sandbox/health`, async ({ request }) => {
    const guarded = await guard(request, 'sandbox:use');
    if (!isGuarded(guarded)) return guarded;
    return HttpResponse.json({ status: 'ok', environment: 'sandbox', checks: [{ name: 'database', status: 'ok', latencyMs: 4 }] });
  }),

  http.get(`${BASE}/sandbox/scenarios`, async ({ request }) => {
    const guarded = await guard(request, 'sandbox:use');
    if (!isGuarded(guarded)) return guarded;
    return HttpResponse.json(scenariosOf(guarded.account.id));
  }),

  http.put(`${BASE}/sandbox/scenarios`, async ({ request }) => {
    const guarded = await guard(request, 'sandbox:use');
    if (!isGuarded(guarded)) return guarded;
    const body = await jsonBody(request);
    const latency = body['latencyMs'];
    if (typeof latency !== 'number' || !Number.isInteger(latency) || latency < 0 || latency > 10_000) {
      return validationFail([{ field: 'latencyMs', error: 'La latencia debe estar entre 0 y 10000 ms.' }]);
    }
    const flagOverrides: Record<string, boolean> = {};
    const problems: FieldProblem[] = [];
    for (const [flagKey, value] of Object.entries(body['flagOverrides'] && typeof body['flagOverrides'] === 'object' ? body['flagOverrides'] : {})) {
      if (typeof value !== 'boolean') continue;
      if (!findFlag(flagKey)) problems.push({ field: `flagOverrides.${flagKey}`, error: 'La bandera no existe en el catálogo.' });
      flagOverrides[flagKey] = value;
    }
    if (problems.length > 0) return validationFail(problems);
    const next = {
      emptyState: body['emptyState'] === true,
      forceError: body['forceError'] === true,
      forcedStatus: body['forcedStatus'] === 401 ? (401 as const) : body['forcedStatus'] === 403 ? (403 as const) : body['forcedStatus'] === 429 ? (429 as const) : null,
      latencyMs: latency,
      quotaExceeded: body['quotaExceeded'] === true,
      flagOverrides,
    };
    setScenariosOf(guarded.account.id, next);
    pushAudit({ actor: { accountId: guarded.account.id, role: guarded.account.role }, action: 'sandbox.scenarios_set', summary: `Escenarios: latencia ${next.latencyMs} ms.`, resource: { type: 'sandbox', id: guarded.account.id, tenantId: null }, reason: null });
    return HttpResponse.json(next);
  }),

  /* ───────────── Diseño ───────────── */
  http.get(`${BASE}/design/active`, async ({ request }) => {
    const guarded = await guard(request, 'design:read');
    return isGuarded(guarded) ? HttpResponse.json(activeVersion()) : guarded;
  }),

  http.get(`${BASE}/design/draft`, async ({ request }) => {
    const guarded = await guard(request, 'design:read');
    return isGuarded(guarded) ? HttpResponse.json(draftOf(guarded.account.id)) : guarded;
  }),

  http.put(`${BASE}/design/draft`, async ({ request }) => {
    const guarded = await guard(request, 'design:edit_draft');
    if (!isGuarded(guarded)) return guarded;
    const expected = readIfMatch(request);
    if (expected instanceof Response) return expected;
    const tokens: unknown = await request.json().catch(() => null);
    if (!isTokens(tokens)) return validationFail([{ field: 'palette', error: 'Los colores deben ser hexadecimales de 6 dígitos.' }]);
    const problems = contrastProblems(tokens);
    if (problems.length > 0) return validationFail(problems);
    if (hasScenario('conflict') || draftOf(guarded.account.id).version !== expected) {
      if (hasScenario('conflict')) saveDraftOf(guarded.account.id, tokens);
      return versionConflictFail();
    }
    return HttpResponse.json(saveDraftOf(guarded.account.id, tokens));
  }),

  http.post(`${BASE}/design/publish`, async ({ request }) => {
    const guarded = await guard(request, 'design:publish');
    if (!isGuarded(guarded)) return guarded;
    const key = readKey(request);
    if (key instanceof Response) return key;
    const expected = readIfMatch(request);
    if (expected instanceof Response) return expected;
    const body = await jsonBody(request);
    const note = typeof body['note'] === 'string' ? body['note'].trim() : '';
    if (note.length < NOTE_MIN || note.length > NOTE_MAX) return validationFail([{ field: 'note', error: `La nota debe tener entre ${NOTE_MIN} y ${NOTE_MAX} caracteres.` }]);
    const draft = draftOf(guarded.account.id);
    if (draft.version === 0) return notFoundFail();
    return idempotent(guarded.account, 'publish', key, JSON.stringify([note, expected]), () => {
      if (hasScenario('conflict') || draft.version !== expected) return versionConflictFail();
      const version = publishDraftOf(guarded.account.id, note, guarded.account.role);
      pushAudit({ actor: { accountId: guarded.account.id, role: guarded.account.role }, action: 'design.publish', summary: 'Versión de diseño publicada y activa.', resource: { type: 'design_version', id: version.id, tenantId: null }, reason: note });
      return { status: 201, body: version };
    });
  }),

  http.get(`${BASE}/design/versions`, async ({ request }) => {
    const guarded = await guard(request, 'design:read');
    return isGuarded(guarded) ? HttpResponse.json({ items: listVersions() }) : guarded;
  }),

  http.post(`${BASE}/design/rollback`, async ({ request }) => {
    const guarded = await guard(request, 'design:publish');
    if (!isGuarded(guarded)) return guarded;
    const key = readKey(request);
    if (key instanceof Response) return key;
    const body = await jsonBody(request);
    const reason = cleanReason(body['reason']);
    if (reason instanceof Response) return reason;
    const versionId = String(body['versionId']);
    const target = versionId === 'default' ? defaultVersion() : findVersion(versionId);
    if (!target) return notFoundFail();
    return idempotent(guarded.account, 'rollback', key, JSON.stringify([versionId, reason]), () => {
      activateVersion(target.isDefault ? null : target.id);
      pushAudit({ actor: { accountId: guarded.account.id, role: guarded.account.role }, action: 'design.rollback', summary: 'Versión de diseño reactivada.', resource: { type: 'design_version', id: versionId, tenantId: null }, reason });
      return { status: 200, body: { ...target, active: true } };
    });
  }),

  /* ───────────── Precios ───────────── */
  http.get(`${BASE}/pricing`, async ({ request }) => {
    const guarded = await guard(request, 'billing:read');
    return isGuarded(guarded) ? HttpResponse.json(currentPricing()) : guarded;
  }),

  http.put(`${BASE}/pricing`, async ({ request }) => {
    const guarded = await guard(request, 'billing:write');
    if (!isGuarded(guarded)) return guarded;
    const key = readKey(request);
    if (key instanceof Response) return key;
    const expected = readIfMatch(request);
    if (expected instanceof Response) return expected;
    const body = await jsonBody(request);
    const reason = cleanReason(body['reason']);
    if (reason instanceof Response) return reason;
    const current = currentPricing();
    const incoming = Array.isArray(body['plans']) ? body['plans'] : [];
    const problems: FieldProblem[] = [];
    const plans = current.plans.map((plan) => {
      const sent = incoming.find((item: unknown) => item && typeof item === 'object' && Reflect.get(item, 'planId') === plan.planId);
      const launch = Number(sent ? Reflect.get(sent, 'launchPriceCopMonth') : Number.NaN);
      const regular = Number(sent ? Reflect.get(sent, 'regularPriceCopMonth') : Number.NaN);
      for (const [name, value, was] of [['launchPriceCopMonth', launch, plan.launchPriceCopMonth], ['regularPriceCopMonth', regular, plan.regularPriceCopMonth]] as const) {
        const field = `plans.${plan.planId}.${name}`;
        if (!Number.isInteger(value) || value < 10_000 || value > 10_000_000) problems.push({ field, error: 'Usa un valor entero en COP entre 10000 y 10000000.' });
        else if (value > was * 5 || value * 5 < was) problems.push({ field, error: `El cambio es mayor a 5 veces el valor vigente (${was}). Revisa los ceros.` });
      }
      if (launch > regular) problems.push({ field: `plans.${plan.planId}.launchPriceCopMonth`, error: 'El precio de lanzamiento no puede superar al regular.' });
      return { ...plan, launchPriceCopMonth: launch, regularPriceCopMonth: regular };
    });
    const launchMonths = Number(body['launchMonths']);
    const annual = Number(body['annualDiscountPercent']);
    if (!Number.isInteger(launchMonths) || launchMonths < 0 || launchMonths > 12) problems.push({ field: 'launchMonths', error: 'Los meses de lanzamiento van de 0 a 12.' });
    if (!Number.isInteger(annual) || annual < 0 || annual > 50) problems.push({ field: 'annualDiscountPercent', error: 'El descuento anual va de 0 a 50 %.' });
    if (problems.length > 0) return validationFail(problems);
    return idempotent(guarded.account, 'pricing', key, JSON.stringify([expected, plans, launchMonths, annual, reason]), () => {
      if (hasScenario('conflict') || current.version !== expected) return versionConflictFail();
      const next = { ...current, plans, launchMonths, annualDiscountPercent: annual, version: current.version + 1, updatedAt: new Date().toISOString(), isDefault: false };
      setPricing(next);
      pushAudit({ actor: { accountId: guarded.account.id, role: guarded.account.role }, action: 'pricing.set', summary: 'Precios de los planes de pago cambiados.', resource: { type: 'pricing', id: 'plans', tenantId: null }, reason });
      return { status: 200, body: next };
    });
  }),

  /* ───────────── Promociones ───────────── */
  http.get(`${BASE}/promotions`, async ({ request }) => {
    const guarded = await guard(request, 'billing:read');
    return isGuarded(guarded) ? HttpResponse.json({ items: hasScenario('empty') ? [] : allPromotions() }) : guarded;
  }),

  http.post(`${BASE}/promotions`, async ({ request }) => {
    const guarded = await guard(request, 'billing:write');
    if (!isGuarded(guarded)) return guarded;
    const key = readKey(request);
    if (key instanceof Response) return key;
    const parsed = await promotionInput(request);
    if (parsed instanceof Response) return parsed;
    return idempotent(guarded.account, 'promo-create', key, JSON.stringify(parsed), () => {
      const now = new Date().toISOString();
      const saved = savePromotion({ id: `promo_${Math.random().toString(36).slice(2, 8)}`, ...parsed.fields, status: 'running', version: 1, updatedAt: now });
      pushAudit({ actor: { accountId: guarded.account.id, role: guarded.account.role }, action: 'promotion.create', summary: `Promoción «${saved.name}»: ${saved.percentOff} %.`, resource: { type: 'promotion', id: saved.id, tenantId: null }, reason: parsed.reason });
      return { status: 201, body: saved };
    });
  }),

  http.put(`${BASE}/promotions/:promotionId`, async ({ request, params }) => {
    const guarded = await guard(request, 'billing:write');
    if (!isGuarded(guarded)) return guarded;
    const key = readKey(request);
    if (key instanceof Response) return key;
    const expected = readIfMatch(request);
    if (expected instanceof Response) return expected;
    const parsed = await promotionInput(request);
    if (parsed instanceof Response) return parsed;
    const current = findPromotion(String(params['promotionId']));
    if (!current) return notFoundFail();
    return idempotent(guarded.account, 'promo-update', key, JSON.stringify([current.id, expected, parsed]), () => {
      if (hasScenario('conflict') || current.version !== expected) return versionConflictFail();
      const saved = savePromotion({ ...current, ...parsed.fields, version: current.version + 1, updatedAt: new Date().toISOString() });
      pushAudit({ actor: { accountId: guarded.account.id, role: guarded.account.role }, action: current.active && !saved.active ? 'promotion.deactivate' : 'promotion.update', summary: `Promoción «${saved.name}»: ${saved.percentOff} %.`, resource: { type: 'promotion', id: saved.id, tenantId: null }, reason: parsed.reason });
      return { status: 200, body: saved };
    });
  }),

  /* ───────────── Avisos ───────────── */
  http.get(`${BASE}/banners`, async ({ request }) => {
    const guarded = await guard(request, 'design:read');
    return isGuarded(guarded) ? HttpResponse.json({ items: hasScenario('empty') ? [] : allBanners() }) : guarded;
  }),

  http.post(`${BASE}/banners`, async ({ request }) => {
    const guarded = await guard(request, 'design:publish');
    if (!isGuarded(guarded)) return guarded;
    const key = readKey(request);
    if (key instanceof Response) return key;
    const parsed = await bannerInput(request);
    if (parsed instanceof Response) return parsed;
    return idempotent(guarded.account, 'banner-create', key, JSON.stringify(parsed), () => {
      const saved = saveBanner({ id: `ban_${Math.random().toString(36).slice(2, 8)}`, ...parsed, status: 'running', version: 1, updatedAt: new Date().toISOString() });
      pushAudit({ actor: { accountId: guarded.account.id, role: guarded.account.role }, action: 'banner.create', summary: 'Aviso creado.', resource: { type: 'banner', id: saved.id, tenantId: null }, reason: null });
      return { status: 201, body: saved };
    });
  }),

  http.put(`${BASE}/banners/:bannerId`, async ({ request, params }) => {
    const guarded = await guard(request, 'design:publish');
    if (!isGuarded(guarded)) return guarded;
    const key = readKey(request);
    if (key instanceof Response) return key;
    const expected = readIfMatch(request);
    if (expected instanceof Response) return expected;
    const parsed = await bannerInput(request);
    if (parsed instanceof Response) return parsed;
    const current = findBanner(String(params['bannerId']));
    if (!current) return notFoundFail();
    return idempotent(guarded.account, 'banner-update', key, JSON.stringify([current.id, expected, parsed]), () => {
      if (hasScenario('conflict') || current.version !== expected) return versionConflictFail();
      const saved = saveBanner({ ...current, ...parsed, version: current.version + 1, updatedAt: new Date().toISOString() });
      pushAudit({ actor: { accountId: guarded.account.id, role: guarded.account.role }, action: current.active && !saved.active ? 'banner.deactivate' : 'banner.update', summary: 'Aviso cambiado.', resource: { type: 'banner', id: saved.id, tenantId: null }, reason: null });
      return { status: 200, body: saved };
    });
  }),

  http.get('*/api/v1/public/landing', () => {
    const now = Date.now();
    return HttpResponse.json({
      banners: allBanners().filter((banner) => lifecycleOf(banner, now) === 'running').map(({ id, placement, message, linkLabel, linkUrl, tone }) => ({ id, placement, message, linkLabel, linkUrl, tone })),
      promotions: [],
    });
  }),

  /* ───────────── Facturación por negocio ───────────── */
  http.get(`${BASE}/tenants/:tenantId/billing`, async ({ request, params }) => {
    const guarded = await guard(request, 'billing:read');
    if (!isGuarded(guarded)) return guarded;
    const tenantId = String(params['tenantId']);
    if (!allTenants().some((tenant) => tenant.id === tenantId)) return notFoundFail();
    const visible = visibleTenantIds();
    if (visible !== null && !visible.includes(tenantId)) return forbiddenFail();
    return HttpResponse.json(billingOf(tenantId));
  }),

  http.post(`${BASE}/tenants/:tenantId/billing/trial-extension`, async ({ request, params }) => {
    const guarded = await guard(request, 'billing:write');
    if (!isGuarded(guarded)) return guarded;
    const key = readKey(request);
    if (key instanceof Response) return key;
    const body = await jsonBody(request);
    const reason = cleanReason(body['reason']);
    if (reason instanceof Response) return reason;
    const days = Number(body['days']);
    if (!Number.isInteger(days) || days < 1 || days > 14) return validationFail([{ field: 'days', error: 'Son de 1 a 14 días.' }]);
    const tenantId = String(params['tenantId']);
    if (!allTenants().some((tenant) => tenant.id === tenantId)) return notFoundFail();
    const current = billingOf(tenantId);
    return idempotent(guarded.account, 'trial', key, JSON.stringify([tenantId, days, reason]), () => {
      if (current.subscription.status !== 'trialing' && current.subscription.status !== 'trial_expired') return fail(409, 'trial_not_extendable', 'El negocio ya paga o canceló: no tiene una prueba que extender.');
      if (current.subscription.trialExtensions >= BILLING_MAX_EXTENSIONS) return fail(409, 'trial_not_extendable', 'Este negocio ya tuvo 3 extensiones de prueba.');
      const base = Math.max(Date.now(), Date.parse(current.subscription.trialEndsAt ?? new Date().toISOString()));
      const next = saveBilling({ ...current, subscription: { ...current.subscription, status: 'trialing', trialEndsAt: new Date(base + days * 86_400_000).toISOString(), trialExtensions: current.subscription.trialExtensions + 1 } });
      pushAudit({ actor: { accountId: guarded.account.id, role: guarded.account.role }, action: 'billing.trial_extend', summary: `Prueba extendida ${days} día(s).`, resource: { type: 'billing', id: tenantId, tenantId }, reason });
      return { status: 200, body: next };
    });
  }),

  http.put(`${BASE}/tenants/:tenantId/billing/plan`, async ({ request, params }) => {
    const guarded = await guard(request, 'billing:write');
    if (!isGuarded(guarded)) return guarded;
    const key = readKey(request);
    if (key instanceof Response) return key;
    const body = await jsonBody(request);
    const reason = cleanReason(body['reason']);
    if (reason instanceof Response) return reason;
    const plan = body['plan'] === 'business' ? 'business' : body['plan'] === 'pro' ? 'pro' : null;
    const periodDays = Number(body['periodDays']);
    if (plan === null || !Number.isInteger(periodDays) || periodDays < 1 || periodDays > 365) return validationFail([{ field: plan === null ? 'plan' : 'periodDays', error: 'Dato no válido.' }]);
    const tenantId = String(params['tenantId']);
    if (!allTenants().some((tenant) => tenant.id === tenantId)) return notFoundFail();
    const current = billingOf(tenantId);
    return idempotent(guarded.account, 'plan', key, JSON.stringify([tenantId, plan, periodDays, reason]), () => {
      if (current.subscription.status === 'active' && !current.subscription.manual && current.subscription.billingInterval !== null) return fail(409, 'subscription_managed_by_gateway', 'Este negocio paga con la pasarela: cambia su plan desde ahí, no a mano.');
      const now = Date.now();
      const next = saveBilling({
        ...current,
        subscription: { ...current.subscription, plan, status: 'active', billingInterval: 'month', trialEndsAt: null, currentPeriodEnd: new Date(now + periodDays * 86_400_000).toISOString(), subscribedAt: new Date(now).toISOString(), manual: true },
        limits: planLimits(plan),
      });
      pushAudit({ actor: { accountId: guarded.account.id, role: guarded.account.role }, action: 'billing.plan_set', summary: `Plan ${plan} asignado a mano por ${periodDays} día(s) (sin cobro).`, resource: { type: 'billing', id: tenantId, tenantId }, reason });
      return { status: 200, body: next };
    });
  }),

  http.post(`${BASE}/tenants/:tenantId/billing/grants`, async ({ request, params }) => {
    const guarded = await guard(request, 'billing:write');
    if (!isGuarded(guarded)) return guarded;
    const key = readKey(request);
    if (key instanceof Response) return key;
    const body = await jsonBody(request);
    const reason = cleanReason(body['reason']);
    if (reason instanceof Response) return reason;
    const limitKey = typeof body['limitKey'] === 'string' && body['limitKey'] in planLimits('free') ? body['limitKey'] : null;
    const extra = Number(body['extra']);
    const expiresAt = typeof body['expiresAt'] === 'string' ? new Date(body['expiresAt']) : null;
    const problems: FieldProblem[] = [];
    if (limitKey === null) problems.push({ field: 'limitKey', error: 'Límite desconocido.' });
    if (!Number.isInteger(extra) || extra < 1) problems.push({ field: 'extra', error: 'El cupo extra es un entero desde 1.' });
    if (!expiresAt || Number.isNaN(expiresAt.getTime()) || expiresAt.getTime() <= Date.now() || expiresAt.getTime() > Date.now() + 366 * 86_400_000) problems.push({ field: 'expiresAt', error: 'La fecha debe ser futura y dentro de 366 días.' });
    if (problems.length > 0 || limitKey === null || !expiresAt) return validationFail(problems);
    const tenantId = String(params['tenantId']);
    if (!allTenants().some((tenant) => tenant.id === tenantId)) return notFoundFail();
    const current = billingOf(tenantId);
    const known = (value: string): value is keyof typeof current.limits => value in current.limits;
    return idempotent(guarded.account, 'grant', key, JSON.stringify([tenantId, limitKey, extra, expiresAt.toISOString(), reason]), () => {
      if (!known(limitKey)) return notFoundFail();
      const grant = { id: `qg_${Math.random().toString(36).slice(2, 8)}`, limitKey, extra, expiresAt: expiresAt.toISOString(), reason, grantedByRole: guarded.account.role, createdAt: new Date().toISOString(), active: true };
      const next = saveBilling({ ...current, limits: { ...current.limits, [limitKey]: current.limits[limitKey] + extra }, grants: [grant, ...current.grants] });
      pushAudit({ actor: { accountId: guarded.account.id, role: guarded.account.role }, action: 'billing.quota_grant', summary: `Cupo extra: +${extra} en ${limitKey}.`, resource: { type: 'billing', id: grant.id, tenantId }, reason });
      return { status: 201, body: next };
    });
  }),

  http.post(`${BASE}/tenants/:tenantId/billing/grants/:grantId/revoke`, async ({ request, params }) => {
    const guarded = await guard(request, 'billing:write');
    if (!isGuarded(guarded)) return guarded;
    const key = readKey(request);
    if (key instanceof Response) return key;
    const reason = cleanReason((await jsonBody(request))['reason']);
    if (reason instanceof Response) return reason;
    const tenantId = String(params['tenantId']);
    if (!allTenants().some((tenant) => tenant.id === tenantId)) return notFoundFail();
    const current = billingOf(tenantId);
    const grant = current.grants.find((item) => item.id === String(params['grantId']));
    return idempotent(guarded.account, 'revoke', key, JSON.stringify([tenantId, params['grantId'], reason]), () => {
      if (!grant || !grant.active) return fail(409, 'grant_not_active', 'Ese cupo extra ya estaba retirado o vencido.');
      const next = saveBilling({ ...current, limits: { ...current.limits, [grant.limitKey]: current.limits[grant.limitKey] - grant.extra }, grants: current.grants.map((item) => (item.id === grant.id ? { ...item, active: false } : item)) });
      pushAudit({ actor: { accountId: guarded.account.id, role: guarded.account.role }, action: 'billing.quota_revoke', summary: 'Cupo extra retirado.', resource: { type: 'billing', id: grant.id, tenantId }, reason });
      return { status: 200, body: next };
    });
  }),

  /* ───────────── Auditoría ───────────── */
  http.get(`${BASE}/audit`, async ({ request }) => {
    const guarded = await guard(request, 'audit:read');
    if (!isGuarded(guarded)) return guarded;
    if (hasScenario('empty')) return HttpResponse.json({ items: [], nextCursor: null });
    const query = new URL(request.url).searchParams;
    const limit = Number(query.get('limit') ?? String(AUDIT_LIMIT));
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) return validationFail([{ field: 'limit', error: 'El límite va de 1 a 100.' }]);
    const from = query.get('from');
    const to = query.get('to');
    const rows = allAudit()
      .filter((entry) => (query.get('action') ? entry.action === query.get('action') : true))
      .filter((entry) => (query.get('tenantId') ? entry.resource.tenantId === query.get('tenantId') : true))
      .filter((entry) => (from ? Date.parse(entry.at) >= Date.parse(from) : true))
      .filter((entry) => (to ? Date.parse(entry.at) <= Date.parse(to) : true));
    const cursor = Number(query.get('cursor') ?? '0');
    const page = rows.slice(cursor, cursor + limit);
    const next = cursor + limit < rows.length ? String(cursor + limit) : null;
    return HttpResponse.json({ items: page, nextCursor: next });
  }),

  /* ───────────── Cuentas del Control Plane ───────────── */
  http.get(`${BASE}/accounts`, async ({ request }) => {
    const guarded = await guard(request, 'cprole:manage');
    return isGuarded(guarded) ? HttpResponse.json({ items: mockAccounts() }) : guarded;
  }),

  http.put(`${BASE}/accounts/:accountId/role`, async ({ request, params }) => {
    const guarded = await guard(request, 'cprole:manage');
    if (!isGuarded(guarded)) return guarded;
    const key = readKey(request);
    if (key instanceof Response) return key;
    const accountId = String(params['accountId']);
    if (accountId === guarded.account.id) return forbiddenFail();
    const body = await jsonBody(request);
    const role = cpRoleSchema.safeParse(body['role']);
    if (!role.success) return validationFail([{ field: 'role', error: `Rol desconocido. Los válidos son: ${CP_ROLES.join(', ')}.` }]);
    const extras = Array.isArray(body['extraPermissions']) ? body['extraPermissions'].flatMap((item: unknown) => { const parsed = cpPermissionSchema.safeParse(item); return parsed.success ? [parsed.data] : []; }) : [];
    const blocked = extras.filter((permission) => NON_GRANTABLE_PERMISSIONS.includes(permission) || !CP_PERMISSIONS.includes(permission));
    if (blocked.length > 0) return validationFail([{ field: 'extraPermissions', error: `No se pueden conceder de forma individual: ${blocked.join(', ')}.` }]);
    const target = mockAccounts().find((account) => account.id === accountId);
    if (!target) return notFoundFail();
    return idempotent(guarded.account, 'account-role', key, JSON.stringify([accountId, role.data, extras]), () => {
      if (target.role === 'SUPER_ADMIN' && role.data !== 'SUPER_ADMIN' && mockAccounts().filter((account) => account.role === 'SUPER_ADMIN').length <= 1) {
        return fail(409, 'last_super_admin', 'Debe quedar al menos un superadministrador activo.');
      }
      const updated = setMockAccountRole(accountId, role.data, extras);
      if (!updated) return notFoundFail();
      pushAudit({ actor: { accountId: guarded.account.id, role: guarded.account.role }, action: 'cp_account.role_set', summary: `Rol de la cuenta: ${target.role} → ${updated.role}; permisos extra: ${extras.length}.`, resource: { type: 'cp_account', id: accountId, tenantId: null }, reason: null });
      return { status: 200, body: updated };
    });
  }),
];
