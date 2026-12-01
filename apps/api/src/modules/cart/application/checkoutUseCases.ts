import { minimumOrderNotMet, notFound, validationFailed } from '../../../shared/errors.js';
import { newOpaqueId } from '../../../shared/ids.js';
import { enforceRateLimit } from '../../../shared/rateLimit/rateLimiter.js';
import {
  CART_CREATE_RATE_LIMIT,
  CART_LIMITS,
  PAYMENT_METHOD_IDS,
  PAYMENT_METHOD_NAMES,
  enabledDeliveryOptions,
  enabledPaymentKinds,
  minimumOrderViolation,
  paymentInstructions,
  shippingCostOf,
  validateCheckoutInput,
  type CartEvaluation,
  type CheckoutInput,
} from '../domain/rules.js';
import type { CheckoutDraftView, CheckoutRecord, ShopContext } from '../domain/types.js';
import { cartExpiryFrom, evaluateRecord, type CartDeps } from './cartUseCases.js';

const MINUTE_MS = 60_000;

const checkoutExpiryFrom = (now: Date): Date => new Date(now.getTime() + CART_LIMITS.checkoutTtlMinutes * MINUTE_MS);

/**
 * El borrador tal como lo ve el comprador. Lo elegido solo cuenta si sigue vigente en la tienda: una opción de entrega o un
 * método de pago que el negocio desactivó después se muestran como no elegidos. El total es el de los productos disponibles
 * más el envío de la opción elegida (0 si el subtotal alcanza el envío gratis); sin opción elegida, solo los productos.
 */
const toDraftView = (shop: ShopContext, draft: CheckoutRecord, evaluation: CartEvaluation): CheckoutDraftView => {
  const option = enabledDeliveryOptions(shop).find((candidate) => candidate.id === draft.deliveryOptionId);
  const shipping = option ? shippingCostOf(option, shop.purchaseRules, evaluation.totalCop) : 0;
  const payment = enabledPaymentKinds(shop).find((kind) => kind === draft.paymentMethodKind) ?? null;
  return {
    id: draft.id,
    cartId: draft.cartId,
    totalCop: evaluation.totalCop + shipping,
    status: draft.status,
    contact: { ...draft.contact },
    shippingAddress: { ...draft.shippingAddress },
    deliveryOptionId: option?.id ?? null,
    paymentMethodKind: payment,
    acceptTerms: draft.acceptTerms,
    acceptDataProcessing: draft.acceptDataProcessing,
    ...(draft.policiesVersion !== null ? { policiesVersion: draft.policiesVersion } : {}),
  };
};

/**
 * Un borrador solo se puede leer o cambiar mientras está abierto y vigente. Vencido, completado o de otra tienda: 404
 * `not_found`, sin distinguir cuál (el id no revela nada).
 */
export const openDraft = async (deps: CartDeps, tenantId: string, id: string, now: Date): Promise<CheckoutRecord> => {
  const draft = await deps.checkouts.find(tenantId, id, now);
  if (!draft || draft.status !== 'open') throw notFound();
  return draft;
};

/** Carrito del borrador, valorado con el catálogo de hoy. Su uso renueva el vencimiento del carrito. */
const cartOf = async (deps: CartDeps, tenantId: string, cartId: string, now: Date): Promise<CartEvaluation> => {
  const cart = await deps.carts.touch(tenantId, cartId, now, cartExpiryFrom(now));
  if (!cart) throw notFound();
  return evaluateRecord(deps, cart);
};

/** Un borrador necesita productos disponibles y alcanzar la compra mínima que definió el negocio. */
export const requireCompletable = (shop: ShopContext, evaluation: CartEvaluation): void => {
  if (evaluation.countableLines === 0) {
    throw validationFailed([{ field: 'cartId', error: 'Tu carrito no tiene productos disponibles para comprar.' }]);
  }
  const minimum = minimumOrderViolation(shop.purchaseRules, evaluation.totalCop);
  if (minimum !== null) throw minimumOrderNotMet(minimum, evaluation.totalCop);
};

export const createCheckoutDraft = async (
  deps: CartDeps,
  host: string,
  ip: string,
  input: { cartId: string },
): Promise<CheckoutDraftView> => {
  const shop = await deps.shops.resolve(host);
  await enforceRateLimit(deps.limiter, CART_CREATE_RATE_LIMIT, ip);
  const now = deps.clock.now();
  const evaluation = await cartOf(deps, shop.tenantId, input.cartId, now);
  requireCompletable(shop, evaluation);

  // Un carrito tiene un solo borrador abierto: pedirlo otra vez devuelve el mismo (y renueva su vigencia).
  const reuse = async (): Promise<CheckoutRecord | null> => {
    const open = await deps.checkouts.findOpenByCart(shop.tenantId, input.cartId, now);
    return open ? deps.checkouts.update(shop.tenantId, open.id, {}, now, checkoutExpiryFrom(now)) : null;
  };

  const existing = await reuse();
  if (existing) return toDraftView(shop, existing, evaluation);

  await deps.checkouts.removeExpiredForCart(shop.tenantId, input.cartId, now);
  const draft: CheckoutRecord = {
    id: newOpaqueId('chk'),
    tenantId: shop.tenantId,
    cartId: input.cartId,
    status: 'open',
    contact: {},
    shippingAddress: {},
    deliveryOptionId: null,
    paymentMethodKind: null,
    acceptTerms: false,
    acceptDataProcessing: false,
    policiesVersion: null,
    shippingQuote: null,
    createdAt: now,
    updatedAt: now,
    expiresAt: checkoutExpiryFrom(now),
  };
  if ((await deps.checkouts.insert(draft)) === 'exists') {
    // Otra petición lo creó entre medias: se devuelve el suyo.
    const raced = await reuse();
    if (!raced) throw notFound();
    return toDraftView(shop, raced, evaluation);
  }
  return toDraftView(shop, draft, evaluation);
};

export const updateCheckoutDraft = async (
  deps: CartDeps,
  host: string,
  id: string,
  input: CheckoutInput,
): Promise<CheckoutDraftView> => {
  const shop = await deps.shops.resolve(host);
  const now = deps.clock.now();
  const draft = await openDraft(deps, shop.tenantId, id, now);
  const evaluation = await cartOf(deps, shop.tenantId, draft.cartId, now);

  const { changes, problems } = validateCheckoutInput(input, shop);
  if (problems.length > 0) throw validationFailed(problems);
  requireCompletable(shop, evaluation);

  // El envío mostrado se fija al elegir la opción o cambiar el subtotal; reenviar lo mismo no lo actualiza en silencio.
  const option = enabledDeliveryOptions(shop).find((candidate) => candidate.id === (changes.deliveryOptionId ?? draft.deliveryOptionId));
  const quote = draft.shippingQuote;
  if (option && (!quote || quote.deliveryOptionId !== option.id || quote.cartTotalCop !== evaluation.totalCop)) {
    changes.shippingQuote = { deliveryOptionId: option.id, cartTotalCop: evaluation.totalCop, costCop: shippingCostOf(option, shop.purchaseRules, evaluation.totalCop) };
  }

  const updated = await deps.checkouts.update(shop.tenantId, id, changes, now, checkoutExpiryFrom(now));
  if (!updated) throw notFound();
  return toDraftView(shop, updated, evaluation);
};

export const getCheckoutDeliveryOptions = async (deps: CartDeps, host: string, id: string) => {
  const shop = await deps.shops.resolve(host);
  const now = deps.clock.now();
  const draft = await openDraft(deps, shop.tenantId, id, now);
  const evaluation = await cartOf(deps, shop.tenantId, draft.cartId, now);
  return {
    items: enabledDeliveryOptions(shop).map((option) => ({
      id: option.id,
      name: option.name,
      costCop: shippingCostOf(option, shop.purchaseRules, evaluation.totalCop),
      estimatedDays: option.estimatedDays,
    })),
    nextCursor: null,
  };
};

export const getCheckoutPaymentMethods = async (deps: CartDeps, host: string, id: string) => {
  const shop = await deps.shops.resolve(host);
  await openDraft(deps, shop.tenantId, id, deps.clock.now());
  return {
    items: enabledPaymentKinds(shop).map((kind) => ({
      id: PAYMENT_METHOD_IDS[kind],
      name: PAYMENT_METHOD_NAMES[kind],
      kind,
      instructions: paymentInstructions(shop, kind),
    })),
    nextCursor: null,
  };
};

/** Aún no se pueden activar extensiones: la lista va vacía (pero una tienda no publicada sigue siendo 404). */
export const listPublicStoreExtensions = async (deps: CartDeps, host: string): Promise<{ items: [] }> => {
  await deps.shops.resolve(host);
  return { items: [] };
};
