import { z } from 'zod';
import type { JsonResponse, RouteModule } from '../../../http/contract/routeKit.js';
import { addCartItem, createCart, getCart, removeCartItem, updateCartItem, type CartDeps } from '../application/cartUseCases.js';
import { completeCheckout } from '../application/completeCheckout.js';
import {
  createCheckoutDraft,
  getCheckoutDeliveryOptions,
  getCheckoutPaymentMethods,
  listPublicStoreExtensions,
  updateCheckoutDraft,
} from '../application/checkoutUseCases.js';

const idParams = z.object({ id: z.string().min(1).max(200) });
const itemParams = z.object({ id: z.string().min(1).max(200), itemId: z.string().min(1).max(200) });

/**
 * Carritos y borradores de checkout de la tienda pública (sin sesión). El negocio sale del host (`request.host`), nunca del
 * cuerpo ni de la URL: el id de un carrito o borrador de otra tienda es 404 `not_found`. La IP (`request.ip`, la real con
 * `TRUST_PROXY`) solo sirve para limitar la creación de carritos y borradores; se guarda su HMAC, no la IP.
 */
export const createCartRoutes =
  (deps: CartDeps): RouteModule =>
  (app, kit) => {
    kit.define(app, 'createCart', async (request, reply) => {
      const body: JsonResponse<'createCart', 201> = await createCart(deps, request.host, request.ip);
      return reply.code(201).send(body);
    });

    kit.define(app, 'getCart', async (request) => {
      const { id } = idParams.parse(request.params);
      const body: JsonResponse<'getCart', 200> = await getCart(deps, request.host, id);
      return body;
    });

    kit.define(app, 'addCartItem', async (request) => {
      const { id } = idParams.parse(request.params);
      const body: JsonResponse<'addCartItem', 200> = await addCartItem(deps, request.host, id, request.body);
      return body;
    });

    kit.define(app, 'updateCartItem', async (request) => {
      const { id, itemId } = itemParams.parse(request.params);
      const body: JsonResponse<'updateCartItem', 200> = await updateCartItem(deps, request.host, id, itemId, request.body);
      return body;
    });

    kit.define(app, 'removeCartItem', async (request) => {
      const { id, itemId } = itemParams.parse(request.params);
      const body: JsonResponse<'removeCartItem', 200> = await removeCartItem(deps, request.host, id, itemId);
      return body;
    });

    kit.define(app, 'listPublicStoreExtensions', async (request) => {
      const body: JsonResponse<'listPublicStoreExtensions', 200> = await listPublicStoreExtensions(deps, request.host);
      return body;
    });

    kit.define(app, 'createCheckoutDraft', async (request, reply) => {
      const body: JsonResponse<'createCheckoutDraft', 201> = await createCheckoutDraft(deps, request.host, request.ip, request.body);
      return reply.code(201).send(body);
    });

    kit.define(app, 'updateCheckoutDraft', async (request) => {
      const { id } = idParams.parse(request.params);
      const body: JsonResponse<'updateCheckoutDraft', 200> = await updateCheckoutDraft(deps, request.host, id, request.body);
      return body;
    });

    kit.define(app, 'completeCheckout', async (request) => {
      const { id } = idParams.parse(request.params);
      const key = request.headers['idempotency-key'];
      const body: JsonResponse<'completeCheckout', 200> = await completeCheckout(deps, request.host, request.ip, id, typeof key === 'string' ? key : undefined);
      return body;
    });

    kit.define(app, 'getCheckoutDeliveryOptions', async (request) => {
      const { id } = idParams.parse(request.params);
      const body: JsonResponse<'getCheckoutDeliveryOptions', 200> = await getCheckoutDeliveryOptions(deps, request.host, id);
      return body;
    });

    kit.define(app, 'getCheckoutPaymentMethods', async (request) => {
      const { id } = idParams.parse(request.params);
      const body: JsonResponse<'getCheckoutPaymentMethods', 200> = await getCheckoutPaymentMethods(deps, request.host, id);
      return body;
    });
  };
