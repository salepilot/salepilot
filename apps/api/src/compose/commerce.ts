import { resolvePublishedStore } from '../modules/store/application/publicUseCases.js';
import type { CartDeps } from '../modules/cart/application/cartUseCases.js';
import { createCartRoutes } from '../modules/cart/http/routes.js';
import { createMongoCartStore } from '../modules/cart/infrastructure/mongoCartStore.js';
import { createMongoCheckoutStore } from '../modules/cart/infrastructure/mongoCheckoutStore.js';
import type { ContactDeps } from '../modules/contacts/application/useCases.js';
import { findOrCreateContact } from '../modules/contacts/application/useCases.js';
import { originConversationOf, postSystemNotice } from '../modules/conversations/application/useCases.js';
import type { ConversationDeps } from '../modules/conversations/application/useCases.js';
import { createContactRoutes } from '../modules/contacts/http/routes.js';
import { createMongoContactStore } from '../modules/contacts/infrastructure/mongoContactStore.js';
import { applyOrderRefund, applyPaymentOutcome, findOrderByCheckout, getOrder, getPaymentReference, placeOrder, type OrderDeps } from '../modules/orders/application/useCases.js';
import { createOrderRoutes } from '../modules/orders/http/routes.js';
import { createOrderAccess } from '../modules/orders/infrastructure/orderAccess.js';
import { createMongoOrderStore } from '../modules/orders/infrastructure/mongoOrderStore.js';
import { createMongoStockLedger } from '../modules/catalog/infrastructure/mongoStockLedger.js';
import { enforceRateLimit } from '../shared/rateLimit/rateLimiter.js';
import { getPaymentSettings, revertIfNoPaymentMethod } from '../modules/store/application/settingsUseCases.js';
import { REFUND_RATE_LIMIT, WEBHOOK_RATE_LIMIT } from '../modules/payments/domain/rules.js';
import { closeOrderAttempts, unresolvedPaymentAlert, hasConnectedGateway, hostedPaymentUrl, type PaymentDeps } from '../modules/payments/application/useCases.js';
import { createPaymentRoutes } from '../modules/payments/http/routes.js';
import { createMongoAttemptStore, createMongoIncidentStore, createMongoRefundStore } from '../modules/payments/infrastructure/mongoPaymentStore.js';
import { createWompiGateway } from '../modules/payments/infrastructure/wompiGateway.js';
import { notFound } from '../shared/errors.js';
import type { Platform } from './platform.js';
import type { Access } from './access.js';
import type { Storefront } from './storefront.js';

/** Contactos, pedidos, pagos en línea y carrito. Se hablan por puertos que se conectan aquí; la conversación se resuelve de forma diferida. */
export const composeCommerce = (p: Platform, access: Access, storefront: Storefront, conversation: () => ConversationDeps) => {
  const { config, mongo, httpFor, clock, cipher, limiter, eventBus } = p;
  const { guards } = access;
  const { storeDeps, providerStore, storefront: storefrontReader } = storefront;
  // Contactos y pedidos. Se hablan por puertos que se conectan aquí: pedidos usa contactos (buscar o crear por teléfono y
  // guardar totales) y el catálogo (inventario); contactos usa pedidos solo para anonimizar su copia al suprimir.
  const contactStore = createMongoContactStore(mongo.db);
  const orderStore = createMongoOrderStore(mongo.db);
  const contactDeps: ContactDeps = { contacts: contactStore, orders: orderStore, gate: guards, clock };
  const orderDeps: OrderDeps = {
    orders: orderStore,
    // `paymentDeps` se declara más abajo: el cierre solo se ejecuta al cancelar un pedido, ya con todo armado.
    payments: {
      onCancelled: (tenantId, orderId) => closeOrderAttempts(paymentDeps, tenantId, orderId),
      alertFor: (tenantId, orderId) => unresolvedPaymentAlert(paymentDeps, tenantId, orderId),
    },
    stock: createMongoStockLedger(mongo.db),
    contacts: {
      findOrCreate: (tenantId, input) => findOrCreateContact(contactDeps, tenantId, { ...input, channel: 'webchat' }),
      setTotals: (tenantId, contactId, totals) => contactStore.setTotals(tenantId, contactId, totals),
    },
    // Avisos del pedido: evento en tiempo real y, si salió de una conversación, un mensaje del sistema en ella.
    notices: {
      notify: async (notice) => {
        eventBus.publish({ type: notice.type, tenantId: notice.tenantId, data: notice.data });
        if (notice.conversationId !== null) await postSystemNotice(conversation(), notice.tenantId, notice.conversationId, { type: 'order_event', text: notice.text });
      },
    },
    // Cada compra se ata a la conversación abierta del contacto (`conversationDeps` se declara más abajo; el cierre corre ya armado).
    origin: { originOf: (tenantId, contactId) => originConversationOf(conversation(), tenantId, contactId) },
    access: createOrderAccess(config.CODE_HASH_SECRET),
    shops: { resolve: async (host) => ({ tenantId: (await resolvePublishedStore(storeDeps, host)).tenantId }) },
    gate: guards,
    clock,
  };

  // Pagos en línea (Wompi por negocio). Pedidos y tienda se hablan por puertos: pagos no importa sus internos. Implementada,
  // sin validar contra el proveedor.
  const paymentDeps: PaymentDeps = {
    providers: providerStore,
    attempts: createMongoAttemptStore(mongo.db),
    incidents: createMongoIncidentStore(mongo.db),
    refunds: createMongoRefundStore(mongo.db),
    refundLimiter: { hit: (tenantId) => enforceRateLimit(limiter, REFUND_RATE_LIMIT, tenantId) },
    webhookLimiter: { hit: (ip) => enforceRateLimit(limiter, WEBHOOK_RATE_LIMIT, ip) },
    wompi: createWompiGateway({ sandboxApiUrl: config.WOMPI_SANDBOX_API_URL, liveApiUrl: config.WOMPI_LIVE_API_URL, http: httpFor('Wompi') }),
    orders: {
      find: (tenantId, orderId) => getOrder(orderDeps, tenantId, orderId),
      referenceOf: (tenantId, orderId) => getPaymentReference(orderDeps, tenantId, orderId),
      applyRefund: (tenantId, orderId, amountCop) => applyOrderRefund(orderDeps, tenantId, orderId, amountCop),
      apply: (tenantId, orderId, outcome) => applyPaymentOutcome(orderDeps, tenantId, orderId, outcome),
    },
    store: {
      settings: (tenantId) => getPaymentSettings(storeDeps, tenantId),
      revertIfNoPaymentMethod: (tenantId) => revertIfNoPaymentMethod(storeDeps, tenantId),
      // La persona vuelve a la página de su pedido en la tienda (ruta `/order/:id` del front).
      returnUrl: async (tenantId, orderId) => {
        const record = await storeDeps.settings.findByTenant(tenantId);
        if (!record) throw notFound();
        return `${storeDeps.publicUrlOf(record.slug)}/order/${orderId}`;
      },
    },
    cipher,
    gate: guards,
    clock,
    checkoutBaseUrl: config.WOMPI_CHECKOUT_URL,
    confirmTransactions: config.WOMPI_CONFIRM_TRANSACTIONS,
  };

  // Carritos y borradores de checkout (tienda pública). Resuelven la tienda por el host con el caso de uso del módulo
  // `store` y leen el catálogo por el mismo puerto de lectura pública; ninguno importa los internos del otro.
  const cartDeps: CartDeps = {
    shops: {
      resolve: async (host) => {
        const store = await resolvePublishedStore(storeDeps, host);
        return {
          tenantId: store.tenantId,
          policiesVersion: store.policiesVersion,
          purchaseRules: store.purchaseRules,
          hostedPayment: await hasConnectedGateway(providerStore, store.tenantId),
          deliveryOptions: store.deliveryOptions,
          manualPayments: store.manualPayments,
        };
      },
    },
    catalog: storefrontReader,
    carts: createMongoCartStore(mongo.db),
    checkouts: createMongoCheckoutStore(mongo.db),
    // Solo el HMAC de la IP llega a la base; el secreto es el mismo que protege los códigos de acceso.
    limiter,
    orders: {
      place: (order) => placeOrder(orderDeps, order),
      findByCheckout: (tenantId, checkoutId) => findOrderByCheckout(orderDeps, tenantId, checkoutId),
    },
    payments: { urlFor: (tenantId, order) => hostedPaymentUrl(paymentDeps, tenantId, order) },
    clock,
  };
  const cartRoutes = createCartRoutes(cartDeps);
  const contactRoutes = createContactRoutes(contactDeps);
  const orderRoutes = createOrderRoutes(orderDeps, { cookieSecure: config.COOKIE_SECURE });
  const paymentRoutes = createPaymentRoutes(paymentDeps);
  return { contactDeps, orderDeps, paymentDeps, cartRoutes, contactRoutes, orderRoutes, paymentRoutes };
};
