import { z } from 'zod';
import type { JsonResponse, RouteModule } from '../../../http/contract/routeKit.js';
import { unauthenticated } from '../../../shared/errors.js';
import { createOrderAccessSession, getOrder, getStoreOrder, listOrders, updateOrderStatus, type OrderDeps } from '../application/useCases.js';

const idParams = z.object({ id: z.string().min(1).max(200) });
const listQuery = z.object({
  status: z.enum(['pending_confirmation', 'confirmed', 'preparing', 'shipped', 'delivered', 'cancelled', 'returned']).optional(),
  paymentStatus: z.enum(['pending', 'authorized', 'paid', 'failed', 'expired', 'pay_on_delivery', 'refunded', 'partially_refunded']).optional(),
  contactId: z.string().max(200).optional(),
  q: z.string().optional(),
  cursor: z.string().max(500).optional(),
  limit: z.coerce.number().int().min(1).max(500).optional(),
});

/** Una cookie por pedido: quien compra varias veces puede abrir cada una sin que se pisen. */
const sessionCookieName = (orderId: string): string => `order_${orderId}`;

/**
 * Pedidos del panel (negocio del token) y consulta pública del pedido (negocio del host). La tienda lee el pedido con una
 * sesión corta en cookie `httpOnly` que sale del `orderAccessToken` de `completeCheckout`.
 */
export const createOrderRoutes =
  (deps: OrderDeps, options: { cookieSecure: boolean }): RouteModule =>
  (app, kit) => {
    kit.define(app, 'listOrders', async (request) => {
      if (!request.auth) throw unauthenticated();
      const body: JsonResponse<'listOrders', 200> = await listOrders(deps, request.auth.tenantId, listQuery.parse(request.query));
      return body;
    });

    kit.define(app, 'getOrder', async (request) => {
      if (!request.auth) throw unauthenticated();
      const { id } = idParams.parse(request.params);
      const body: JsonResponse<'getOrder', 200> = await getOrder(deps, request.auth.tenantId, id);
      return body;
    });

    kit.define(app, 'updateOrderStatus', async (request) => {
      if (!request.auth) throw unauthenticated();
      const { id } = idParams.parse(request.params);
      const body: JsonResponse<'updateOrderStatus', 200> = await updateOrderStatus(
        deps,
        { tenantId: request.auth.tenantId, role: request.auth.role },
        id,
        request.body,
      );
      return body;
    });

    kit.define(app, 'createOrderAccessSession', async (request, reply) => {
      const { id } = idParams.parse(request.params);
      const session = await createOrderAccessSession(deps, request.host, id, request.body.orderAccessToken);
      reply.setCookie(sessionCookieName(id), session.value, {
        httpOnly: true,
        secure: options.cookieSecure,
        sameSite: 'lax',
        path: `${kit.prefix}/store/orders`,
        expires: session.expiresAt,
      });
      const body: JsonResponse<'createOrderAccessSession', 200> = { message: 'Sesión de consulta de pedido autorizada.' };
      return body;
    });

    kit.define(app, 'getStoreOrder', async (request) => {
      const { id } = idParams.parse(request.params);
      const body: JsonResponse<'getStoreOrder', 200> = await getStoreOrder(deps, request.host, id, request.cookies[sessionCookieName(id)]);
      return body;
    });
  };
