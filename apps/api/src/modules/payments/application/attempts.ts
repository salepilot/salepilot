import { randomBytes } from 'node:crypto';
import { alreadyPaid, orderNotEligible, paymentNotConfigured, paymentProviderError } from '../../../shared/errors.js';
import { newId } from '../../../shared/ids.js';
import { copToCents } from '../../../shared/money.js';
import { PAYMENT_POLICY, buildCheckoutUrl, payableVerdict, referenceFor } from '../domain/rules.js';
import type { OrderView, PaymentAttempt, ProviderRecord } from '../domain/types.js';
import { connectedWompi, unseal, type PaymentDeps } from './deps.js';

const newSuffix = (): string => randomBytes(4).toString('hex');

/**
 * Intento de cobro vigente del pedido: el que ya existe si sigue vigente (pulsar dos veces no genera dos cobros) o uno nuevo.
 * Un intento vencido se cierra antes de crear el siguiente. Si dos peticiones lo crean a la vez gana una y la otra lo lee.
 */
const ensureAttempt = async (deps: PaymentDeps, tenantId: string, order: OrderView, record: ProviderRecord): Promise<PaymentAttempt> => {
  const now = deps.clock.now();
  // `Order.totalCop` está en pesos; la pasarela cobra en centavos.
  const amountCents = copToCents(order.totalCop);
  const active = await deps.attempts.findPendingByOrder(tenantId, order.id);
  if (active && active.expiresAt.getTime() > now.getTime() && active.amountCents === amountCents) return active;
  if (active) await deps.attempts.expire(tenantId, active.id, now);

  const integritySecret = unseal(deps, tenantId, 'integritySecret', record.sealed.integritySecret);
  if (integritySecret === null) throw paymentNotConfigured();

  const reference = referenceFor(order.orderNumber, newSuffix());
  const expiresAt = new Date(now.getTime() + PAYMENT_POLICY.linkTtlMinutes * 60_000);
  const attempt: PaymentAttempt = {
    id: newId('pat'),
    tenantId,
    orderId: order.id,
    provider: 'wompi',
    reference,
    amountCents,
    currency: 'COP',
    url: buildCheckoutUrl({
      checkoutBaseUrl: deps.checkoutBaseUrl,
      publicKey: record.publicKey,
      integritySecret,
      reference,
      amountCents,
      currency: 'COP',
      expiresAt,
      redirectUrl: await deps.store.returnUrl(tenantId, order.id),
    }),
    status: 'pending',
    transactionId: null,
    expiresAt,
    createdAt: now,
    resolvedAt: null,
    refundReservedCents: 0,
  };
  if ((await deps.attempts.insert(attempt)) === 'created') return attempt;
  const winner = await deps.attempts.findPendingByOrder(tenantId, order.id);
  if (!winner) throw paymentProviderError();
  return winner;
};

/**
 * Dirección de pago de un pedido que la persona eligió pagar en línea (la usa `completeCheckout`, también al repetir la
 * llamada). `null` si el pedido no es de pasarela, ya no admite cobro o la pasarela ya no está conectada: el pedido sigue
 * pendiente y el negocio puede generar un enlace de pago.
 */
export const hostedPaymentUrl = async (deps: PaymentDeps, tenantId: string, order: OrderView): Promise<string | null> => {
  if (order.paymentMethodKind !== 'hosted_redirect' || payableVerdict(order) !== 'payable') return null;
  const record = await connectedWompi(deps, tenantId);
  return record ? (await ensureAttempt(deps, tenantId, order, record)).url : null;
};

/** `POST /orders/{id}/payment-link`: el negocio ofrece el cobro dentro de la conversación. */
export const createOrderPaymentLink = async (
  deps: PaymentDeps,
  tenantId: string,
  orderId: string,
): Promise<{ url: string; expiresAt: string; order: OrderView }> => {
  await deps.gate.requireWritable(tenantId);
  const order = await deps.orders.find(tenantId, orderId);
  const verdict = payableVerdict(order);
  if (verdict === 'already_paid') throw alreadyPaid();
  if (verdict === 'not_eligible') throw orderNotEligible();
  const record = await connectedWompi(deps, tenantId);
  if (!record) throw paymentNotConfigured();
  const attempt = await ensureAttempt(deps, tenantId, order, record);
  return { url: attempt.url, expiresAt: attempt.expiresAt.toISOString(), order };
};

/** Cancelar un pedido cierra sus cobros pendientes: no se ofrece un enlace nuevo ni se reutiliza el anterior. */
export const closeOrderAttempts = async (deps: PaymentDeps, tenantId: string, orderId: string): Promise<void> => {
  await deps.attempts.expirePendingForOrder(tenantId, orderId, deps.clock.now(), null);
};

/** Cierra todos los cobros pendientes de un negocio y deja sus pedidos en `expired` (se pueden volver a cobrar con un enlace nuevo). */
export const closeTenantAttempts = async (deps: PaymentDeps, tenantId: string): Promise<void> => {
  const now = deps.clock.now();
  for (;;) {
    const pending = await deps.attempts.listPendingByTenant(tenantId, PAYMENT_POLICY.closeBatch);
    if (pending.length === 0) return;
    for (const attempt of pending) {
      if (await deps.attempts.expire(tenantId, attempt.id, now)) {
        await deps.orders.apply(tenantId, attempt.orderId, { kind: 'expired' });
      }
    }
  }
};

/** Wompi no avisa cuando vence una dirección de cobro: el servidor cierra los intentos vencidos y marca el pedido `expired`. */
export const expireStaleAttempts = async (deps: PaymentDeps): Promise<{ expired: number }> => {
  const now = deps.clock.now();
  let expired = 0;
  for (const attempt of await deps.attempts.listExpired(now, PAYMENT_POLICY.expireBatch)) {
    if (!(await deps.attempts.expire(attempt.tenantId, attempt.id, now))) continue;
    await deps.orders.apply(attempt.tenantId, attempt.orderId, { kind: 'expired' });
    expired += 1;
  }
  return { expired };
};
