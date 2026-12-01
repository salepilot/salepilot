import { AppError, ERROR_CODES, insufficientStock, notFound, outOfStock, policiesChanged, priceChanged, productUnavailable, shippingChanged, validationFailed, type FieldError } from '../../../shared/errors.js';
import { enforceRateLimit } from '../../../shared/rateLimit/rateLimiter.js';
import {
  CHECKOUT_COMPLETE_RATE_LIMIT,
  enabledDeliveryOptions,
  enabledPaymentKinds,
  evaluateCart,
  paymentInstructions,
  shippingCostOf,
  type CartEvaluation,
} from '../domain/rules.js';
import type { CheckoutRecord, PlacedOrderView, ShopContext } from '../domain/types.js';
import { cartExpiryFrom, loadProducts, type CartDeps } from './cartUseCases.js';
import { openDraft, requireCompletable } from './checkoutUseCases.js';

/** PROPUESTA (ajustable): un borrador completado se conserva estos días para poder repetir la respuesta. */
const COMPLETED_CHECKOUT_RETENTION_DAYS = 30;
const DAY_MS = 86_400_000;
const IDEMPOTENCY_KEY = /^[\w.:-]{8,200}$/;
/** PROPUESTA (ajustable): cuánto se espera a que termine la otra petición que compró lo mismo, y cada cuánto se revisa. */
const DOUBLE_SUBMIT_WAIT_MS = 1_500;
const DOUBLE_SUBMIT_POLL_MS = 100;

export interface CompletedCheckout {
  order: PlacedOrderView;
  orderAccessToken: string;
  paymentUrl: string | null;
  paymentInstructions: string | null;
}

/**
 * Respuesta de completar. Con pago en línea lleva la dirección de pago de la pasarela (la misma al repetir la llamada mientras
 * el intento siga vigente); con transferencia o contra entrega, las instrucciones del negocio.
 */
const respond = async (deps: CartDeps, shop: ShopContext, placed: { order: PlacedOrderView; accessToken: string }): Promise<CompletedCheckout> => {
  const kind = placed.order.paymentMethodKind;
  return {
    order: placed.order,
    orderAccessToken: placed.accessToken,
    paymentUrl: kind === 'hosted_redirect' ? await deps.payments.urlFor(shop.tenantId, placed.order) : null,
    paymentInstructions: kind === 'bank_transfer' || kind === 'cash_on_delivery' ? paymentInstructions(shop, kind) : null,
  };
};

/** Lo que falta o no es válido en el borrador para poder comprar. Un error por campo, en español. */
const missingFields = (shop: ShopContext, draft: CheckoutRecord): FieldError[] => {
  const problems: FieldError[] = [];
  const need = (field: string, value: string | undefined, error: string): void => {
    if (!value || value.trim().length === 0) problems.push({ field, error });
  };
  need('contact.fullName', draft.contact.fullName, 'Escribe tu nombre completo.');
  need('contact.email', draft.contact.email, 'Escribe tu correo.');
  need('contact.phone', draft.contact.phone, 'Escribe tu teléfono.');
  need('shippingAddress.addressLine', draft.shippingAddress.addressLine, 'Escribe la dirección de entrega.');
  need('shippingAddress.city', draft.shippingAddress.city, 'Escribe la ciudad.');
  need('shippingAddress.department', draft.shippingAddress.department, 'Escribe el departamento.');
  if (!enabledDeliveryOptions(shop).some((option) => option.id === draft.deliveryOptionId)) {
    problems.push({ field: 'deliveryOptionId', error: 'Elige una opción de entrega.' });
  }
  if (!enabledPaymentKinds(shop).some((kind) => kind === draft.paymentMethodKind)) {
    problems.push({ field: 'paymentMethodKind', error: 'Elige un método de pago.' });
  }
  if (!draft.acceptTerms) problems.push({ field: 'acceptTerms', error: 'Acepta los términos y condiciones para continuar.' });
  if (!draft.acceptDataProcessing) problems.push({ field: 'acceptDataProcessing', error: 'Autoriza el tratamiento de tus datos para continuar.' });
  if (draft.policiesVersion === null) problems.push({ field: 'policiesVersion', error: 'Indica la versión de las políticas que aceptaste.' });
  return problems;
};

/** Lo que cambió en el catálogo desde que el comprador armó el carrito: cada caso tiene su 409. */
const throwFirstIssue = (evaluation: CartEvaluation): void => {
  const issue = evaluation.issues[0];
  if (!issue) return;
  if (issue.kind === 'unavailable') throw productUnavailable(issue.productId);
  if (issue.kind === 'price_changed') throw priceChanged({ productId: issue.productId, oldPriceCop: issue.oldPriceCop, newPriceCop: issue.newPriceCop });
  throw issue.available === 0 ? outOfStock() : insufficientStock(issue.available);
};

/**
 * Completa el checkout y crea el pedido. Idempotente por checkout: si ya hay pedido, se devuelve el mismo (con cualquier
 * `Idempotency-Key`). El servidor decide todo: toma el catálogo de hoy, y si el precio, la disponibilidad o las políticas
 * cambiaron responde 409 para que la persona lo revise; nunca confía en un precio del cliente. El bot no confirma ventas.
 */
export const completeCheckout = async (deps: CartDeps, host: string, ip: string, id: string, idempotencyKey: string | undefined): Promise<CompletedCheckout> => {
  const shop = await deps.shops.resolve(host);
  if (!idempotencyKey || !IDEMPOTENCY_KEY.test(idempotencyKey)) {
    throw validationFailed([{ field: 'Idempotency-Key', error: 'Envía una clave de idempotencia de 8 a 200 caracteres.' }]);
  }

  const replay = await deps.orders.findByCheckout(shop.tenantId, id);
  if (replay) return respond(deps, shop, replay);
  try {
    return await placeCheckout(deps, shop, host, ip, id);
  } catch (error) {
    // Un doble clic con la última unidad: la otra petición ya la compró para este mismo borrador. Se devuelve su pedido en lugar de «agotado».
    const sameDraftWon = error instanceof AppError && (error.code === ERROR_CODES.outOfStock || error.code === ERROR_CODES.insufficientStock);
    const placed = sameDraftWon ? await waitForOrder(deps, shop.tenantId, id) : null;
    if (placed) return respond(deps, shop, placed);
    throw error;
  }
};

const waitForOrder = async (deps: CartDeps, tenantId: string, checkoutId: string): Promise<{ order: PlacedOrderView; accessToken: string } | null> => {
  const until = Date.now() + DOUBLE_SUBMIT_WAIT_MS;
  for (;;) {
    const found = await deps.orders.findByCheckout(tenantId, checkoutId);
    if (found || Date.now() >= until) return found;
    await new Promise((resolve) => setTimeout(resolve, DOUBLE_SUBMIT_POLL_MS));
  }
};

const placeCheckout = async (deps: CartDeps, shop: ShopContext, host: string, ip: string, id: string): Promise<CompletedCheckout> => {
  // Después de la repetición: reintentar la misma compra no gasta cupo.
  await enforceRateLimit(deps.limiter, CHECKOUT_COMPLETE_RATE_LIMIT, ip);

  const now = deps.clock.now();
  const draft = await openDraft(deps, shop.tenantId, id, now);
  const cart = await deps.carts.touch(shop.tenantId, draft.cartId, now, cartExpiryFrom(now));
  if (!cart) throw notFound();

  const problems = missingFields(shop, draft);
  if (problems.length > 0) throw validationFailed(problems);
  if (draft.policiesVersion !== shop.policiesVersion) throw policiesChanged(shop.policiesVersion);

  const products = await loadProducts(deps, shop.tenantId, cart.lines);
  const evaluation = evaluateCart(cart.lines, products);
  throwFirstIssue(evaluation);
  requireCompletable(shop, evaluation);

  const option = enabledDeliveryOptions(shop).find((candidate) => candidate.id === draft.deliveryOptionId);
  const kind = enabledPaymentKinds(shop).find((candidate) => candidate === draft.paymentMethodKind);
  if (!option || !kind || draft.policiesVersion === null) throw notFound();
  const shippingCostCop = shippingCostOf(option, shop.purchaseRules, evaluation.totalCop);
  const quote = draft.shippingQuote;
  if (quote && (quote.deliveryOptionId !== option.id || quote.costCop !== shippingCostCop)) {
    // Queda anotado el nuevo: la persona lo ve y, si confirma otra vez, ya es el aceptado.
    await deps.checkouts.update(shop.tenantId, id, { shippingQuote: { deliveryOptionId: option.id, cartTotalCop: evaluation.totalCop, costCop: shippingCostCop } }, now, draft.expiresAt);
    throw shippingChanged({ oldShippingCostCop: quote.costCop, newShippingCostCop: shippingCostCop });
  }

  const placed = await deps.orders.place({
    tenantId: shop.tenantId,
    checkoutId: draft.id,
    contact: { fullName: draft.contact.fullName ?? '', phone: draft.contact.phone ?? '', email: draft.contact.email ?? '' },
    shippingAddress: {
      addressLine: draft.shippingAddress.addressLine ?? '',
      city: draft.shippingAddress.city ?? '',
      department: draft.shippingAddress.department ?? '',
      notes: draft.shippingAddress.notes?.trim() || null,
    },
    items: cart.lines.map((line, index) => ({
      productId: line.productId,
      variantId: line.variantId,
      name: evaluation.lines[index]?.productName ?? line.productName,
      quantity: line.quantity,
      unitPriceCop: evaluation.lines[index]?.unitPriceCop ?? line.unitPriceCop,
      totalPriceCop: evaluation.lines[index]?.totalPriceCop ?? 0,
      tracked: products.get(line.productId)?.trackInventory ?? false,
    })),
    subtotalCop: evaluation.subtotalCop,
    taxAmountCop: evaluation.taxAmountCop,
    shippingCostCop,
    totalCop: evaluation.totalCop + shippingCostCop,
    paymentMethodKind: kind,
    acceptedAt: now,
    policiesVersion: draft.policiesVersion,
  });

  // Lo que sigue es limpieza: el pedido ya existe. Si falla, repetir la llamada devuelve el pedido igualmente.
  const keep = new Date(now.getTime() + COMPLETED_CHECKOUT_RETENTION_DAYS * DAY_MS);
  await deps.checkouts.complete(shop.tenantId, draft.id, placed.order.id, now, keep);
  await deps.carts.saveLines(shop.tenantId, cart.id, cart.rev, [], now, cartExpiryFrom(now));
  const response = await respond(deps, shop, placed);
  // Acuse de recibo (Ley 1480, art. 50): en segundo plano; que el correo falle no afecta el pedido.
  deps.receipts.orderPlaced({
    host,
    tenantId: shop.tenantId,
    email: draft.contact.email ?? '',
    order: placed.order,
    deliveryName: option.name,
    deliveryEta: option.estimatedDays,
    paymentInstructions: response.paymentInstructions,
  });
  return response;
};
