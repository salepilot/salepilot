import { http, HttpResponse } from 'msw';
import { db } from './db';
import { getDevState, getServerTime } from './devState';
import { storeHandlers } from './storeHandlers';
import { storeSettingsHandlers } from './storeSettingsHandlers';
import { ordersHandlers } from './ordersHandlers';

export const handlers = [
  ...storeHandlers,
  ...storeSettingsHandlers,
  ...ordersHandlers,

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

  // 10. GET /conversations
  http.get('/api/v1/conversations', ({ request }) => {
    const url = new URL(request.url);
    const status = url.searchParams.get('status');
    let items = db.conversations;
    if (status) {
      items = items.filter((c) => c.status === status);
    }
    return HttpResponse.json({ items: items.slice(0, 20), nextCursor: items.length > 20 ? 'cur_conv_2' : null });
  }),

  // 11. GET /conversations/{id}
  http.get('/api/v1/conversations/:id', ({ params }) => {
    const conv = db.conversations.find((c) => c.id === params.id);
    if (!conv) {
      return HttpResponse.json({ code: 'not_found', message: 'Conversación no encontrada', requestId: 'req_404' }, { status: 404 });
    }
    return HttpResponse.json(conv);
  }),

  // 12. GET /conversations/{id}/messages
  http.get('/api/v1/conversations/:id/messages', ({ params }) => {
    const conv = db.conversations.find((c) => c.id === params.id);
    if (!conv) {
      return HttpResponse.json({ code: 'not_found', message: 'Conversación no encontrada', requestId: 'req_404' }, { status: 404 });
    }
    return HttpResponse.json({ items: conv.messages, nextCursor: null });
  }),

  // 13. POST /conversations/{id}/messages
  http.post('/api/v1/conversations/:id/messages', async ({ params, request }) => {
    const state = getDevState();
    if (state.subscriptionStatus === 'trial_expired' || state.subscriptionStatus === 'canceled' || state.subscriptionStatus === 'past_due') {
      return HttpResponse.json({ code: 'payment_required', message: 'Suscripción requerida para enviar mensajes', requestId: 'req_402' }, { status: 402 });
    }
    const conv = db.conversations.find((c) => c.id === params.id);
    if (!conv) {
      return HttpResponse.json({ code: 'not_found', message: 'Conversación no encontrada', requestId: 'req_404' }, { status: 404 });
    }
    const body = (await request.json().catch(() => ({}))) as { text?: string };
    const now = new Date().toISOString();
    const newMessage = {
      id: `msg_${Date.now()}`,
      conversationId: String(params.id),
      sender: 'agent' as const,
      author: 'agent' as const,
      text: body?.text || '',
      timestamp: now,
      createdAt: now,
    };
    conv.messages.push(newMessage);
    conv.lastMessageAt = now;
    conv.lastActivityAt = now;
    return HttpResponse.json(newMessage, { status: 201 });
  }),

  // 14. POST /conversations/{id}/take
  http.post('/api/v1/conversations/:id/take', ({ params }) => {
    const conv = db.conversations.find((c) => c.id === params.id);
    if (!conv) {
      return HttpResponse.json({ code: 'not_found', message: 'Conversación no encontrada', requestId: 'req_404' }, { status: 404 });
    }
    conv.status = 'agent_active';
    conv.assignee = 'usr_12345';
    conv.assigneeId = 'usr_12345';
    return HttpResponse.json(conv);
  }),

  // 15. POST /conversations/{id}/release
  http.post('/api/v1/conversations/:id/release', ({ params }) => {
    const conv = db.conversations.find((c) => c.id === params.id);
    if (!conv) {
      return HttpResponse.json({ code: 'not_found', message: 'Conversación no encontrada', requestId: 'req_404' }, { status: 404 });
    }
    conv.status = 'bot_active';
    conv.assignee = undefined;
    conv.assigneeId = undefined;
    return HttpResponse.json(conv);
  }),

  // 16. POST /conversations/{id}/close
  http.post('/api/v1/conversations/:id/close', ({ params }) => {
    const conv = db.conversations.find((c) => c.id === params.id);
    if (!conv) {
      return HttpResponse.json({ code: 'not_found', message: 'Conversación no encontrada', requestId: 'req_404' }, { status: 404 });
    }
    conv.status = 'closed';
    return HttpResponse.json(conv);
  }),

  // 17. GET /contacts
  http.get('/api/v1/contacts', () => {
    return HttpResponse.json({ items: db.contacts.slice(0, 20), nextCursor: 'cur_contacts_2' });
  }),

  // 18. GET /contacts/{id}
  http.get('/api/v1/contacts/:id', ({ params }) => {
    const contact = db.contacts.find((c) => c.id === params.id);
    if (!contact) {
      return HttpResponse.json({ code: 'not_found', message: 'Contacto no encontrado', requestId: 'req_404' }, { status: 404 });
    }
    return HttpResponse.json(contact);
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

  // 23. GET /channels
  http.get('/api/v1/channels', () => {
    return HttpResponse.json({ items: db.channels, nextCursor: null });
  }),

  // 24. PATCH /channels/{id}
  http.patch('/api/v1/channels/:id', async ({ params, request }) => {
    const ch = db.channels.find((c) => c.id === params.id);
    if (!ch) {
      return HttpResponse.json({ code: 'not_found', message: 'Canal no encontrado', requestId: 'req_404' }, { status: 404 });
    }
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    Object.assign(ch, body);
    return HttpResponse.json(ch);
  }),

  // 25. GET /integrations
  http.get('/api/v1/integrations', () => {
    return HttpResponse.json({ items: db.integrations, nextCursor: null });
  }),

  // 26. PATCH /integrations/{id}
  http.patch('/api/v1/integrations/:id', async ({ params, request }) => {
    const int = db.integrations.find((i) => i.id === params.id);
    if (!int) {
      return HttpResponse.json({ code: 'not_found', message: 'Integración no encontrada', requestId: 'req_404' }, { status: 404 });
    }
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    Object.assign(int, body);
    return HttpResponse.json(int);
  }),

  // 27. GET /team/members
  http.get('/api/v1/team/members', () => {
    return HttpResponse.json({ items: db.team, nextCursor: null });
  }),

  // 28. POST /team/invitations
  http.post('/api/v1/team/invitations', async ({ request }) => {
    const body = (await request.json().catch(() => ({}))) as { email?: string; role?: 'admin' | 'agent' | 'viewer' };
    const newInv = {
      id: `inv_${Date.now()}`,
      email: body?.email || 'nuevo@ejemplo.co',
      role: body?.role || 'agent',
      invitedBy: 'Carlos Mendoza',
      invitedAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 86400000 * 7).toISOString(),
      status: 'pending' as const,
    };
    db.teamInvitations.push(newInv);
    return HttpResponse.json(newInv, { status: 201 });
  }),

  // 29. PATCH /team/members/{id}
  http.patch('/api/v1/team/members/:id', async ({ params, request }) => {
    const member = db.team.find((m) => m.id === params.id);
    if (!member) {
      return HttpResponse.json({ code: 'not_found', message: 'Miembro no encontrado', requestId: 'req_404' }, { status: 404 });
    }
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    Object.assign(member, body);
    return HttpResponse.json(member);
  }),

  // 30. DELETE /team/members/{id}
  http.delete('/api/v1/team/members/:id', ({ params }) => {
    db.team = db.team.filter((m) => m.id !== params.id);
    return HttpResponse.json({ message: 'Miembro eliminado del equipo.' });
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
