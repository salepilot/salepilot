import { http, HttpResponse } from 'msw';
import { db } from './db';
import { getDevState, getServerTime } from './devState';
import { storeHandlers } from './storeHandlers';
import { storeSettingsHandlers } from './storeSettingsHandlers';
import { ordersHandlers } from './ordersHandlers';
import { channelsHandlers } from './channelsHandlers';
import { contactsTeamHandlers } from './contactsTeamHandlers';
import { conversationsHandlers } from './conversationsHandlers';

export const handlers = [
  ...storeHandlers,
  ...storeSettingsHandlers,
  ...ordersHandlers,
  ...channelsHandlers,
  ...contactsTeamHandlers,
  ...conversationsHandlers,

  // 1. POST /auth/login
  http.post('/api/v1/auth/login', async ({ request }) => {
    const state = getDevState();
    if (state.simulateError500) {
      return HttpResponse.json({ code: 'server_error', message: 'Error interno simulado', requestId: 'req_500' }, { status: 500 });
    }
    if (state.simulateError429) {
      return HttpResponse.json({ code: 'rate_limited', message: 'Demasiadas solicitudes', requestId: 'req_429' }, { status: 429, headers: { 'Retry-After': '30' } });
    }
    const body = (await request.json().catch(() => ({}))) as { email?: string; password?: string };
    if (!body?.email || !body?.password) {
      return HttpResponse.json({ code: 'validation_error', message: 'Credenciales incompletas', requestId: 'req_422' }, { status: 422 });
    }
    return HttpResponse.json({
      accessToken: 'mock_jwt_token_abc123',
      user: {
        id: 'usr_12345',
        email: body.email,
        fullName: 'Carlos Mendoza',
        role: 'owner',
        tenantId: 'tenant_1',
      },
    });
  }),

  // 2. POST /auth/signup
  http.post('/api/v1/auth/signup', async () => {
    return HttpResponse.json({
      message: 'Si el correo es válido y no está registrado, recibirás un enlace de verificación.',
    });
  }),

  // 3. POST /auth/verify-email
  http.post('/api/v1/auth/verify-email', () => {
    return HttpResponse.json({ message: 'Correo verificado exitosamente.' });
  }),

  // 4. POST /auth/resend-verification
  http.post('/api/v1/auth/resend-verification', () => {
    return HttpResponse.json({ message: 'Si la cuenta requiere verificación, se ha reenviado el mensaje.' });
  }),

  // 5. POST /auth/forgot-password
  http.post('/api/v1/auth/forgot-password', () => {
    return HttpResponse.json({ message: 'Si el correo está registrado, se enviarán las instrucciones.' });
  }),

  // 6. POST /auth/reset-password
  http.post('/api/v1/auth/reset-password', () => {
    return HttpResponse.json({ message: 'Contraseña actualizada correctamente.' });
  }),

  // 7. POST /auth/refresh
  http.post('/api/v1/auth/refresh', () => {
    return HttpResponse.json({ accessToken: 'mock_jwt_token_refreshed_789' });
  }),

  // 8. POST /auth/logout
  http.post('/api/v1/auth/logout', () => {
    return HttpResponse.json({ message: 'Sesión cerrada correctamente.' });
  }),

  // 9. GET /auth/me
  http.get('/api/v1/auth/me', () => {
    return HttpResponse.json({
      id: 'usr_12345',
      email: 'carlos.mendoza@ejemplo.co',
      fullName: 'Carlos Mendoza',
      role: 'owner',
      tenantId: 'tenant_1',
    });
  }),

  // 21. GET /bot-config
  http.get('/api/v1/bot-config', () => {
    return HttpResponse.json(db.botConfig);
  }),

  // 22. PUT /bot-config
  http.put('/api/v1/bot-config', async ({ request }) => {
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    db.botConfig = { ...db.botConfig, ...body };
    return HttpResponse.json(db.botConfig);
  }),

  // 31. GET /metrics/summary
  http.get('/api/v1/metrics/summary', () => {
    return HttpResponse.json({
      kpis: {
        totalConversations: { current: 120, previous: 100, changePercentage: 20 },
        closedSales: { current: 35, previous: 28, changePercentage: 25 },
        totalRevenueCop: { current: 15450000, previous: 13200000, changePercentage: 17 },
        avgResponseTimeSeconds: { current: 42, previous: 55, changePercentage: -23.6 },
      },
      dailySeries: [
        { date: '2026-10-21', conversations: 45, sales: 12, revenueCop: 238000000 },
        { date: '2026-10-22', conversations: 48, sales: 14, revenueCop: 260000000 },
        { date: '2026-10-23', conversations: 52, sales: 15, revenueCop: 310000000 },
      ],
    });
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
      serverTime: getServerTime(),
    });
  }),

  // 34. GET /billing/entitlements
  http.get('/api/v1/billing/entitlements', () => {
    return HttpResponse.json(db.billingEntitlements);
  }),

  // 35. GET /billing/usage
  http.get('/api/v1/billing/usage', () => {
    const state = getDevState();
    const count = Math.round((5000 * state.usagePercentage) / 100);
    return HttpResponse.json({
      items: [
        { date: '2026-10-21', metric: 'messages_month', count },
        { date: '2026-10-21', metric: 'channels', count: 2 },
        { date: '2026-10-21', metric: 'seats', count: 3 },
        { date: '2026-10-21', metric: 'connectors', count: 1 },
        { date: '2026-10-21', metric: 'ai_tokens', count: Math.round((100000 * state.usagePercentage) / 100) },
      ],
      nextCursor: null,
    });
  }),

  // 36. POST /billing/trial/extension-requests
  http.post('/api/v1/billing/trial/extension-requests', () => {
    return HttpResponse.json({
      message: 'Extensión de prueba concedida por 7 días.',
      newTrialEndsAt: new Date(Date.now() + 18 * 86400000).toISOString(),
    });
  }),

  // 37. POST /billing/checkout-sessions
  http.post('/api/v1/billing/checkout-sessions', () => {
    return HttpResponse.json({ url: 'https://checkout.wompi.co/session_test_123' });
  }),

  // 38. POST /billing/portal-sessions
  http.post('/api/v1/billing/portal-sessions', () => {
    return HttpResponse.json({ url: 'https://billing.salepilot.co/portal_session_123' });
  }),

  // 39. POST /billing/subscription/cancel
  http.post('/api/v1/billing/subscription/cancel', () => {
    return HttpResponse.json({ message: 'Suscripción programada para cancelación al término del periodo.' });
  }),

  // 40. POST /billing/subscription/reactivate
  http.post('/api/v1/billing/subscription/reactivate', () => {
    return HttpResponse.json({ message: 'Suscripción reactivada con éxito.' });
  }),

  // 41. GET /onboarding/progress
  http.get('/api/v1/onboarding/progress', () => {
    return HttpResponse.json(db.onboardingProgress);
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

  // 58. POST /store/orders/{id}/access-sessions
  http.post('/api/v1/store/orders/:id/access-sessions', () => {
    return HttpResponse.json({ accessToken: 'store_order_token_xyz123' });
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
