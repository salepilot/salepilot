import { http, HttpResponse } from 'msw';
import { db } from './db';
import { getDevState, getServerTime } from './devState';
import { storeHandlers } from './storeHandlers';
import { catalogHandlers } from './catalogHandlers';
import { storeSettingsHandlers } from './storeSettingsHandlers';
import { ordersHandlers } from './ordersHandlers';
import { channelsHandlers } from './channelsHandlers';
import { contactsTeamHandlers } from './contactsTeamHandlers';
import { conversationsHandlers } from './conversationsHandlers';

export const handlers = [
  ...storeHandlers,
  ...catalogHandlers,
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
  http.get('/api/v1/metrics/summary', ({ request }) => {
    const range = new URL(request.url).searchParams.get('range') ?? '7d';
    const days = range === '90d' ? 90 : range === '30d' ? 30 : 7;
    const ticketCop = 130000;
    const dailySeries = Array.from({ length: days }, (_, index) => {
      const sales = 3 + ((index * 7) % 6);
      return {
        date: new Date(Date.now() - (days - 1 - index) * 86400000).toISOString().slice(0, 10),
        conversations: 20 + ((index * 5) % 15),
        sales,
        revenueCop: sales * ticketCop,
      };
    });
    const sum = (key: 'conversations' | 'sales' | 'revenueCop') => dailySeries.reduce((total, day) => total + day[key], 0);
    const metric = (current: number, previous: number) => ({
      current,
      previous,
      changePercentage: previous === 0 ? 0 : Math.round(((current - previous) / previous) * 1000) / 10,
    });
    return HttpResponse.json({
      kpis: {
        totalConversations: metric(sum('conversations'), Math.round(sum('conversations') * 0.85)),
        closedSales: metric(sum('sales'), Math.round(sum('sales') * 0.8)),
        totalRevenueCop: metric(sum('revenueCop'), Math.round(sum('revenueCop') * 0.8)),
        avgResponseTimeSeconds: metric(42, 55),
      },
      dailySeries,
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
    const { usagePercentage } = getDevState();
    const { limits } = db.billingEntitlements;
    return HttpResponse.json({
      ...db.billingEntitlements,
      usage: {
        messages_month: Math.round((limits.messages_month * usagePercentage) / 100),
        channels: 2,
        seats: 3,
        connectors: 1,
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

  // 36. POST /billing/trial/extension-requests
  http.post('/api/v1/billing/trial/extension-requests', () => {
    if (!db.billingSubscription.trialExtensionAvailable) {
      return HttpResponse.json({ code: 'extension_unavailable', message: 'La prueba ya fue extendida', requestId: 'req_409' }, { status: 409 });
    }
    const newTrialEndsAt = new Date(Date.parse(db.billingSubscription.trialEndsAt ?? new Date().toISOString()) + 7 * 86400000).toISOString();
    db.billingSubscription = { ...db.billingSubscription, trialEndsAt: newTrialEndsAt, trialExtensionAvailable: false };
    return HttpResponse.json({ message: 'Extensión de prueba concedida por 7 días.', newTrialEndsAt });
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
