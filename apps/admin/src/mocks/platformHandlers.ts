import { http, HttpResponse } from 'msw';
import { billingOf, pushAudit } from './adminDb';
import { allAudit } from './adminDb';
import {
  abuseView,
  allSandboxIds,
  clearSandboxLabel,
  sandboxStateOf,
  setSandboxState,
  addBlock,
  allPrivacy,
  allSupport,
  currentOps,
  currentPlans,
  findBlock,
  findPrivacy,
  findSupport,
  hasActiveBlock,
  hasJob,
  markJobRun,
  nextPrivacyId,
  nextSupportId,
  releaseBlockOf,
  savePrivacy,
  saveSupport,
  setPlans,
  type MockSupport,
} from './platformDb';
import { cleanReason, fail, guard, idempotent, isGuarded, jsonBody, notFoundFail, readIfMatch, readKey, validationFail, versionConflictFail, type FieldProblem } from './mockKit';
import { hasScenario } from './scenarios';
import { allTenants } from './tenantsDb';

const BASE = '*/api/v1/cp';
const MAX_LIMIT = 1_000_000_000;
const PLAN_ORDER = ['plan_free', 'plan_pro', 'plan_business'] as const;

const isMember = <T extends string>(values: readonly T[], value: unknown): value is T => typeof value === 'string' && values.some((candidate) => candidate === value);
const recordOf = (value: unknown): Record<string, unknown> => (value !== null && typeof value === 'object' && !Array.isArray(value) ? Object.fromEntries(Object.entries(value)) : {});
/** Misma ayuda que el servidor: rechaza correos, teléfonos largos y secuencias que parecen documentos. */
const looksPersonal = (text: string): boolean => /[\w.+-]+@[\w-]+\.[\w.]+/.test(text) || /\d(?:[\s.]?\d){6,}/.test(text);

/** Cuántos negocios afectaría un cambio (determinista, para que la pantalla de impacto sea repetible). */
const affectedBy = (planId: string, key: string): number => (planId.length + key.length) % 4 + 1;

export const platformHandlers = [
  /* ───────────── Planes ───────────── */
  http.get(`${BASE}/plans`, async ({ request }) => {
    const guarded = await guard(request, 'billing:read');
    return isGuarded(guarded) ? HttpResponse.json(currentPlans()) : guarded;
  }),

  http.put(`${BASE}/plans`, async ({ request }) => {
    const guarded = await guard(request, 'plans:write');
    if (!isGuarded(guarded)) return guarded;
    const key = readKey(request);
    if (key instanceof Response) return key;
    const expected = readIfMatch(request);
    if (expected instanceof Response) return expected;
    const body = await jsonBody(request);
    const reason = cleanReason(body['reason']);
    if (reason instanceof Response) return reason;
    const current = currentPlans();
    const incoming = Array.isArray(body['plans']) ? body['plans'].map(recordOf) : [];
    const problems: FieldProblem[] = [];
    const next = current.plans.map((plan) => {
      const sent = incoming.find((item) => item['planId'] === plan.planId);
      const limits = recordOf(sent?.['limits']);
      const features = recordOf(sent?.['features']);
      const nextLimits = Object.fromEntries(
        Object.keys(plan.limits).map((name) => {
          const value = Number(limits[name]);
          if (!Number.isInteger(value) || value < (name === 'seats' ? 1 : 0) || value > MAX_LIMIT) problems.push({ field: `plans.${plan.planId}.limits.${name}`, error: `Usa un entero entre ${name === 'seats' ? 1 : 0} y ${MAX_LIMIT}.` });
          return [name, value];
        }),
      );
      const nextFeatures = Object.fromEntries(Object.keys(plan.features).map((name) => [name, features[name] === true]));
      return { ...plan, limits: nextLimits, features: nextFeatures };
    });
    if (problems.length === 0) {
      const [free, pro, business] = PLAN_ORDER.map((id) => next.find((plan) => plan.planId === id));
      for (const name of Object.keys(free?.limits ?? {})) {
        if ((pro?.limits[name] ?? 0) > (business?.limits[name] ?? 0)) problems.push({ field: `plans.plan_pro.limits.${name}`, error: 'Pro no puede superar a Business.' });
        else if ((free?.limits[name] ?? 0) > (pro?.limits[name] ?? 0)) problems.push({ field: `plans.plan_free.limits.${name}`, error: 'Gratuito no puede superar a Pro.' });
      }
      for (const name of Object.keys(pro?.features ?? {})) {
        if (pro?.features[name] === true && business?.features[name] !== true) problems.push({ field: `plans.plan_business.features.${name}`, error: 'Business debe incluir toda función que tenga Pro.' });
      }
    }
    if (problems.length > 0) return validationFail(problems);
    // Impacto: un cupo que baja o una función que se apaga afecta a negocios existentes; hay que confirmarlo.
    const impacts: Array<{ planId: string; kind: 'limit' | 'feature'; key: string; from: number | boolean; to: number | boolean; affectedTenants: number }> = [];
    for (const plan of next) {
      const before = current.plans.find((item) => item.planId === plan.planId);
      for (const [name, to] of Object.entries(plan.limits)) {
        const from = before?.limits[name] ?? to;
        if (to < from) impacts.push({ planId: plan.planId, kind: 'limit', key: name, from, to, affectedTenants: affectedBy(plan.planId, name) });
      }
      for (const [name, to] of Object.entries(plan.features)) {
        const from = before?.features[name] ?? to;
        if (from && !to) impacts.push({ planId: plan.planId, kind: 'feature', key: name, from, to, affectedTenants: affectedBy(plan.planId, name) });
      }
    }
    const acknowledged = body['acknowledgeImpact'] === true;
    return idempotent(guarded.account, 'plans', key, JSON.stringify([expected, next, reason, acknowledged]), () => {
      if (hasScenario('conflict') || current.version !== expected) return versionConflictFail();
      if (impacts.length > 0 && !acknowledged) {
        return fail(409, 'plan_change_impacts_tenants', 'El cambio afecta a negocios que ya usan más que el nuevo cupo o perderían una función. Revisa el detalle y confirma para continuar.', { details: { impacts } });
      }
      const saved = { ...current, plans: next, version: current.version + 1, updatedAt: new Date().toISOString(), isDefault: false };
      setPlans(saved);
      pushAudit({ actor: { accountId: guarded.account.id, role: guarded.account.role }, action: 'plans.set', summary: 'Cupos y funciones de los planes cambiados.', resource: { type: 'plans', id: 'entitlements', tenantId: null }, reason });
      return { status: 200, body: saved };
    });
  }),

  /* ───────────── Operación ───────────── */
  http.get(`${BASE}/ops`, async ({ request }) => {
    const guarded = await guard(request, 'ops:read');
    if (!isGuarded(guarded)) return guarded;
    const ops = currentOps();
    return HttpResponse.json(hasScenario('empty') ? { ...ops, jobs: [], webhooks: { failures24h: 0, items: [] } } : ops);
  }),

  http.post(`${BASE}/ops/jobs/:name/run`, async ({ request, params }) => {
    const guarded = await guard(request, 'ops:run');
    if (!isGuarded(guarded)) return guarded;
    const key = readKey(request);
    if (key instanceof Response) return key;
    const body = await jsonBody(request);
    const reason = cleanReason(body['reason']);
    if (reason instanceof Response) return reason;
    const name = String(params['name']);
    if (!hasJob(name)) return notFoundFail();
    return idempotent(guarded.account, 'ops-run', key, JSON.stringify([name, reason]), () => {
      markJobRun(name, 'completed', 380, null);
      pushAudit({ actor: { accountId: guarded.account.id, role: guarded.account.role }, action: 'ops.job_run', summary: `Corrida manual de ${name}: completed, 380 ms.`, resource: { type: 'job', id: name, tenantId: null }, reason });
      return { status: 200, body: { name, status: 'completed', durationMs: 380, error: null } };
    });
  }),

  /* ───────────── Ficha ampliada del negocio ───────────── */
  http.get(`${BASE}/tenants/:tenantId/overview`, async ({ request, params }) => {
    const guarded = await guard(request, 'tenant:read');
    if (!isGuarded(guarded)) return guarded;
    const tenantId = String(params['tenantId']);
    if (!allTenants().some((tenant) => tenant.id === tenantId)) return notFoundFail();
    const billing = billingOf(tenantId);
    const seed = tenantId.length + Number(tenantId.replace(/\D/g, '') || 0);
    const empty = hasScenario('empty');
    const now = Date.now();
    return HttpResponse.json({
      tenantId,
      channels: empty
        ? []
        : [
            { type: 'whatsapp', status: 'connected', statusReason: null, connectedAt: new Date(now - 40 * 86_400_000).toISOString(), lastSyncAt: new Date(now - 3 * 60_000).toISOString() },
            { type: 'instagram', status: seed % 2 === 0 ? 'needs_attention' : 'connected', statusReason: seed % 2 === 0 ? 'token_expired' : null, connectedAt: new Date(now - 12 * 86_400_000).toISOString(), lastSyncAt: seed % 2 === 0 ? null : new Date(now - 20 * 60_000).toISOString() },
          ],
      store: { status: empty ? 'none' : (['published', 'draft', 'suspended'] as const)[seed % 3] ?? 'draft' },
      integrations: empty ? [] : [{ provider: 'siigo', status: seed % 3 === 0 ? 'sync_error' : 'connected', lastErrorCode: seed % 3 === 0 ? 'rate_limited' : null, lastSyncAt: new Date(now - 90 * 60_000).toISOString() }],
      usage: { limits: { ...billing.limits }, used: { ...billing.usage } },
      recentAudit: allAudit()
        .filter((entry) => entry.resource.tenantId === tenantId)
        .slice(0, 10)
        .map((entry) => ({ id: entry.id, at: entry.at, action: entry.action, summary: entry.summary })),
    });
  }),

  /* ───────────── Privacidad ───────────── */
  http.get(`${BASE}/privacy`, async ({ request }) => {
    const guarded = await guard(request, 'privacy:read');
    if (!isGuarded(guarded)) return guarded;
    const status = new URL(request.url).searchParams.get('status');
    const items = hasScenario('empty') ? [] : allPrivacy().filter((item) => status === null || item.status === status);
    return HttpResponse.json({ items });
  }),

  http.post(`${BASE}/privacy`, async ({ request }) => {
    const guarded = await guard(request, 'privacy:write');
    if (!isGuarded(guarded)) return guarded;
    const key = readKey(request);
    if (key instanceof Response) return key;
    const body = await jsonBody(request);
    const reference = typeof body['reference'] === 'string' ? body['reference'].trim() : '';
    const tenant = allTenants().find((item) => item.id === body['tenantId']);
    const problems: FieldProblem[] = [];
    if (reference.length < 3 || reference.length > 120) problems.push({ field: 'reference', error: 'La referencia tiene de 3 a 120 caracteres.' });
    else if (looksPersonal(reference)) problems.push({ field: 'reference', error: 'Escribe solo un número de caso o referencia interna, sin correos, teléfonos ni documentos.' });
    if (!isMember(['erasure', 'export'] as const, body['kind'])) problems.push({ field: 'kind', error: 'Elige el tipo de solicitud.' });
    if (!isMember(['email', 'support', 'panel'] as const, body['channel'])) problems.push({ field: 'channel', error: 'Elige el canal.' });
    if (problems.length > 0) return validationFail(problems);
    if (!tenant) return notFoundFail();
    const kind = body['kind'] === 'export' ? 'export' : 'erasure';
    const channel = body['channel'] === 'support' ? 'support' : body['channel'] === 'panel' ? 'panel' : 'email';
    return idempotent(guarded.account, 'privacy-create', key, JSON.stringify([tenant.id, kind, channel, reference]), () => {
      const now = Date.now();
      const created = savePrivacy({
        id: nextPrivacyId(),
        tenantId: tenant.id,
        tenantName: tenant.name,
        kind,
        status: 'pending',
        channel,
        reference,
        receivedAt: new Date(now).toISOString(),
        // Mock: 15 días hábiles ≈ 21 días corridos (el servidor calcula el plazo real con el calendario de festivos).
        dueAt: new Date(now + 21 * 86_400_000).toISOString(),
        overdue: false,
        attendedAt: null,
        attendedByRole: null,
        outcome: null,
        evidence: null,
      });
      pushAudit({ actor: { accountId: guarded.account.id, role: guarded.account.role }, action: 'privacy.create', summary: 'Solicitud de privacidad registrada.', resource: { type: 'privacy_request', id: created.id, tenantId: tenant.id }, reason: null });
      return { status: 201, body: created };
    });
  }),

  http.post(`${BASE}/privacy/:id/attend`, async ({ request, params }) => {
    const guarded = await guard(request, 'privacy:write');
    if (!isGuarded(guarded)) return guarded;
    const key = readKey(request);
    if (key instanceof Response) return key;
    const body = await jsonBody(request);
    const evidence = typeof body['evidence'] === 'string' ? body['evidence'].trim() : '';
    const found = findPrivacy(String(params['id']));
    if (!found) return notFoundFail();
    if (evidence.length < 10 || evidence.length > 500) return validationFail([{ field: 'evidence', error: 'La evidencia tiene de 10 a 500 caracteres.' }]);
    if (looksPersonal(evidence)) return validationFail([{ field: 'evidence', error: 'Describe lo que se hizo sin correos, teléfonos ni documentos de personas.' }]);
    if (!isMember(['done', 'rejected'] as const, body['outcome'])) return validationFail([{ field: 'outcome', error: 'Elige el resultado.' }]);
    const outcome = body['outcome'] === 'rejected' ? 'rejected' : 'done';
    return idempotent(guarded.account, 'privacy-attend', key, JSON.stringify([found.id, outcome, evidence]), () => {
      if (found.status !== 'pending') return fail(409, 'request_already_closed', 'Esa solicitud ya estaba cerrada. Recarga la lista.');
      const closed = savePrivacy({ ...found, status: outcome, outcome, overdue: false, attendedAt: new Date().toISOString(), attendedByRole: guarded.account.role, evidence });
      pushAudit({ actor: { accountId: guarded.account.id, role: guarded.account.role }, action: 'privacy.attend', summary: `Solicitud de privacidad ${outcome === 'done' ? 'atendida' : 'rechazada'}.`, resource: { type: 'privacy_request', id: found.id, tenantId: found.tenantId }, reason: evidence });
      return { status: 200, body: closed };
    });
  }),

  /* ───────────── Soporte ───────────── */
  http.get(`${BASE}/support`, async ({ request }) => {
    const guarded = await guard(request, 'support:read');
    if (!isGuarded(guarded)) return guarded;
    const status = new URL(request.url).searchParams.get('status');
    return HttpResponse.json({ items: hasScenario('empty') ? [] : allSupport().filter((item) => status === null || item.status === status) });
  }),

  http.post(`${BASE}/support`, async ({ request }) => {
    const guarded = await guard(request, 'support:write');
    if (!isGuarded(guarded)) return guarded;
    const key = readKey(request);
    if (key instanceof Response) return key;
    const body = await jsonBody(request);
    const subject = typeof body['subject'] === 'string' ? body['subject'].trim() : '';
    const summary = typeof body['summary'] === 'string' ? body['summary'].trim() : '';
    const problems: FieldProblem[] = [];
    if (subject.length < 3 || subject.length > 120) problems.push({ field: 'subject', error: 'El asunto tiene de 3 a 120 caracteres.' });
    if (summary.length < 10 || summary.length > 1000) problems.push({ field: 'summary', error: 'El resumen tiene de 10 a 1000 caracteres.' });
    else if (looksPersonal(subject) || looksPersonal(summary)) problems.push({ field: 'summary', error: 'No escribas correos, teléfonos ni documentos de personas: usa una referencia del caso.' });
    if (!isMember(['petition', 'complaint', 'claim', 'suggestion', 'support'] as const, body['kind'])) problems.push({ field: 'kind', error: 'Elige el tipo.' });
    if (!isMember(['low', 'normal', 'high'] as const, body['priority'])) problems.push({ field: 'priority', error: 'Elige la prioridad.' });
    if (problems.length > 0) return validationFail(problems);
    const tenant = typeof body['tenantId'] === 'string' ? allTenants().find((item) => item.id === body['tenantId']) : undefined;
    if (typeof body['tenantId'] === 'string' && !tenant) return notFoundFail();
    const kind = isMember(['petition', 'complaint', 'claim', 'suggestion', 'support'] as const, body['kind']) ? body['kind'] : 'support';
    const priority = body['priority'] === 'low' || body['priority'] === 'high' ? body['priority'] : 'normal';
    return idempotent(guarded.account, 'support-create', key, JSON.stringify([tenant?.id ?? null, kind, subject, summary, priority]), () => {
      const now = new Date().toISOString();
      const created = saveSupport({ id: nextSupportId(), tenantId: tenant?.id ?? null, tenantName: tenant?.name ?? null, kind, subject, summary, priority, status: 'open', assigneeId: null, assigneeLabel: null, resolution: null, createdAt: now, updatedAt: now, version: 1 });
      pushAudit({ actor: { accountId: guarded.account.id, role: guarded.account.role }, action: 'support.create', summary: 'Solicitud de soporte registrada.', resource: { type: 'support_ticket', id: created.id, tenantId: tenant?.id ?? null }, reason: null });
      return { status: 201, body: created };
    });
  }),

  http.patch(`${BASE}/support/:id`, async ({ request, params }) => {
    const guarded = await guard(request, 'support:write');
    if (!isGuarded(guarded)) return guarded;
    const key = readKey(request);
    if (key instanceof Response) return key;
    const expected = readIfMatch(request);
    if (expected instanceof Response) return expected;
    const body = await jsonBody(request);
    const found = findSupport(String(params['id']));
    if (!found) return notFoundFail();
    if (!isMember(['open', 'in_progress', 'waiting', 'resolved'] as const, body['status'])) return validationFail([{ field: 'status', error: 'Elige el estado.' }]);
    const status: MockSupport['status'] = body['status'] === 'in_progress' || body['status'] === 'waiting' || body['status'] === 'resolved' ? body['status'] : 'open';
    const resolution = typeof body['resolution'] === 'string' ? body['resolution'].trim() : '';
    if (status === 'resolved' && (resolution.length < 10 || resolution.length > 500)) return validationFail([{ field: 'resolution', error: 'Para resolver escribe una nota de 10 a 500 caracteres.' }]);
    if (status === 'resolved' && looksPersonal(resolution)) return validationFail([{ field: 'resolution', error: 'La nota no puede incluir correos, teléfonos ni documentos de personas.' }]);
    return idempotent(guarded.account, 'support-update', key, JSON.stringify([found.id, expected, body]), () => {
      if (hasScenario('conflict') || found.version !== expected) return versionConflictFail();
      const assignToMe = body['assignToMe'];
      const assignee = assignToMe === undefined ? { id: found.assigneeId, label: found.assigneeLabel } : assignToMe === true ? { id: guarded.account.id, label: guarded.account.fullName } : { id: null, label: null };
      const saved = saveSupport({ ...found, status, assigneeId: assignee.id, assigneeLabel: assignee.label, resolution: status === 'resolved' ? resolution : null, version: found.version + 1, updatedAt: new Date().toISOString() });
      pushAudit({ actor: { accountId: guarded.account.id, role: guarded.account.role }, action: 'support.update', summary: `Solicitud ${found.status} → ${status}.`, resource: { type: 'support_ticket', id: found.id, tenantId: found.tenantId }, reason: null });
      return { status: 200, body: saved };
    });
  }),

  /* ───────────── Negocios de pruebas ───────────── */
  http.get(`${BASE}/sandbox/tenants`, async ({ request }) => {
    const guarded = await guard(request, 'sandbox:use');
    if (!isGuarded(guarded)) return guarded;
    const items = hasScenario('empty') ? [] : allTenants().filter((tenant) => allSandboxIds().includes(tenant.id)).map((tenant) => ({ tenantId: tenant.id, name: tenant.name, sandbox: true, state: sandboxStateOf(tenant.id) ?? 'trial' }));
    return HttpResponse.json({ items });
  }),

  http.put(`${BASE}/sandbox/tenants/:tenantId`, async ({ request, params }) => {
    const guarded = await guard(request, 'sandbox:manage');
    if (!isGuarded(guarded)) return guarded;
    const key = readKey(request);
    if (key instanceof Response) return key;
    const body = await jsonBody(request);
    const reason = cleanReason(body['reason']);
    if (reason instanceof Response) return reason;
    const tenant = allTenants().find((item) => item.id === params['tenantId']);
    if (!tenant) return notFoundFail();
    const label = body['sandbox'] === true;
    return idempotent(guarded.account, 'sandbox-label', key, JSON.stringify([tenant.id, label, reason]), () => {
      if (label) setSandboxState(tenant.id, sandboxStateOf(tenant.id) ?? 'trial');
      else clearSandboxLabel(tenant.id);
      pushAudit({ actor: { accountId: guarded.account.id, role: guarded.account.role }, action: label ? 'sandbox.tenant_label' : 'sandbox.tenant_unlabel', summary: label ? 'Negocio etiquetado como de pruebas.' : 'Negocio liberado de la etiqueta de pruebas.', resource: { type: 'tenant', id: tenant.id, tenantId: tenant.id }, reason });
      return { status: 200, body: { tenantId: tenant.id, name: tenant.name, sandbox: label, state: sandboxStateOf(tenant.id) ?? 'trial' } };
    });
  }),

  http.post(`${BASE}/sandbox/tenants/:tenantId/state`, async ({ request, params }) => {
    const guarded = await guard(request, 'sandbox:use');
    if (!isGuarded(guarded)) return guarded;
    const key = readKey(request);
    if (key instanceof Response) return key;
    const body = await jsonBody(request);
    const reason = cleanReason(body['reason']);
    if (reason instanceof Response) return reason;
    const states = ['trial', 'trial_expired', 'active', 'past_due', 'canceled'] as const;
    if (!isMember(states, body['state'])) return validationFail([{ field: 'state', error: 'Elige un estado válido.' }]);
    const state = states.find((candidate) => candidate === body['state']) ?? 'trial';
    const tenant = allTenants().find((item) => item.id === params['tenantId']);
    if (!tenant) return notFoundFail();
    return idempotent(guarded.account, 'sandbox-state', key, JSON.stringify([tenant.id, state, reason]), () => {
      if (sandboxStateOf(tenant.id) === undefined) return fail(409, 'not_sandbox_tenant', 'Ese negocio no está etiquetado como de pruebas.');
      setSandboxState(tenant.id, state);
      pushAudit({ actor: { accountId: guarded.account.id, role: guarded.account.role }, action: 'sandbox.tenant_state', summary: `Estado de la suscripción de pruebas forzado a ${state}.`, resource: { type: 'tenant', id: tenant.id, tenantId: tenant.id }, reason });
      return { status: 200, body: { tenantId: tenant.id, name: tenant.name, sandbox: true, state } };
    });
  }),

  http.post(`${BASE}/sandbox/tenants/:tenantId/reset`, async ({ request, params }) => {
    const guarded = await guard(request, 'sandbox:use');
    if (!isGuarded(guarded)) return guarded;
    const key = readKey(request);
    if (key instanceof Response) return key;
    const body = await jsonBody(request);
    const reason = cleanReason(body['reason']);
    if (reason instanceof Response) return reason;
    const tenant = allTenants().find((item) => item.id === params['tenantId']);
    if (!tenant) return notFoundFail();
    return idempotent(guarded.account, 'sandbox-reset', key, JSON.stringify([tenant.id, reason]), () => {
      if (sandboxStateOf(tenant.id) === undefined) return fail(409, 'not_sandbox_tenant', 'Ese negocio no está etiquetado como de pruebas.');
      setSandboxState(tenant.id, 'trial');
      pushAudit({ actor: { accountId: guarded.account.id, role: guarded.account.role }, action: 'sandbox.tenant_reset', summary: 'Negocio de pruebas restablecido a una prueba nueva, sin cupos extra.', resource: { type: 'tenant', id: tenant.id, tenantId: tenant.id }, reason });
      return { status: 200, body: { tenantId: tenant.id, name: tenant.name, sandbox: true, state: 'trial' } };
    });
  }),

  /* ───────────── Abuso ───────────── */
  http.get(`${BASE}/abuse`, async ({ request }) => {
    const guarded = await guard(request, 'abuse:read');
    if (!isGuarded(guarded)) return guarded;
    const view = abuseView();
    return HttpResponse.json({ windowHours: 24, thresholds: { rateLimited: 5, authFailures: 8 }, subjects: hasScenario('empty') ? [] : view.subjects, blocks: view.blocks });
  }),

  http.post(`${BASE}/abuse/blocks`, async ({ request }) => {
    const guarded = await guard(request, 'abuse:block');
    if (!isGuarded(guarded)) return guarded;
    const key = readKey(request);
    if (key instanceof Response) return key;
    const body = await jsonBody(request);
    const reason = cleanReason(body['reason']);
    if (reason instanceof Response) return reason;
    const subjectId = typeof body['subjectId'] === 'string' ? body['subjectId'] : '';
    const minutes = Number(body['minutes']);
    const problems: FieldProblem[] = [];
    if (!/^[a-f0-9]{24}$/.test(subjectId)) problems.push({ field: 'subjectId', error: 'Origen no válido.' });
    if (!Number.isInteger(minutes) || minutes < 5 || minutes > 10_080) problems.push({ field: 'minutes', error: 'El bloqueo dura de 5 minutos a 7 días.' });
    if (problems.length > 0) return validationFail(problems);
    return idempotent(guarded.account, 'abuse-block', key, JSON.stringify([subjectId, minutes, reason]), () => {
      if (hasActiveBlock(subjectId)) return fail(409, 'abuse_block_exists', 'Ese origen ya tiene un bloqueo vigente.');
      const block = addBlock(subjectId, minutes, reason);
      pushAudit({ actor: { accountId: guarded.account.id, role: guarded.account.role }, action: 'abuse.block', summary: `Origen ${subjectId.slice(0, 8)}… bloqueado ${minutes} minutos.`, resource: { type: 'abuse_block', id: block.id, tenantId: null }, reason });
      return { status: 201, body: block };
    });
  }),

  http.post(`${BASE}/abuse/blocks/:id/release`, async ({ request, params }) => {
    const guarded = await guard(request, 'abuse:block');
    if (!isGuarded(guarded)) return guarded;
    const key = readKey(request);
    if (key instanceof Response) return key;
    const body = await jsonBody(request);
    const reason = cleanReason(body['reason']);
    if (reason instanceof Response) return reason;
    const id = String(params['id']);
    if (!findBlock(id)) return notFoundFail();
    return idempotent(guarded.account, 'abuse-release', key, JSON.stringify([id, reason]), () => {
      const released = releaseBlockOf(id);
      if (!released) return fail(409, 'abuse_block_not_active', 'Ese bloqueo ya había vencido o estaba liberado.');
      pushAudit({ actor: { accountId: guarded.account.id, role: guarded.account.role }, action: 'abuse.release', summary: 'Bloqueo liberado antes de vencer.', resource: { type: 'abuse_block', id, tenantId: null }, reason });
      return { status: 200, body: released };
    });
  }),
];
