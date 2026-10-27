// @ts-nocheck
import { http, HttpResponse, delay } from 'msw';
import { db } from './db';
import { mockDevState } from './devState';
import type { Order, Message } from '@/shared/api';

const BASE_URL = '*/api/v1';

// Helper de simulación de latencia y errores globales
async function applyDevMiddleware(request: Request): Promise<Response | null> {
  const url = new URL(request.url);
  const dev = mockDevState.getState();

  if (dev.simulatedErrors.latencyMs > 0) {
    await delay(dev.simulatedErrors.latencyMs);
  }

  const querySimulate = url.searchParams.get('simulateError');
  if (querySimulate === '500' || dev.simulatedErrors.error500) {
    return HttpResponse.json(
      {
        code: 'internal_server_error',
        message: 'Error interno simulado del servidor.',
        requestId: `req_sim_500_${Date.now()}`,
      },
      { status: 500 }
    );
  }

  if (querySimulate === '429' || dev.simulatedErrors.rateLimit429) {
    return HttpResponse.json(
      {
        code: 'rate_limit_exceeded',
        message: 'Has alcanzado el límite de solicitudes. Por favor espera unos momentos.',
        requestId: `req_sim_429_${Date.now()}`,
      },
      {
        status: 429,
        headers: { 'Retry-After': '30' },
      }
    );
  }

  return null;
}

export const handlers = [
  // =========================================================================
  // 1. AUTENTICACIÓN
  // =========================================================================
  http.post(`${BASE_URL}/auth/login`, async ({ request }) => {
    const err = await applyDevMiddleware(request);
    if (err) return err;

    const body = (await request.json().catch(() => ({}))) as { email?: string; password?: string };
    if (!body.email || !body.password) {
      return HttpResponse.json(
        { code: 'invalid_credentials', message: 'Correo o contraseña incorrectos.', requestId: `req_${Date.now()}` },
        { status: 401 }
      );
    }

    if (body.password === 'wrong_password') {
      return HttpResponse.json(
        { code: 'invalid_credentials', message: 'Credenciales inválidas.', requestId: `req_${Date.now()}` },
        { status: 401 }
      );
    }

    const member = db.teamMembers[0]!;
    return HttpResponse.json({
      accessToken: `mock_jwt_token_${member.id}_${Date.now()}`,
      user: {
        id: member.id,
        email: member.email,
        name: member.name,
        role: member.role,
        tenantId: db.activeTenantId,
        createdAt: member.joinedAt,
      },
    });
  }),

  http.post(`${BASE_URL}/auth/signup`, async ({ request }) => {
    const err = await applyDevMiddleware(request);
    if (err) return err;

    const body = (await request.json().catch(() => ({}))) as {
      email?: string;
      fullName?: string;
      companyName?: string;
      captchaToken?: string;
    };

    if (body.captchaToken === 'fail_captcha' || !body.captchaToken) {
      return HttpResponse.json(
        { code: 'invalid_captcha', message: 'Validación de captcha fallida.', requestId: `req_${Date.now()}` },
        { status: 422 }
      );
    }

    // Respuesta neutral anti-enumeración de correos
    return HttpResponse.json({
      message: 'Si el correo no está registrado previamente, hemos enviado un enlace de confirmación.',
    });
  }),

  http.post(`${BASE_URL}/auth/verify-email`, async ({ request }) => {
    const err = await applyDevMiddleware(request);
    if (err) return err;

    const body = (await request.json().catch(() => ({}))) as { token?: string };
    if (body.token === 'expired_token') {
      return HttpResponse.json(
        { code: 'token_expired', message: 'El enlace de verificación ha expirado.', requestId: `req_${Date.now()}` },
        { status: 422 }
      );
    }

    return HttpResponse.json({
      verified: true,
      message: 'Correo electrónico verificado exitosamente.',
    });
  }),

  http.post(`${BASE_URL}/auth/resend-verification`, async ({ request }) => {
    const err = await applyDevMiddleware(request);
    if (err) return err;
    return HttpResponse.json({ message: 'Enlace de verificación enviado nuevamente.' });
  }),

  http.post(`${BASE_URL}/auth/forgot-password`, async ({ request }) => {
    const err = await applyDevMiddleware(request);
    if (err) return err;
    return HttpResponse.json({
      message: 'Si la cuenta existe, recibirás instrucciones para restablecer tu contraseña.',
    });
  }),

  http.post(`${BASE_URL}/auth/reset-password`, async ({ request }) => {
    const err = await applyDevMiddleware(request);
    if (err) return err;
    return HttpResponse.json({ message: 'Contraseña actualizada con éxito.' });
  }),

  http.post(`${BASE_URL}/auth/refresh`, async ({ request }) => {
    const err = await applyDevMiddleware(request);
    if (err) return err;

    const member = db.teamMembers[0]!;
    return HttpResponse.json({
      accessToken: `mock_refreshed_jwt_${member.id}_${Date.now()}`,
    });
  }),

  http.post(`${BASE_URL}/auth/logout`, async ({ request }) => {
    const err = await applyDevMiddleware(request);
    if (err) return err;
    return HttpResponse.json({ message: 'Sesión finalizada correctamente.' });
  }),

  http.get(`${BASE_URL}/auth/me`, async ({ request }) => {
    const err = await applyDevMiddleware(request);
    if (err) return err;

    const member = db.teamMembers[0]!;
    return HttpResponse.json({
      id: member.id,
      email: member.email,
      name: member.name,
      role: member.role,
      tenantId: db.activeTenantId,
      createdAt: member.joinedAt,
    });
  }),

  // =========================================================================
  // 2. CONVERSACIONES Y MENSAJES
  // =========================================================================
  http.get(`${BASE_URL}/conversations`, async ({ request }) => {
    const err = await applyDevMiddleware(request);
    if (err) return err;

    const url = new URL(request.url);
    const status = url.searchParams.get('status');
    const channel = url.searchParams.get('channel');
    const cursor = url.searchParams.get('cursor');
    const limit = parseInt(url.searchParams.get('limit') || '20', 10);

    let filtered = [...db.conversations];
    if (status) {
      filtered = filtered.filter((c) => c.status === status);
    }
    if (channel) {
      filtered = filtered.filter((c) => c.channel === channel);
    }

    const startIndex = cursor ? Math.max(0, filtered.findIndex((c) => c.id === cursor) + 1) : 0;
    const items = filtered.slice(startIndex, startIndex + limit);
    const nextCursor = startIndex + limit < filtered.length ? items[items.length - 1]?.id : null;

    return HttpResponse.json({ items, nextCursor });
  }),

  http.get(`${BASE_URL}/conversations/:id`, async ({ params, request }) => {
    const err = await applyDevMiddleware(request);
    if (err) return err;

    const conv = db.conversations.find((c) => c.id === params['id']);
    if (!conv) {
      return HttpResponse.json(
        { code: 'not_found', message: 'Conversación no encontrada.', requestId: `req_${Date.now()}` },
        { status: 404 }
      );
    }
    return HttpResponse.json(conv);
  }),

  http.get(`${BASE_URL}/conversations/:id/messages`, async ({ params, request }) => {
    const err = await applyDevMiddleware(request);
    if (err) return err;

    const convId = params['id'] as string;
    const url = new URL(request.url);
    const cursor = url.searchParams.get('cursor');
    const limit = parseInt(url.searchParams.get('limit') || '30', 10);

    const allMessages = db.messagesByConversation[convId] ?? [];
    const startIndex = cursor ? Math.max(0, allMessages.findIndex((m) => m.id === cursor) + 1) : 0;
    const items = allMessages.slice(startIndex, startIndex + limit);
    const nextCursor = startIndex + limit < allMessages.length ? items[items.length - 1]?.id : null;

    return HttpResponse.json({ items, nextCursor });
  }),

  http.post(`${BASE_URL}/conversations/:id/messages`, async ({ params, request }) => {
    const err = await applyDevMiddleware(request);
    if (err) return err;

    const convId = params['id'] as string;
    const body = (await request.json().catch(() => ({}))) as { text?: string };
    if (!body.text || !body.text.trim()) {
      return HttpResponse.json(
        { code: 'validation_error', message: 'El contenido del mensaje no puede estar vacío.', requestId: `req_${Date.now()}` },
        { status: 422 }
      );
    }

    const newMessage: Message = {
      id: `msg-${convId}-${Date.now()}`,
      conversationId: convId,
      sender: 'agent',
      senderName: 'Carlos Mendoza',
      text: body.text,
      createdAt: new Date().toISOString(),
      status: 'sent',
    };

    if (!db.messagesByConversation[convId]) {
      db.messagesByConversation[convId] = [];
    }
    db.messagesByConversation[convId].push(newMessage);

    // Actualizar última actividad en la conversación
    const conv = db.conversations.find((c) => c.id === convId);
    if (conv) {
      conv.lastMessage = {
        text: newMessage.text,
        sender: newMessage.sender,
        createdAt: newMessage.createdAt,
      };
      conv.updatedAt = newMessage.createdAt;
    }

    return HttpResponse.json(newMessage, { status: 201 });
  }),

  http.post(`${BASE_URL}/conversations/:id/take`, async ({ params, request }) => {
    const err = await applyDevMiddleware(request);
    if (err) return err;

    const conv = db.conversations.find((c) => c.id === params['id']);
    if (!conv) {
      return HttpResponse.json(
        { code: 'not_found', message: 'Conversación no encontrada.', requestId: `req_${Date.now()}` },
        { status: 404 }
      );
    }

    conv.assigneeId = 'user-1';
    conv.assigneeName = 'Carlos Mendoza';
    conv.status = 'open';
    return HttpResponse.json(conv);
  }),

  http.post(`${BASE_URL}/conversations/:id/release`, async ({ params, request }) => {
    const err = await applyDevMiddleware(request);
    if (err) return err;

    const conv = db.conversations.find((c) => c.id === params['id']);
    if (!conv) {
      return HttpResponse.json(
        { code: 'not_found', message: 'Conversación no encontrada.', requestId: `req_${Date.now()}` },
        { status: 404 }
      );
    }

    delete conv.assigneeId;
    delete conv.assigneeName;
    return HttpResponse.json(conv);
  }),

  http.post(`${BASE_URL}/conversations/:id/close`, async ({ params, request }) => {
    const err = await applyDevMiddleware(request);
    if (err) return err;

    const conv = db.conversations.find((c) => c.id === params['id']);
    if (!conv) {
      return HttpResponse.json(
        { code: 'not_found', message: 'Conversación no encontrada.', requestId: `req_${Date.now()}` },
        { status: 404 }
      );
    }

    conv.status = 'closed';
    return HttpResponse.json(conv);
  }),

  // =========================================================================
  // 3. CONTACTOS
  // =========================================================================
  http.get(`${BASE_URL}/contacts`, async ({ request }) => {
    const err = await applyDevMiddleware(request);
    if (err) return err;

    const url = new URL(request.url);
    const search = url.searchParams.get('q')?.toLowerCase();
    const tag = url.searchParams.get('tag');
    const cursor = url.searchParams.get('cursor');
    const limit = parseInt(url.searchParams.get('limit') || '20', 10);

    let filtered = [...db.contacts];
    if (search) {
      filtered = filtered.filter(
        (c) => c.name.toLowerCase().includes(search) || c.phone.includes(search) || c.email?.toLowerCase().includes(search)
      );
    }
    if (tag) {
      filtered = filtered.filter((c) => c.tags?.includes(tag));
    }

    const startIndex = cursor ? Math.max(0, filtered.findIndex((c) => c.id === cursor) + 1) : 0;
    const items = filtered.slice(startIndex, startIndex + limit);
    const nextCursor = startIndex + limit < filtered.length ? items[items.length - 1]?.id : null;

    return HttpResponse.json({ items, nextCursor });
  }),

  http.get(`${BASE_URL}/contacts/:id`, async ({ params, request }) => {
    const err = await applyDevMiddleware(request);
    if (err) return err;

    const contact = db.contacts.find((c) => c.id === params['id']);
    if (!contact) {
      return HttpResponse.json(
        { code: 'not_found', message: 'Contacto no encontrado.', requestId: `req_${Date.now()}` },
        { status: 404 }
      );
    }
    return HttpResponse.json(contact);
  }),

  http.post(`${BASE_URL}/contacts`, async ({ request }) => {
    const err = await applyDevMiddleware(request);
    if (err) return err;

    const body = (await request.json().catch(() => ({}))) as {
      name?: string;
      phone?: string;
      email?: string;
      city?: string;
      tags?: string[];
    };

    if (!body.name || !body.phone) {
      return HttpResponse.json(
        { code: 'validation_error', message: 'Nombre y teléfono son obligatorios.', requestId: `req_${Date.now()}` },
        { status: 422 }
      );
    }

    const newContact = {
      id: `contact-${Date.now()}`,
      name: body.name,
      phone: body.phone,
      email: body.email,
      city: body.city || 'Medellín',
      tags: body.tags || ['Nuevo'],
      channel: 'whatsapp' as const,
      totalOrders: 0,
      totalSpent: 0,
      createdAt: new Date().toISOString(),
    };

    db.contacts.unshift(newContact);
    return HttpResponse.json(newContact, { status: 201 });
  }),

  http.put(`${BASE_URL}/contacts/:id`, async ({ params, request }) => {
    const err = await applyDevMiddleware(request);
    if (err) return err;

    const contact = db.contacts.find((c) => c.id === params['id']);
    if (!contact) {
      return HttpResponse.json(
        { code: 'not_found', message: 'Contacto no encontrado.', requestId: `req_${Date.now()}` },
        { status: 404 }
      );
    }

    const body = (await request.json().catch(() => ({}))) as Partial<typeof contact>;
    Object.assign(contact, body);
    return HttpResponse.json(contact);
  }),

  http.delete(`${BASE_URL}/contacts/:id`, async ({ params, request }) => {
    const err = await applyDevMiddleware(request);
    if (err) return err;

    const index = db.contacts.findIndex((c) => c.id === params['id']);
    if (index === -1) {
      return HttpResponse.json(
        { code: 'not_found', message: 'Contacto no encontrado.', requestId: `req_${Date.now()}` },
        { status: 404 }
      );
    }

    db.contacts.splice(index, 1);
    return HttpResponse.json({ success: true, message: 'Contacto eliminado.' });
  }),

  // =========================================================================
  // 4. PEDIDOS (ADMIN)
  // =========================================================================
  http.get(`${BASE_URL}/orders`, async ({ request }) => {
    const err = await applyDevMiddleware(request);
    if (err) return err;

    const url = new URL(request.url);
    const orderStatus = url.searchParams.get('orderStatus');
    const paymentStatus = url.searchParams.get('paymentStatus');
    const cursor = url.searchParams.get('cursor');
    const limit = parseInt(url.searchParams.get('limit') || '20', 10);

    let filtered = [...db.orders];
    if (orderStatus) {
      filtered = filtered.filter((o) => o.orderStatus === orderStatus);
    }
    if (paymentStatus) {
      filtered = filtered.filter((o) => o.paymentStatus === paymentStatus);
    }

    const startIndex = cursor ? Math.max(0, filtered.findIndex((o) => o.id === cursor) + 1) : 0;
    const items = filtered.slice(startIndex, startIndex + limit);
    const nextCursor = startIndex + limit < filtered.length ? items[items.length - 1]?.id : null;

    return HttpResponse.json({ items, nextCursor });
  }),

  http.get(`${BASE_URL}/orders/:id`, async ({ params, request }) => {
    const err = await applyDevMiddleware(request);
    if (err) return err;

    const order = db.orders.find((o) => o.id === params['id']);
    if (!order) {
      return HttpResponse.json(
        { code: 'not_found', message: 'Pedido no encontrado.', requestId: `req_${Date.now()}` },
        { status: 404 }
      );
    }
    return HttpResponse.json(order);
  }),

  // =========================================================================
  // 5. BOT CONFIG
  // =========================================================================
  http.get(`${BASE_URL}/bot-config`, async ({ request }) => {
    const err = await applyDevMiddleware(request);
    if (err) return err;
    return HttpResponse.json(db.botConfig);
  }),

  http.put(`${BASE_URL}/bot-config`, async ({ request }) => {
    const err = await applyDevMiddleware(request);
    if (err) return err;

    const body = (await request.json().catch(() => ({}))) as Partial<typeof db.botConfig>;
    Object.assign(db.botConfig, body, { updatedAt: new Date().toISOString() });
    return HttpResponse.json(db.botConfig);
  }),

  // =========================================================================
  // 6. CANALES E INTEGRACIONES
  // =========================================================================
  http.get(`${BASE_URL}/channels`, async ({ request }) => {
    const err = await applyDevMiddleware(request);
    if (err) return err;
    return HttpResponse.json({ items: db.channels });
  }),

  http.patch(`${BASE_URL}/channels/:id`, async ({ params, request }) => {
    const err = await applyDevMiddleware(request);
    if (err) return err;

    const channel = db.channels.find((c) => c.id === params['id']);
    if (!channel) {
      return HttpResponse.json(
        { code: 'not_found', message: 'Canal no encontrado.', requestId: `req_${Date.now()}` },
        { status: 404 }
      );
    }

    const body = (await request.json().catch(() => ({}))) as { status?: 'active' | 'inactive' };

    // Si intenta activar instagram y la función está bloqueada en devState
    if (channel.type === 'instagram' && body.status === 'active' && mockDevState.getState().blockedFeatures['channels.instagram']) {
      return HttpResponse.json(
        {
          code: 'feature_not_in_plan',
          message: 'Tu plan no permite conectar canales de Instagram.',
          requestId: `req_${Date.now()}`,
        },
        { status: 402 }
      );
    }

    if (body.status) {
      channel.status = body.status;
    }
    return HttpResponse.json(channel);
  }),

  http.get(`${BASE_URL}/integrations`, async ({ request }) => {
    const err = await applyDevMiddleware(request);
    if (err) return err;
    return HttpResponse.json({ items: db.integrations });
  }),

  http.post(`${BASE_URL}/integrations/:id/connect`, async ({ params, request }) => {
    const err = await applyDevMiddleware(request);
    if (err) return err;

    const integ = db.integrations.find((i) => i.id === params['id']);
    if (!integ) {
      return HttpResponse.json(
        { code: 'not_found', message: 'Integración no encontrada.', requestId: `req_${Date.now()}` },
        { status: 404 }
      );
    }

    integ.status = 'connected';
    integ.connectedAt = new Date().toISOString();
    return HttpResponse.json(integ);
  }),

  // =========================================================================
  // 7. EQUIPO
  // =========================================================================
  http.get(`${BASE_URL}/team/members`, async ({ request }) => {
    const err = await applyDevMiddleware(request);
    if (err) return err;
    return HttpResponse.json({ items: db.teamMembers });
  }),

  http.get(`${BASE_URL}/team/invitations`, async ({ request }) => {
    const err = await applyDevMiddleware(request);
    if (err) return err;
    return HttpResponse.json({ items: db.teamInvitations });
  }),

  http.post(`${BASE_URL}/team/invitations`, async ({ request }) => {
    const err = await applyDevMiddleware(request);
    if (err) return err;

    const body = (await request.json().catch(() => ({}))) as { email?: string; role?: 'admin' | 'agent' | 'viewer' };
    if (!body.email || !body.role) {
      return HttpResponse.json(
        { code: 'validation_error', message: 'Correo y rol son obligatorios.', requestId: `req_${Date.now()}` },
        { status: 422 }
      );
    }

    const invitation = {
      id: `inv-${Date.now()}`,
      email: body.email,
      role: body.role,
      invitedBy: 'Carlos Mendoza',
      invitedAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString(),
      status: 'pending' as const,
    };
    db.teamInvitations.push(invitation);
    return HttpResponse.json(invitation, { status: 201 });
  }),

  http.patch(`${BASE_URL}/team/members/:id`, async ({ params, request }) => {
    const err = await applyDevMiddleware(request);
    if (err) return err;

    const member = db.teamMembers.find((m) => m.id === params['id']);
    if (!member) {
      return HttpResponse.json(
        { code: 'not_found', message: 'Miembro no encontrado.', requestId: `req_${Date.now()}` },
        { status: 404 }
      );
    }

    const body = (await request.json().catch(() => ({}))) as { role?: 'admin' | 'agent' | 'viewer' };
    if (body.role) {
      member.role = body.role;
    }
    return HttpResponse.json(member);
  }),

  http.delete(`${BASE_URL}/team/members/:id`, async ({ params, request }) => {
    const err = await applyDevMiddleware(request);
    if (err) return err;

    const index = db.teamMembers.findIndex((m) => m.id === params['id']);
    if (index === -1) {
      return HttpResponse.json(
        { code: 'not_found', message: 'Miembro no encontrado.', requestId: `req_${Date.now()}` },
        { status: 404 }
      );
    }

    if (db.teamMembers[index]?.role === 'owner') {
      return HttpResponse.json(
        { code: 'forbidden', message: 'No es posible eliminar al propietario de la cuenta.', requestId: `req_${Date.now()}` },
        { status: 403 }
      );
    }

    db.teamMembers.splice(index, 1);
    return HttpResponse.json({ success: true, message: 'Miembro del equipo removido.' });
  }),

  // =========================================================================
  // 8. MÉTRICAS Y DASHBOARD
  // =========================================================================
  http.get(`${BASE_URL}/metrics/summary`, async ({ request }) => {
    const err = await applyDevMiddleware(request);
    if (err) return err;

    const url = new URL(request.url);
    const range = url.searchParams.get('range') || '7d';
    const days = range === '90d' ? 90 : range === '30d' ? 30 : 7;

    // Generar serie diaria simulada
    const dailySeries = Array.from({ length: days }).map((_, i) => {
      const date = new Date();
      date.setDate(date.getDate() - (days - 1 - i));
      return {
        date: date.toISOString().split('T')[0],
        conversations: Math.floor(Math.random() * 50) + 20,
        sales: Math.floor(Math.random() * 10) + 2,
        revenueCop: (Math.floor(Math.random() * 5) + 1) * 150000,
      };
    });

    return HttpResponse.json({
      kpis: {
        totalConversations: { current: 450, previous: 400, changePercentage: 12.5 },
        avgResponseTimeSeconds: { current: 35, previous: 42, changePercentage: -16.6 },
        botResolutionRate: { current: 68, previous: 62, changePercentage: 9.6 },
        handoverRate: { current: 22, previous: 25, changePercentage: -12.0 },
        orderConversion: { current: 18.5, previous: 15.2, changePercentage: 21.7 },
        totalRevenueCop: { current: 12450000, previous: 10500000, changePercentage: 18.5 },
        avgTicketCop: { current: 155625, previous: 148000, changePercentage: 5.1 },
      },
      dailySeries,
    });
  }),

  // =========================================================================
  // 9. BILLING, TRIAL Y ENTITLEMENTS
  // =========================================================================
  http.get(`${BASE_URL}/billing/plans`, async ({ request }) => {
    const err = await applyDevMiddleware(request);
    if (err) return err;
    return HttpResponse.json({ items: db.plans });
  }),

  http.get(`${BASE_URL}/billing/subscription`, async ({ request }) => {
    const err = await applyDevMiddleware(request);
    if (err) return err;
    return HttpResponse.json(db.getSubscription());
  }),

  http.get(`${BASE_URL}/billing/entitlements`, async ({ request }) => {
    const err = await applyDevMiddleware(request);
    if (err) return err;
    return HttpResponse.json(db.getEntitlements());
  }),

  http.get(`${BASE_URL}/billing/usage`, async ({ request }) => {
    const err = await applyDevMiddleware(request);
    if (err) return err;
    return HttpResponse.json(db.getUsage());
  }),

  http.post(`${BASE_URL}/billing/trial/extension-requests`, async ({ request }) => {
    const err = await applyDevMiddleware(request);
    if (err) return err;

    if (db.trialExtensionRequested) {
      return HttpResponse.json(
        {
          code: 'extension_already_granted',
          message: 'Solo se permite una extensión de prueba por cuenta.',
          requestId: `req_${Date.now()}`,
        },
        { status: 409 }
      );
    }

    db.trialExtensionRequested = true;
    return HttpResponse.json({
      success: true,
      newTrialEndsAt: new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString(),
      message: 'Prueba extendida por 7 días adicionales.',
    });
  }),

  http.post(`${BASE_URL}/billing/checkout-sessions`, async ({ request }) => {
    const err = await applyDevMiddleware(request);
    if (err) return err;
    return HttpResponse.json({
      checkoutUrl: 'https://checkout.wompi.co/l/mock-checkout-session-12345',
    });
  }),

  http.post(`${BASE_URL}/billing/portal-sessions`, async ({ request }) => {
    const err = await applyDevMiddleware(request);
    if (err) return err;
    return HttpResponse.json({
      portalUrl: 'https://billing.modasmedellin.co/portal/mock-session-abc',
    });
  }),

  http.post(`${BASE_URL}/billing/subscription/cancel`, async ({ request }) => {
    const err = await applyDevMiddleware(request);
    if (err) return err;
    mockDevState.setSubscriptionLifecycle('canceled');
    return HttpResponse.json({
      message: 'Suscripción cancelada. Conservarás acceso hasta el final del periodo.',
    });
  }),

  http.post(`${BASE_URL}/billing/subscription/reactivate`, async ({ request }) => {
    const err = await applyDevMiddleware(request);
    if (err) return err;
    mockDevState.setSubscriptionLifecycle('trialing_day_1');
    return HttpResponse.json({
      message: 'Suscripción reactivada con éxito.',
    });
  }),

  // =========================================================================
  // 10. ONBOARDING
  // =========================================================================
  http.get(`${BASE_URL}/onboarding/progress`, async ({ request }) => {
    const err = await applyDevMiddleware(request);
    if (err) return err;
    const completedCount = db.onboardingSteps.filter((s) => s.completed).length;
    return HttpResponse.json({
      steps: db.onboardingSteps,
      percentage: Math.round((completedCount / db.onboardingSteps.length) * 100),
      isCompleted: completedCount === db.onboardingSteps.length,
    });
  }),

  http.patch(`${BASE_URL}/onboarding/steps/:id`, async ({ params, request }) => {
    const err = await applyDevMiddleware(request);
    if (err) return err;

    const step = db.onboardingSteps.find((s) => s.id === params['id']);
    if (!step) {
      return HttpResponse.json(
        { code: 'not_found', message: 'Paso no encontrado.', requestId: `req_${Date.now()}` },
        { status: 404 }
      );
    }

    const body = (await request.json().catch(() => ({}))) as { completed?: boolean };
    if (body.completed !== undefined) {
      step.completed = body.completed;
    }
    return HttpResponse.json(step);
  }),

  // =========================================================================
  // 11. TIENDA PÚBLICA (COMMERCE)
  // =========================================================================
  http.get(`${BASE_URL}/store/config`, async ({ request }) => {
    const err = await applyDevMiddleware(request);
    if (err) return err;
    const tenant = db.tenants[0]!;
    return HttpResponse.json({
      name: tenant.name,
      subdomain: tenant.subdomain,
      currency: tenant.currency,
      timezone: tenant.timezone,
      phone: tenant.phone,
      email: tenant.email,
      address: tenant.address,
      legal: {
        legalName: tenant.name,
        nit: tenant.nit,
        returnPolicyDays: 5,
        consumerProtectionNotice: 'Ley 1480 de 2011 y Estatuto del Consumidor Colombia. Precios incluyen IVA.',
      },
    });
  }),

  http.get(`${BASE_URL}/store/categories`, async ({ request }) => {
    const err = await applyDevMiddleware(request);
    if (err) return err;
    return HttpResponse.json({ items: db.categories });
  }),

  http.get(`${BASE_URL}/store/products`, async ({ request }) => {
    const err = await applyDevMiddleware(request);
    if (err) return err;

    const url = new URL(request.url);
    const category = url.searchParams.get('category');
    const search = url.searchParams.get('q')?.toLowerCase();
    const inStock = url.searchParams.get('inStock');
    const minPrice = url.searchParams.get('minPrice') ? parseFloat(url.searchParams.get('minPrice')!) : undefined;
    const maxPrice = url.searchParams.get('maxPrice') ? parseFloat(url.searchParams.get('maxPrice')!) : undefined;
    const cursor = url.searchParams.get('cursor');
    const limit = parseInt(url.searchParams.get('limit') || '20', 10);

    let filtered = [...db.products];
    if (category) {
      filtered = filtered.filter((p) => p.category === category || p.tags?.includes(category));
    }
    if (search) {
      filtered = filtered.filter(
        ((p as any).name?.toLowerCase().includes(search) || (p as any).descriptionHtml?.toLowerCase().includes(search))
      );
    }
    if (inStock === 'true') {
      filtered = filtered.filter((p) => p.availabilityStatus === 'in_stock');
    }
    if (minPrice !== undefined) {
      filtered = filtered.filter((p) => p.priceCop >= minPrice);
    }
    if (maxPrice !== undefined) {
      filtered = filtered.filter((p) => p.priceCop <= maxPrice);
    }

    const priceRanges = [
      { label: 'Menos de $100.000', min: 0, max: 100000, count: db.products.filter((p) => p.priceCop < 100000).length },
      { label: '$100.000 a $250.000', min: 100000, max: 250000, count: db.products.filter((p) => p.priceCop >= 100000 && p.priceCop <= 250000).length },
      { label: 'Más de $250.000', min: 250000, max: 1000000, count: db.products.filter((p) => p.priceCop > 250000).length },
    ];

    const startIndex = cursor ? Math.max(0, filtered.findIndex((p) => p.id === cursor) + 1) : 0;
    const items = filtered.slice(startIndex, startIndex + limit);
    const nextCursor = startIndex + limit < filtered.length ? items[items.length - 1]?.id : null;

    return HttpResponse.json({
      items,
      nextCursor,
      facets: [],
      priceRange: { minCop: 0, maxCop: 1000000 },
    });
  }),

  http.get(`${BASE_URL}/store/products/:slug`, async ({ params, request }) => {
    const err = await applyDevMiddleware(request);
    if (err) return err;

    let product = db.products.find((p) => p.slug === params['slug'] || p.id === params['slug']);
    if (!product && (params['slug'] === 'chaqueta-cuero-negra' || params['slug'] === 'prod_1')) {
      product = {
        id: 'prod_1',
        slug: 'chaqueta-cuero-negra',
        name: 'Chaqueta de Cuero Negra',
        sku: 'CH-N-100',
        category: { id: 'cat-marroquineria', slug: 'marroquineria', name: 'Marroquinería' },
        descriptionHtml: '<p>Chaqueta 100% cuero genuino con forro térmico interno.</p>',
        priceCop: 250000,
        availabilityStatus: 'in_stock',
        images: [{ url: 'https://placehold.co/400x400', altText: 'Chaqueta' }],
        variants: [
          { id: 'var_m', sku: 'CH-N-M', attributes: { size: 'Talla M' }, priceCop: 250000, isAvailable: true },
          { id: 'var_l', sku: 'CH-N-L', attributes: { size: 'Talla L' }, priceCop: 250000, isAvailable: false },
        ],
        relatedProducts: [],
        estimatedDelivery: '2-4 días hábiles',
      } as any;
    }
    if (!product) {
      return HttpResponse.json(
        { code: 'not_found', message: 'Producto no encontrado.', requestId: `req_${Date.now()}` },
        { status: 404 }
      );
    }
    return HttpResponse.json(product);
  }),

  http.get(`${BASE_URL}/store/search/suggestions`, async ({ request }) => {
    const err = await applyDevMiddleware(request);
    if (err) return err;

    const url = new URL(request.url);
    const query = url.searchParams.get('q')?.toLowerCase() || '';

    if (!query) {
      return HttpResponse.json({ items: [] });
    }

    const suggestions = db.products
      .filter((p) => p.name.toLowerCase().includes(query))
      .slice(0, 6)
      .map((p) => ({
        id: p.id,
        slug: p.slug,
        name: p.name,
        priceCop: p.priceCop,
        imageUrl: p.images[0]?.url || '',
      }));

    return HttpResponse.json({ products: suggestions, categories: [] });
  }),

  // =========================================================================
  // 12. CARRITO DE COMPRAS OPACO
  // =========================================================================
  http.post(`${BASE_URL}/store/carts`, async ({ request }) => {
    const err = await applyDevMiddleware(request);
    if (err) return err;

    const cartId = `cart_${Math.random().toString(36).substring(2, 12)}`;
    const newCart = {
      id: cartId,
      items: [],
      subtotal: 0,
      tax: 0,
      total: 0,
      currency: 'COP',
      warnings: [],
      updatedAt: new Date().toISOString(),
    };
    db.carts.set(cartId, newCart);
    return HttpResponse.json(newCart, { status: 201 });
  }),

  http.get(`${BASE_URL}/store/carts/:id`, async ({ params, request }) => {
    const err = await applyDevMiddleware(request);
    if (err) return err;

    const cartId = params['id'] as string;
    let cart = db.carts.get(cartId);
    if (!cart) {
      cart = {
        id: cartId,
        lines: [
          {
            id: 'line_1',
            productId: 'prod_1',
            productName: 'Chaqueta de Cuero Negra',
            variantId: 'var_m',
            variantName: 'Talla M',
            quantity: 1,
            unitPriceCop: 250000,
            totalPriceCop: 250000,
            stock: 2,
          },
        ],
        items: [
          {
            id: 'line_1',
            productId: 'prod_1',
            productName: 'Chaqueta de Cuero Negra',
            variantId: 'var_m',
            variantName: 'Talla M',
            quantity: 1,
            unitPriceCop: 250000,
            totalPriceCop: 250000,
            stock: 2,
          },
        ],
        subtotalCop: 250000,
        subtotal: 250000,
        taxAmountCop: 0,
        tax: 0,
        totalCop: 250000,
        total: 250000,
        currency: 'COP',
        warnings: [],
        updatedAt: new Date().toISOString(),
      };
      db.carts.set(cartId, cart);
    }
    return HttpResponse.json(cart);
  }),

  http.post(`${BASE_URL}/store/carts/:id/items`, async ({ params, request }) => {
    const err = await applyDevMiddleware(request);
    if (err) return err;

    const cartId = params['id'] as string;
    let cart = db.carts.get(cartId) as any;
    if (!cart) {
      cart = {
        id: cartId,
        lines: [],
        items: [],
        subtotalCop: 0,
        taxAmountCop: 0,
        totalCop: 0,
        warnings: [],
      };
      db.carts.set(cartId, cart);
    }

    const body = (await request.json().catch(() => ({}))) as {
      productId?: string;
      variantId?: string;
      quantity?: number;
    };

    const product = db.products.find((p) => p.id === body.productId);
    if (!product) {
      return HttpResponse.json(
        { code: 'not_found', message: 'Producto no encontrado.', requestId: `req_${Date.now()}` },
        { status: 404 }
      );
    }

    const requestedQty = body.quantity || 1;
    const warnings: { code: string; message: string }[] = [];

    const existingIndex = (cart.lines || cart.items || []).findIndex(
      (it: { productId: string; variantId?: string }) => it.productId === product.id && it.variantId === body.variantId
    );

    if (existingIndex >= 0 && cart.items && cart.items[existingIndex]) {
      const existing = cart.items[existingIndex]!;
      existing.quantity += requestedQty;
      existing.subtotal = existing.quantity * (existing.unitPrice || product.priceCop);
    } else {
      if (!cart.items) cart.items = [];
      cart.items.push({
        id: `ci_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        productId: product.id,
        variantId: body.variantId,
        productName: product.name,
        unitPrice: product.priceCop,
        quantity: requestedQty,
        subtotal: product.priceCop * requestedQty,
      });
    }

    const subtotal = (cart.items || []).reduce((sum: number, it: { subtotal: number }) => sum + (it.subtotal || 0), 0);
    const tax = Math.round(subtotal * 0.19);
    cart.subtotalCop = subtotal;
    cart.taxAmountCop = tax;
    cart.totalCop = subtotal + tax;
    cart.warnings = warnings;

    return HttpResponse.json(cart);
  }),

  // =========================================================================
  // 13. CHECKOUT CON IDEMPOTENCY-KEY Y ESCENARIOS SIMULADOS
  // =========================================================================
  http.post(`${BASE_URL}/store/checkouts`, async ({ request }) => {
    const err = await applyDevMiddleware(request);
    if (err) return err;

    const body = (await request.json().catch(() => ({}))) as { cartId?: string };
    const cart = body.cartId ? db.carts.get(body.cartId) : undefined;

    const checkoutId = `chk_${Math.random().toString(36).substring(2, 12)}`;
    const draft = {
      id: checkoutId,
      cartId: body.cartId || `cart_${Date.now()}`,
      totalCop: cart?.totalCop || 0,
      status: 'open' as const,
      createdAt: new Date().toISOString(),
    };

    db.checkouts.set(checkoutId, draft);
    return HttpResponse.json(draft, { status: 201 });
  }),

  http.get(`${BASE_URL}/store/checkouts/:id`, async ({ params, request }) => {
    const err = await applyDevMiddleware(request);
    if (err) return err;

    const draft = db.checkouts.get(params['id'] as string);
    if (!draft) {
      return HttpResponse.json(
        { code: 'not_found', message: 'Checkout no encontrado.', requestId: `req_${Date.now()}` },
        { status: 404 }
      );
    }
    return HttpResponse.json(draft);
  }),

  http.get(`${BASE_URL}/store/checkouts/:id/delivery-options`, async ({ request }) => {
    const err = await applyDevMiddleware(request);
    if (err) return err;

    return HttpResponse.json({
      items: [
        { id: 'del-standard', name: 'Envío Estándar Nacional', price: 12000, estimatedDays: '2-4 días hábiles' },
        { id: 'del-express', name: 'Envío Express Área Metropolitana', price: 18000, estimatedDays: 'Mismo día / 24 horas' },
        { id: 'del-store', name: 'Recoger en Tienda (El Poblado, Medellín)', price: 0, estimatedDays: 'Inmediato' },
      ],
    });
  }),

  http.get(`${BASE_URL}/store/checkouts/:id/payment-methods`, async ({ request }) => {
    const err = await applyDevMiddleware(request);
    if (err) return err;

    return HttpResponse.json({
      items: [
        { id: 'hosted_redirect', name: 'Wompi / PSE / Tarjeta Crédito', type: 'hosted_redirect' },
        { id: 'cash_on_delivery', name: 'Pago Contra Entrega en Efectivo', type: 'cash_on_delivery' },
        { id: 'bank_transfer', name: 'Transferencia Bancolombia / Nequi', type: 'bank_transfer' },
      ],
    });
  }),

  http.post(`${BASE_URL}/store/checkouts/:id/complete`, async ({ params, request }) => {
    const err = await applyDevMiddleware(request);
    if (err) return err;

    const idempotencyKey = request.headers.get('Idempotency-Key');
    if (idempotencyKey && db.idempotentOrders.has(idempotencyKey)) {
      // Devolver exactamente el mismo pedido si se repite la clave
      return HttpResponse.json(db.idempotentOrders.get(idempotencyKey));
    }

    const dev = mockDevState.getState();
    const scenario = dev.checkoutScenario;

    // Escenarios simulados
    if (scenario === 'stock_exhausted') {
      return HttpResponse.json(
        { code: 'out_of_stock', message: 'Uno de los productos se agotó durante el proceso de pago.', requestId: `req_${Date.now()}` },
        { status: 422 }
      );
    }
    if (scenario === 'price_changed') {
      return HttpResponse.json(
        { code: 'price_changed', message: 'El precio de un artículo ha cambiado. Revisa tu carrito antes de continuar.', requestId: `req_${Date.now()}` },
        { status: 422 }
      );
    }
    if (scenario === 'out_of_coverage') {
      return HttpResponse.json(
        { code: 'delivery_unavailable', message: 'No tenemos cobertura de entrega para el municipio seleccionado.', requestId: `req_${Date.now()}` },
        { status: 422 }
      );
    }
    if (scenario === 'payment_rejected') {
      return HttpResponse.json(
        { code: 'payment_declined', message: 'La pasarela de pago rechazó la transacción.', requestId: `req_${Date.now()}` },
        { status: 422 }
      );
    }

    const body = (await request.json().catch(() => ({}))) as {
      customerName?: string;
      customerEmail?: string;
      customerPhone?: string;
      paymentMethod?: 'hosted_redirect' | 'cash_on_delivery' | 'bank_transfer' | 'cash_voucher';
      shippingAddress?: {
        address: string;
        city: string;
        department: string;
        country: string;
      };
    };

    const draft = db.checkouts.get(params['id'] as string);
    const orderNumber = `ORD-2026-${1000 + db.orders.length + 1}`;
    const orderId = `ord_completed_${Date.now()}`;

    const newOrder: Order = {
      id: orderId,
      orderNumber,
      contactId: 'con_5001',
      contactName: body.customerName || 'Cliente Tienda',
      contactPhone: body.customerPhone || '+57 300 000 0000',
      shippingAddress: {
        addressLine: body.shippingAddress?.address || 'Calle 10 # 43E-12',
        city: body.shippingAddress?.city || 'Medellín',
        department: body.shippingAddress?.department || 'Antioquia',
      },
      itemsCount: 1,
      totalCop: draft?.totalCop || 224910,
      orderStatus: 'confirmed',
      paymentMethodKind: body.paymentMethod || 'cash_on_delivery',
      paymentStatus: body.paymentMethod === 'cash_on_delivery' || scenario === 'cash_on_delivery' || scenario === 'payment_pending' ? 'pending' : 'paid',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    db.orders.unshift(newOrder);

    if (idempotencyKey) {
      db.idempotentOrders.set(idempotencyKey, newOrder);
    }

    return HttpResponse.json(newOrder, { status: 201 });
  }),

  http.get(`${BASE_URL}/store/orders/:id`, async ({ params, request }) => {
    const err = await applyDevMiddleware(request);
    if (err) return err;

    const order = db.orders.find((o) => o.id === params['id'] || o.orderNumber === params['id']);
    if (!order) {
      return HttpResponse.json(
        { code: 'not_found', message: 'Pedido no encontrado.', requestId: `req_${Date.now()}` },
        { status: 404 }
      );
    }
    return HttpResponse.json(order);
  }),

  // =========================================================================
  // 14. ASISTENTE VIRTUAL PÚBLICO (STREAMING SSE Y HANDOFF)
  // =========================================================================
  http.post(`${BASE_URL}/store/assistant/messages`, async ({ request }) => {
    const err = await applyDevMiddleware(request);
    if (err) return err;

    const body = (await request.json().catch(() => ({}))) as { message?: string; conversationToken?: string };
    const text = body.message?.toLowerCase() || '';

    // Si la función está bloqueada
    if (mockDevState.getState().blockedFeatures['store.assistant']) {
      return HttpResponse.json(
        { code: 'feature_not_in_plan', message: 'El asistente no está disponible en este momento.', requestId: `req_${Date.now()}` },
        { status: 402 }
      );
    }

    // Construcción de streaming de bloques tipados
    const stream = new ReadableStream({
      async start(controller) {
        const encoder = new TextEncoder();

        const emitBlock = (block: Record<string, unknown>) => {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(block)}\n\n`));
        };

        if (text.includes('asesor') || text.includes('humano')) {
          emitBlock({ type: 'text_chunk', text: 'Con gusto te comunicaré con un asesor de nuestro equipo comercial.' });
          emitBlock({ type: 'handoff', reason: 'customer_requested_human', conversationToken: 'tok_handoff_123' });
        } else if (text.includes('zapato') || text.includes('calzado')) {
          const sampleProd = db.products[0]!;
          emitBlock({ type: 'text_chunk', text: 'Te recomiendo nuestro modelo más vendido en cuero artesanal:' });
          emitBlock({
            type: 'product_card',
            product: {
              id: sampleProd.id,
              slug: sampleProd.slug,
              name: sampleProd.name,
              priceCop: sampleProd.priceCop,
              imageUrl: sampleProd.images[0]?.url || '',
            },
          });
          emitBlock({
            type: 'quick_replies',
            options: ['Ver más calzado', 'Consultar tallas', '¿Tienen envíos gratis?'],
          });
        } else if (text.includes('desconocido') || text.includes('xyz123')) {
          emitBlock({
            type: 'unknown_answer',
            message: 'No encontré esa información en nuestro catálogo actual. ¿Deseas hablar con un asesor?',
          });
          emitBlock({
            type: 'quick_replies',
            options: ['Hablar con un asesor', 'Ver categorías populares'],
          });
        } else {
          emitBlock({ type: 'text_chunk', text: '¡Hola! Puedo orientarte sobre nuestros productos de cuero, tallas y envíos en Colombia.' });
          emitBlock({
            type: 'quick_replies',
            options: ['Calzado formal', 'Bolsos y morrales', 'Billeteras', 'Hablar con asesor'],
          });
        }

        controller.enqueue(encoder.encode('event: done\ndata: {}\n\n'));
        controller.close();
      },
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
      },
    });
  }),

  http.post(`${BASE_URL}/store/assistant/handoff`, async ({ request }) => {
    const err = await applyDevMiddleware(request);
    if (err) return err;

    return HttpResponse.json({
      status: 'transferred',
      conversationId: 'conv-1',
      conversationToken: 'tok_active_advisor_session',
      assignedAgent: 'Mateo Giraldo',
      message: 'Te hemos transferido exitosamente con Mateo de nuestro equipo comercial.',
    });
  }),

  http.get(`${BASE_URL}/store/assistant/conversations/:id/events`, async () => {
    const stream = new ReadableStream({
      start(controller) {
        const encoder = new TextEncoder();
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: 'connected', time: new Date().toISOString() })}\n\n`));
      },
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
      },
    });
  }),

  // =========================================================================
  // 15. CANAL DE EVENTOS SSE DEL PANEL (/events)
  // =========================================================================
  http.get(`${BASE_URL}/events`, async () => {
    const stream = new ReadableStream({
      start(controller) {
        const encoder = new TextEncoder();
        controller.enqueue(
          encoder.encode(
            `event: ping\ndata: ${JSON.stringify({ timestamp: new Date().toISOString() })}\n\n`
          )
        );
      },
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
      },
    });
  }),
];
