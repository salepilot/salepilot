import { http, HttpResponse } from 'msw';
import { z } from 'zod';
import { db } from './db';
import { buildMetricsSummary, parseRange } from './metrics';
import { MOCK_TENANT_ID, MOCK_TENANT_NAME } from './fixtures/jugueteria/constants';
import { billingInvoicesFixture } from './fixtures/billing';
import { validateContactsCsv, validateOrdersCsv, type ImportValidation } from './importValidation';
import { getDevState, getServerTime } from './devState';
import { scenarioMiddleware } from './scenarios';
import { storeAvailabilityMiddleware } from './storeAvailability';
import { storeHandlers } from './storeHandlers';
import { panelBookingHandlers } from './bookings/panelBookingHandlers';
import { storeBookingHandlers } from './bookings/storeBookingHandlers';
import { catalogHandlers } from './catalogHandlers';
import { storePaymentsHandlers, storeSettingsHandlers } from './storeSettingsHandlers';
import { ordersHandlers } from './ordersHandlers';
import { paymentRefundsHandlers } from './paymentRefundsHandlers';
import { channelsHandlers } from './channelsHandlers';
import { contactsTeamHandlers } from './contactsTeamHandlers';
import { conversationsHandlers } from './conversationsHandlers';
import { opportunitiesHandlers } from './opportunitiesHandlers';
import { botSimulatorHandlers } from './botSimulatorHandlers';
import { botStatusHandlers } from './botStatusHandlers';
import { botDraftHandlers } from './botDraftHandlers';
import { authHandlers, completeMockAccess, getMockAuthUser, resolveMockRole, resetTenantMock, setMockAuthUser } from './authHandlers';

const TRANSFER_ENTITIES = ['catalog_products', 'orders', 'contacts'] as const;
const checkoutRequestSchema = z.object({
  planId: z.enum(['plan_pro', 'plan_business']),
  interval: z.enum(['month', 'year']).optional(),
});

/** Cambios pendientes de cada importación validada; se aplican solo al confirmar. */
const pendingImports = new Map<string, () => number>();

/** El catálogo conserva una validación simple: cada fila necesita al menos dos columnas. */
const validateCatalogCsv = (text: string): ImportValidation => {
  const rows = text.split(/\r?\n/).filter((line) => line.trim() !== '').slice(1);
  const errors = rows.flatMap((line, index) => (line.split(',').length < 2 ? [{ row: index + 2, message: 'Faltan columnas.' }] : []));
  return { totalRows: rows.length, validRows: rows.length - errors.length, skippedRows: 0, errors, warnings: [], apply: () => rows.length - errors.length };
};

/** Lee los campos de un multipart/form-data como texto (el archivo CSV llega como texto en su campo). */
const readMultipartFields = async (request: Request): Promise<Record<string, string>> => {
  const boundary = /boundary=([^;]+)/.exec(request.headers.get('content-type') ?? '')?.[1];
  const fields: Record<string, string> = {};
  if (!boundary) return fields;
  for (const part of (await request.text()).split(`--${boundary}`)) {
    const separator = part.indexOf('\r\n\r\n');
    const name = /name="([^"]+)"/.exec(part.slice(0, separator))?.[1];
    if (separator === -1 || !name) continue;
    fields[name] = part.slice(separator + 4).replace(/\r\n$/, '');
  }
  return fields;
};

export const handlers = [
  scenarioMiddleware,
  storeAvailabilityMiddleware,
  ...storeHandlers,
  ...storeBookingHandlers,
  ...panelBookingHandlers,
  ...catalogHandlers,
  ...storePaymentsHandlers,
  ...storeSettingsHandlers,
  ...paymentRefundsHandlers,
  ...ordersHandlers,
  ...channelsHandlers,
  ...contactsTeamHandlers,
  ...conversationsHandlers,
  ...opportunitiesHandlers,
  ...botSimulatorHandlers,
  ...botStatusHandlers,
  ...botDraftHandlers,
  ...authHandlers,

  // 1. POST /auth/login
  http.post('/api/v1/auth/login', async ({ request }) => {
    const body = (await request.json().catch(() => ({}))) as { email?: string; password?: string };
    if (!body?.email || !body?.password) {
      return HttpResponse.json({ code: 'validation_error', message: 'Credenciales incompletas', requestId: 'req_422' }, { status: 422 });
    }
    const user = {
      id: 'usr_12345',
      email: body.email,
      fullName: 'Carlos Mendoza',
      role: resolveMockRole('owner'),
      tenantId: MOCK_TENANT_ID,
      companyName: MOCK_TENANT_NAME,
    };
    return completeMockAccess(user, { accessToken: 'mock_jwt_token_abc123', user });
  }),

  // Avisos y promociones de la landing (los fija el Control Plane).
  http.get('/api/v1/public/landing', () =>
    HttpResponse.json({
      banners: [{ id: 'ban_mock', placement: 'top_bar', message: 'Conversaciones, catálogo y pedidos en un solo flujo.', linkLabel: null, linkUrl: null, tone: 'promo' }],
      promotions: [],
    }),
  ),

  // 7. POST /auth/refresh
  http.post('/api/v1/auth/refresh', () => {
    if (!getMockAuthUser()) {
      return HttpResponse.json(
        { code: 'unauthenticated', message: 'No hay una sesión activa.', requestId: 'req_unauthenticated' },
        { status: 401 },
      );
    }
    return HttpResponse.json({ accessToken: 'mock_jwt_token_refreshed_789' });
  }),

  // 8. POST /auth/logout
  http.post('/api/v1/auth/logout', () => {
    setMockAuthUser(null);
    resetTenantMock();
    return HttpResponse.json({ message: 'Sesión cerrada correctamente.' });
  }),

  // 21. GET /bot-config
  http.get('/api/v1/bot-config', () => {
    return HttpResponse.json(db.botConfig);
  }),

  // 22. PUT /bot-config: control optimista con If-Match (`v3`, `"v3"` o 3).
  http.put('/api/v1/bot-config', async ({ request }) => {
    const body = (await request.json().catch(() => ({}))) as Partial<typeof db.botConfig>;
    const currentVersion = Number(db.botConfig.version ?? 1);
    const ifMatch = request.headers.get('If-Match');
    const expectedVersion = ifMatch ? Number(/"?v?(\d+)"?/.exec(ifMatch.trim())?.[1]) : Number.NaN;

    if (Number.isFinite(expectedVersion) && expectedVersion !== currentVersion) {
      return HttpResponse.json(
        {
          code: 'version_conflict',
          message: 'Otra persona guardó la configuración antes. Carga la versión más reciente.',
          details: { currentVersion },
          requestId: 'req_bot_conflict_409',
        },
        { status: 409 },
      );
    }

    const version = currentVersion + 1;
    const etag = `v${version}`;
    const nextConfig: typeof db.botConfig = {
      ...db.botConfig,
      ...body,
      version,
      etag,
      updatedAt: new Date().toISOString(),
    };
    db.botConfig = nextConfig;
    // El guardado clásico escribe lo publicado: el borrador vuelve a coincidir con ello.
    db.botDraft = null;
    return HttpResponse.json(db.botConfig, { headers: { ETag: `"${etag}"` } });
  }),

  // 31. GET /metrics/summary: se calcula sobre los pedidos y conversaciones del mock
  http.get('/api/v1/metrics/summary', ({ request }) => {
    const range = parseRange(new URL(request.url).searchParams.get('range'));
    return HttpResponse.json(
      buildMetricsSummary({ orders: db.orders, conversations: db.conversations, messages: db.conversationMessages, range }),
    );
  }),

  // 32. GET /billing/plans
  http.get('/api/v1/billing/plans', () => {
    return HttpResponse.json({ items: db.billingPlans, nextCursor: null });
  }),

  // 33. GET /billing/subscription
  http.get('/api/v1/billing/subscription', () => {
    const state = getDevState();
    return HttpResponse.json({
      ...db.billingSubscription,
      status: state.subscriptionStatus,
      ...(state.subscriptionStatus === 'canceled'
        ? { currentPeriodEnd: new Date(Date.now() + state.serverTimeOffsetMs + state.canceledDaysLeft * 86400000).toISOString(), cancelAtPeriodEnd: true }
        : {}),
      serverTime: getServerTime(),
    });
  }),

  // 34. GET /billing/entitlements
  http.get('/api/v1/billing/entitlements', () => {
    const { usagePercentage } = getDevState();
    const { limits } = db.billingEntitlements;
    return HttpResponse.json({
      ...db.billingEntitlements,
      usageResetsAt: new Date(Date.now() + 9 * 86400000).toISOString(),
      usage: {
        messages_month: Math.round((limits.messages_month * usagePercentage) / 100),
        // Uso real de la base simulada, sin tope: si supera el límite del plan, el panel lo muestra tal cual.
        channels: db.channels.length,
        seats: db.team.filter((member) => member.status === 'active').length,
        connectors: db.integrations.filter((integration) => integration.status === 'connected').length,
        ai_tokens: Math.round((limits.ai_tokens * usagePercentage) / 100),
      },
    });
  }),

  // 35. GET /billing/usage
  http.get('/api/v1/billing/usage', () => {
    const { usagePercentage } = getDevState();
    const monthTotal = Math.round((db.billingEntitlements.limits.messages_month * usagePercentage) / 100);
    // Reparte el consumo del mes en 7 días para el historial.
    const weights = [3, 4, 5, 4, 6, 7, 5];
    const weightSum = weights.reduce((total, weight) => total + weight, 0);
    const items = weights.map((weight, index) => ({
      date: new Date(Date.now() - (weights.length - 1 - index) * 86400000).toISOString().slice(0, 10),
      metric: 'messages_month',
      count: Math.round((monthTotal * weight) / weightSum),
    }));
    return HttpResponse.json({ items, nextCursor: null });
  }),

  // 37. POST /billing/checkout-sessions
  http.post('/api/v1/billing/checkout-sessions', async ({ request }) => {
    const parsed = checkoutRequestSchema.safeParse(await request.json());
    if (!parsed.success) return HttpResponse.json({ code: 'validation_failed', message: 'El plan de pago no es válido.', requestId: 'req_mock_billing' }, { status: 422 });
    const plan = db.billingPlans.find((item) => item.id === parsed.data.planId);
    if (!plan) return HttpResponse.json({ code: 'validation_failed', message: 'El plan de pago no existe.', requestId: 'req_mock_billing' }, { status: 422 });
    return HttpResponse.json({
      url: 'https://checkout.wompi.co/session_test_123',
      amountCop: parsed.data.interval === 'year' ? plan.priceCopYear : plan.priceCopMonth,
    });
  }),

  // GET /billing/invoices
  // El plan Gratuito (y su prueba) no genera cobros: las facturas de ejemplo son de un plan de pago.
  http.get('/api/v1/billing/invoices', () =>
    HttpResponse.json(db.billingSubscription.plan === 'free' ? { items: [], nextCursor: null } : billingInvoicesFixture),
  ),

  // POST /billing/subscription/change-plan: la subida rige ya; la bajada, al final del periodo.
  http.post('/api/v1/billing/subscription/change-plan', async ({ request }) => {
    const body = (await request.json()) as { planId?: string };
    const target = body.planId === 'plan_business' ? 'business' : 'pro';
    const periodEnd = new Date(Date.now() + 9 * 86400000).toISOString();
    if (target === 'pro' && db.billingSubscription.plan === 'business') {
      db.billingSubscription = { ...db.billingSubscription, pendingPlan: 'pro', pendingChangeAt: periodEnd };
      return HttpResponse.json({ mode: 'period_end', effectiveAt: periodEnd, checkoutUrl: null, amountCop: null });
    }
    db.billingSubscription = { ...db.billingSubscription, plan: target, pendingPlan: null, pendingChangeAt: null };
    return HttpResponse.json({ mode: 'immediate', effectiveAt: new Date().toISOString(), checkoutUrl: null, amountCop: null });
  }),

  // POST /exports: sin exportación tras vencer la prueba (decisión 2026-10-29).
  http.post('/api/v1/exports', async ({ request }) => {
    if (getDevState().subscriptionStatus === 'trial_expired') {
      return HttpResponse.json(
        { code: 'trial_expired', message: 'Tu periodo de prueba terminó. Elige un plan para exportar tus datos.', requestId: 'req_export_trial' },
        { status: 402 },
      );
    }
    const body = (await request.json()) as { entity: 'catalog_products' | 'orders' | 'contacts' };
    const id = `exp_${db.exportJobs.length + 1}`;
    const job = {
      id,
      entity: body.entity,
      status: 'ready' as const,
      rowCount: 120,
      createdAt: new Date().toISOString(),
      downloadUrl: `https://files.salepilot.co/exports/${id}.csv?sig=mock`,
      expiresAt: new Date(Date.now() + 24 * 3600000).toISOString(),
    };
    db.exportJobs = [job, ...db.exportJobs];
    return HttpResponse.json(job, { status: 202 });
  }),

  http.get('/api/v1/exports', () => HttpResponse.json({ items: db.exportJobs, nextCursor: null })),

  http.get('/api/v1/exports/:id', ({ params }) => {
    const job = db.exportJobs.find((item) => item.id === params.id);
    return job ? HttpResponse.json(job) : HttpResponse.json({ code: 'not_found', message: 'No existe o ya se borró.', requestId: 'req_export_404' }, { status: 404 });
  }),

  // POST /imports: validación en seco; no cambia datos hasta confirmar.
  http.post('/api/v1/imports', async ({ request }) => {
    const form = await readMultipartFields(request);
    const entity = TRANSFER_ENTITIES.find((item) => item === form.entity);
    if (form.file === undefined || !entity) {
      return HttpResponse.json({ code: 'validation_error', message: 'Archivo o entidad no válidos.', requestId: 'req_import_422' }, { status: 422 });
    }
    if (entity === 'contacts' && form.authorizationConfirmed !== 'true') {
      return HttpResponse.json(
        { code: 'authorization_required', message: 'Confirma que tienes la autorización de las personas para importar sus datos.', requestId: 'req_import_authorization' },
        { status: 422 },
      );
    }
    const dataRows = form.file.split(/\r?\n/).filter((line) => line.trim() !== '').length - 1;
    const limit = db.billingEntitlements.limits.import_rows_per_job ?? 0;
    if (dataRows > limit) {
      return HttpResponse.json(
        { code: 'plan_limit_reached', message: 'El archivo supera las filas permitidas por tu plan.', details: { metric: 'import_rows_per_job', currentUsage: dataRows, planLimit: limit }, requestId: 'req_import_402' },
        { status: 402 },
      );
    }
    const validation =
      entity === 'contacts'
        ? validateContactsCsv(form.file)
        : entity === 'orders'
          ? validateOrdersCsv(form.file)
          : validateCatalogCsv(form.file);
    const id = `imp_${db.importJobs.length + 1}`;
    pendingImports.set(id, validation.apply);
    const job = {
      id,
      entity,
      status: validation.errors.length > 0 ? ('invalid' as const) : ('ready' as const),
      createdAt: new Date().toISOString(),
      totalRows: validation.totalRows,
      validRows: validation.validRows,
      invalidRows: validation.errors.length,
      skippedRows: validation.skippedRows,
      appliedRows: null,
      errors: validation.errors.slice(0, 50),
      warnings: validation.warnings.slice(0, 50),
      errorReportUrl: validation.errors.length > 0 ? `https://files.salepilot.co/imports/${id}-errores.csv?sig=mock` : null,
    };
    db.importJobs = [job, ...db.importJobs];
    return HttpResponse.json(job, { status: 202 });
  }),

  http.get('/api/v1/imports', () => HttpResponse.json({ items: db.importJobs, nextCursor: null })),

  http.get('/api/v1/imports/:id', ({ params }) => {
    const job = db.importJobs.find((item) => item.id === params.id);
    return job ? HttpResponse.json(job) : HttpResponse.json({ code: 'not_found', message: 'No existe.', requestId: 'req_import_404' }, { status: 404 });
  }),

  http.post('/api/v1/imports/:id/confirm', ({ params }) => {
    const job = db.importJobs.find((item) => item.id === params.id);
    if (!job || job.status !== 'ready') {
      return HttpResponse.json({ code: 'conflict', message: 'El trabajo no está listo para confirmarse o ya se aplicó.', requestId: 'req_import_409' }, { status: 409 });
    }
    const appliedRows = pendingImports.get(job.id)?.() ?? job.validRows;
    pendingImports.delete(job.id);
    const applied = { ...job, status: 'completed' as const, appliedRows };
    db.importJobs = db.importJobs.map((item) => (item.id === job.id ? applied : item));
    return HttpResponse.json(applied, { status: 202 });
  }),

  // 39. POST /billing/subscription/cancel
  http.post('/api/v1/billing/subscription/cancel', () => {
    db.billingSubscription = { ...db.billingSubscription, cancelAtPeriodEnd: true };
    return HttpResponse.json({ message: 'Suscripción programada para cancelación al término del periodo.' });
  }),

  // 40. POST /billing/subscription/reactivate
  http.post('/api/v1/billing/subscription/reactivate', () => {
    db.billingSubscription = { ...db.billingSubscription, cancelAtPeriodEnd: false };
    return HttpResponse.json({ message: 'Suscripción reactivada con éxito.' });
  }),

  // 41. GET /onboarding/progress
  http.get('/api/v1/onboarding/progress', () => {
    // Bandera del panel de desarrollo: responde todo completo sin tocar los pasos guardados en la base simulada.
    if (getDevState().setupGuideCompleted) {
      const completedAt = getServerTime();
      return HttpResponse.json({
        steps: db.onboardingProgress.steps.map((step) => ({ ...step, completed: true, completedAt: step.completedAt ?? completedAt })),
        percentage: 100,
        isCompleted: true,
      });
    }
    // Pasos que se deducen de los datos reales de la base simulada (canal, catálogo, equipo y conversaciones);
    // los que dependen de una acción de la persona (configurar y probar el bot) se guardan con PATCH.
    const derived: Record<string, boolean> = {
      connect_channel: db.channels.some((channel) => channel.status === 'connected'),
      sync_catalog: db.products.length > 0,
      invite_team: db.team.length > 1 || db.teamInvitations.length > 0,
      first_conversation: db.conversations.length > 0,
    };
    const steps = db.onboardingProgress.steps.map((step) =>
      derived[step.id] && !step.completed ? { ...step, completed: true, completedAt: step.completedAt ?? getServerTime() } : step,
    );
    const completedCount = steps.filter((step) => step.completed).length;
    return HttpResponse.json({
      steps,
      percentage: Math.round((completedCount / steps.length) * 100),
      isCompleted: completedCount === steps.length,
    });
  }),

  // 42. PATCH /onboarding/steps/{id}
  http.patch('/api/v1/onboarding/steps/:id', async ({ params, request }) => {
    const body = (await request.json().catch(() => ({}))) as { completed?: boolean };
    const step = db.onboardingProgress.steps.find((s) => s.id === params.id);
    if (step) {
      step.completed = Boolean(body?.completed);
      step.completedAt = step.completed ? new Date().toISOString() : null;
    }
    const completedCount = db.onboardingProgress.steps.filter((s) => s.completed).length;
    db.onboardingProgress.percentage = Math.round((completedCount / db.onboardingProgress.steps.length) * 100);
    db.onboardingProgress.isCompleted = completedCount === db.onboardingProgress.steps.length;

    return HttpResponse.json({
      id: String(params.id),
      completed: Boolean(body?.completed),
      completedAt: step?.completedAt || null,
    });
  }),

  // 61. POST /store/assistant/handoff
  http.post('/api/v1/store/assistant/handoff', () => {
    return HttpResponse.json({
      conversationToken: 'conv_tok_abc_handoff_123',
      status: 'handed_off',
      message: 'Conversación transferida exitosamente a un asesor humano.',
    });
  }),

  // 62. GET /store/assistant/conversations/{id}/events
  http.get('/api/v1/store/assistant/conversations/:id/events', () => {
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(encoder.encode('data: {"type":"connected","conversationId":"conv_1001"}\n\n'));
        controller.close();
      },
    });
    return new HttpResponse(stream, { headers: { 'Content-Type': 'text/event-stream' } });
  }),

  // 63. GET /events
  http.get('/api/v1/events', () => {
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(encoder.encode('data: {"type":"ping"}\n\n'));
        controller.close();
      },
    });
    return new HttpResponse(stream, { headers: { 'Content-Type': 'text/event-stream' } });
  }),
];
