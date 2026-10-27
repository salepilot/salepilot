import { http, HttpResponse } from 'msw';
import { db } from './db';
import { getDevState, getServerTime } from './devState';

export const handlers = [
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

  // 19. GET /orders
  http.get('/api/v1/orders', () => {
    return HttpResponse.json({ items: db.orders.slice(0, 20), nextCursor: 'cur_orders_2' });
  }),

  // 20. GET /orders/{id}
  http.get('/api/v1/orders/:id', ({ params }) => {
    const order = db.orders.find((o) => o.id === params.id);
    if (!order) {
      return HttpResponse.json({ code: 'not_found', message: 'Pedido no encontrado', requestId: 'req_404' }, { status: 404 });
    }
    return HttpResponse.json(order);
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

  // 43. GET /store/config
  http.get('/api/v1/store/config', ({ request }) => {
    const xForwardedHost = request.headers.get('x-forwarded-host');
    const xTenantSlug = request.headers.get('x-tenant-slug');
    const hostHeader = request.headers.get('host');
    const url = new URL(request.url);
    const queryTenant = url.searchParams.get('tenant') || url.searchParams.get('slug');
    const host = xForwardedHost || xTenantSlug || queryTenant || hostHeader || url.hostname || '';
    const dev = getDevState();

    // Resolver por slug en el host
    const tenant = db.tenants.find((t) =>
      host.includes(t.slug) ||
      host.includes(`${t.slug}.localhost`) ||
      t.slug === host ||
      t.slug === queryTenant ||
      t.slug === xTenantSlug
    );

    if (!tenant) {
      return HttpResponse.json(
        { code: 'store_not_found', message: 'Tienda no encontrada para este host', requestId: 'req_404' },
        { status: 404 }
      );
    }

    return HttpResponse.json({
      id: tenant.id,
      name: tenant.name,
      slug: tenant.slug,
      status: dev.storeStatus,
      storeStatus: dev.storeStatus,
      currency: tenant.currency,
      country: tenant.country,
      timezone: 'America/Bogota',
      legal: {
        legalName: dev.storeSettings.legalName,
        nit: dev.storeSettings.nit,
        address: dev.storeSettings.address,
        phone: dev.storeSettings.phone,
        email: dev.storeSettings.email,
      },
      policies: {
        privacy: 'https://ejemplo.co/privacidad',
        returns: 'https://ejemplo.co/devoluciones',
        terms: 'https://ejemplo.co/terminos',
      },
      shippingMethods: [{ id: 'ship_nat', name: 'Envío Nacional', priceCop: 15000, estimatedDays: '2-4 días' }],
      paymentMethods: [{ id: 'pay_card', type: 'hosted_redirect', name: 'Wompi / Tarjeta / PSE' }],
    });
  }),

  // 44. GET /store/categories
  http.get('/api/v1/store/categories', () => {
    return HttpResponse.json({ items: db.categories });
  }),

  // 45. GET /store/products
  http.get('/api/v1/store/products', ({ request }) => {
    const url = new URL(request.url);
    const category = url.searchParams.get('category');
    let items = db.products;
    if (category) {
      items = items.filter((p) => p.category.toLowerCase() === category.toLowerCase());
    }
    return HttpResponse.json({
      items: items.slice(0, 24),
      nextCursor: items.length > 24 ? 'cur_prod_2' : null,
      facets: {
        categories: db.categories.map((c) => ({ name: c.name, count: c.productCount })),
        priceRange: { min: 45000, max: 295000 },
      },
    });
  }),

  // 46. GET /store/products/{slug}
  http.get('/api/v1/store/products/:slug', ({ params }) => {
    const prod = db.products.find((p) => p.slug === params.slug || p.id === params.slug);
    if (!prod) {
      return HttpResponse.json({ code: 'not_found', message: 'Producto no encontrado', requestId: 'req_404' }, { status: 404 });
    }
    return HttpResponse.json(prod);
  }),

  // 47. GET /store/search/suggestions
  http.get('/api/v1/store/search/suggestions', ({ request }) => {
    const url = new URL(request.url);
    const q = (url.searchParams.get('q') || '').toLowerCase();
    const suggestions = db.products
      .filter((p) => p.name.toLowerCase().includes(q))
      .slice(0, 5)
      .map((p) => p.name);
    return HttpResponse.json({ suggestions });
  }),

  // 48. POST /store/carts
  http.post('/api/v1/store/carts', () => {
    const cartId = `cart_${Date.now()}`;
    const cart = { id: cartId, items: [], subtotalCop: 0, totalCop: 0, currency: 'COP' };
    db.carts.set(cartId, cart);
    return HttpResponse.json(cart, { status: 201 });
  }),

  // 49. GET /store/carts/{id}
  http.get('/api/v1/store/carts/:id', ({ params }) => {
    const cart = db.carts.get(String(params.id)) || {
      id: params.id,
      items: [],
      subtotalCop: 0,
      totalCop: 0,
      currency: 'COP',
    };
    return HttpResponse.json(cart);
  }),

  // 50. POST /store/carts/{id}/items
  http.post('/api/v1/store/carts/:id/items', async ({ params, request }) => {
    const body = (await request.json().catch(() => ({}))) as { productId?: string; quantity?: number; variantId?: string };
    const cartId = String(params.id);
    let cart = db.carts.get(cartId);
    if (!cart) {
      cart = { id: cartId, items: [], subtotalCop: 0, totalCop: 0, currency: 'COP' };
      db.carts.set(cartId, cart);
    }
    const prod = db.products.find((p) => p.id === body?.productId);
    if (prod) {
      cart.items.push({
        id: `line_${Date.now()}`,
        productId: prod.id,
        name: prod.name,
        priceCop: prod.priceCop,
        quantity: body?.quantity || 1,
        variantId: body?.variantId || null,
      });
    }
    cart.subtotalCop = cart.items.reduce((acc: number, item: any) => acc + item.priceCop * item.quantity, 0);
    cart.totalCop = cart.subtotalCop;
    return HttpResponse.json(cart);
  }),

  // 51. PATCH /store/carts/{id}/items/{itemId}
  http.patch('/api/v1/store/carts/:id/items/:itemId', async ({ params, request }) => {
    const cart = db.carts.get(String(params.id));
    if (!cart) {
      return HttpResponse.json({ code: 'not_found', message: 'Carrito no encontrado', requestId: 'req_404' }, { status: 404 });
    }
    const body = (await request.json().catch(() => ({}))) as { quantity?: number };
    const item = cart.items.find((i: any) => i.id === params.itemId);
    if (item && typeof body?.quantity === 'number') {
      item.quantity = body.quantity;
    }
    cart.subtotalCop = cart.items.reduce((acc: number, i: any) => acc + i.priceCop * i.quantity, 0);
    cart.totalCop = cart.subtotalCop;
    return HttpResponse.json(cart);
  }),

  // 52. DELETE /store/carts/{id}/items/{itemId}
  http.delete('/api/v1/store/carts/:id/items/:itemId', ({ params }) => {
    const cart = db.carts.get(String(params.id));
    if (!cart) {
      return HttpResponse.json({ code: 'not_found', message: 'Carrito no encontrado', requestId: 'req_404' }, { status: 404 });
    }
    cart.items = cart.items.filter((i: any) => i.id !== params.itemId);
    cart.subtotalCop = cart.items.reduce((acc: number, i: any) => acc + i.priceCop * i.quantity, 0);
    cart.totalCop = cart.subtotalCop;
    return HttpResponse.json(cart);
  }),

  // 53. POST /store/checkouts
  http.post('/api/v1/store/checkouts', async ({ request }) => {
    const body = (await request.json().catch(() => ({}))) as { cartId?: string };
    const checkoutId = `chk_${Date.now()}`;
    const checkout = {
      id: checkoutId,
      cartId: body?.cartId || 'cart_1',
      status: 'draft',
      totalCop: 150000,
      currency: 'COP',
    };
    db.checkouts.set(checkoutId, checkout);
    return HttpResponse.json(checkout, { status: 201 });
  }),

  // 54. PATCH /store/checkouts/{id}
  http.patch('/api/v1/store/checkouts/:id', async ({ params, request }) => {
    const chk = db.checkouts.get(String(params.id));
    if (!chk) {
      return HttpResponse.json({ code: 'not_found', message: 'Checkout no encontrado', requestId: 'req_404' }, { status: 404 });
    }
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    Object.assign(chk, body);
    return HttpResponse.json(chk);
  }),

  // 55. GET /store/checkouts/{id}/delivery-options
  http.get('/api/v1/store/checkouts/:id/delivery-options', () => {
    return HttpResponse.json({
      items: [
        { id: 'del_standard', name: 'Envío Estándar', priceCop: 12000, estimatedDays: '3 a 5 días hábiles' },
        { id: 'del_express', name: 'Envío Express (Medellín)', priceCop: 18000, estimatedDays: 'Mismo día' },
      ],
    });
  }),

  // 56. GET /store/checkouts/{id}/payment-methods
  http.get('/api/v1/store/checkouts/:id/payment-methods', () => {
    return HttpResponse.json({
      items: [
        { id: 'pay_wompi', type: 'hosted_redirect', name: 'Wompi (Tarjetas, PSE, Nequi)' },
        { id: 'pay_cod', type: 'cash_on_delivery', name: 'Pago contra entrega' },
      ],
    });
  }),

  // 57. POST /store/checkouts/{id}/complete
  http.post('/api/v1/store/checkouts/:id/complete', ({ request, params }) => {
    const dev = getDevState();
    const idempotencyKey = request.headers.get('Idempotency-Key');

    // Escenarios de error simulables
    if (dev.scenarios.outOfStockCheckout) {
      return HttpResponse.json({ code: 'stock_exhausted', message: 'Producto agotado durante el checkout', requestId: 'req_stock' }, { status: 409 });
    }
    if (dev.scenarios.priceChangedCheckout) {
      return HttpResponse.json({ code: 'price_changed', message: 'El precio ha cambiado durante el proceso', requestId: 'req_price' }, { status: 409 });
    }
    if (dev.scenarios.noCoverageAddress) {
      return HttpResponse.json({ code: 'no_coverage', message: 'Dirección sin cobertura de entrega', requestId: 'req_coverage' }, { status: 422 });
    }
    if (dev.scenarios.paymentRejected) {
      return HttpResponse.json({ code: 'payment_rejected', message: 'El pago ha sido rechazado por la pasarela', requestId: 'req_rejected' }, { status: 400 });
    }
    if (dev.scenarios.timeoutCheckout) {
      return HttpResponse.json({ code: 'gateway_timeout', message: 'Tiempo de espera agotado al conectar con el banco', requestId: 'req_timeout' }, { status: 504 });
    }

    // Idempotencia: si ya existe para este key, devolver el mismo resultado
    if (idempotencyKey && db.idempotentOrders.has(idempotencyKey)) {
      return HttpResponse.json(db.idempotentOrders.get(idempotencyKey));
    }

    const orderId = `ord_completed_${Date.now()}`;
    const result = {
      orderId,
      orderNumber: `PED-${Math.floor(Math.random() * 900000 + 100000)}`,
      checkoutId: params.id,
      paymentStatus: dev.scenarios.payOnDelivery ? 'pay_on_delivery' : dev.scenarios.paymentPending ? 'pending' : 'paid',
      redirectUrl: null,
    };

    if (idempotencyKey) {
      db.idempotentOrders.set(idempotencyKey, result);
    }

    return HttpResponse.json(result);
  }),

  // 58. POST /store/orders/{id}/access-sessions
  http.post('/api/v1/store/orders/:id/access-sessions', () => {
    return HttpResponse.json({ accessToken: 'store_order_token_xyz123' });
  }),

  // 59. GET /store/orders/{id}
  http.get('/api/v1/store/orders/:id', ({ params }) => {
    const order = db.orders.find((o) => o.id === params.id) || {
      id: params.id,
      orderNumber: `PED-${params.id}`,
      totalCop: 150000,
      currency: 'COP',
      orderStatus: 'confirmed',
      paymentStatus: 'paid',
      items: [{ productId: 'prod_1000', title: 'Producto', quantity: 1, price: 150000 }],
      createdAt: new Date().toISOString(),
    };
    return HttpResponse.json(order);
  }),

  // 60. POST /store/assistant/messages
  http.post('/api/v1/store/assistant/messages', async ({ request }) => {
    const body = (await request.json().catch(() => ({}))) as { text?: string };
    const text = body?.text?.toLowerCase() || '';

    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      start(controller) {
        if (text.includes('humano') || text.includes('asesor')) {
          controller.enqueue(encoder.encode('data: {"type":"text","content":"Entendido, te voy a transferir con un asesor humano."}\n\n'));
          controller.enqueue(encoder.encode('data: {"type":"handoff","message":"Transferencia iniciada"}\n\n'));
        } else if (text.includes('desconocido') || text.includes('xyz_no_sabe')) {
          controller.enqueue(encoder.encode('data: {"type":"text","content":"Lo siento, no lo sé. ¿Deseas que te comunique con un asesor?"}\n\n'));
        } else {
          controller.enqueue(encoder.encode(`data: {"type":"text","content":"¡Hola! Con gusto te asesoro sobre tu consulta: ${body?.text || ''}."}\n\n`));
          controller.enqueue(encoder.encode(`data: {"type":"products","products":[{"id":"prod_1000","name":"Producto Recomendado","priceCop":45000}]}\n\n`));
        }
        controller.enqueue(encoder.encode('data: [DONE]\n\n'));
        controller.close();
      },
    });

    return new HttpResponse(stream, { headers: { 'Content-Type': 'text/event-stream' } });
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
