import { http, HttpResponse } from 'msw';
import { z } from 'zod';
import type { AssistantBlock, components } from '@/shared/api';
import { db } from './db';
import { getDevState } from './devState';
import { bookingInfoFor, isBookableProduct } from './bookings/storeBookingHandlers';
import { matchCategories, normalize, searchProducts, suggestQuery } from './search';

/**
 * Mocks de la tienda pública (/store/*). Las respuestas siguen api/openapi.yaml
 * y se tipan con los esquemas generados para que un cambio de contrato rompa el typecheck.
 * Los importes están en pesos COP (sin decimales), igual que el resto del front.
 */
type Schemas = components['schemas'];
type Cart = Schemas['Cart'];
type CheckoutDraft = Schemas['CheckoutDraft'];
type Order = Schemas['Order'];
type StoreConfig = Schemas['StoreConfig'];
type PaymentKind = Order['paymentMethodKind'];
type ProductFixtureLike = (typeof db.products)[number];
type StoreProductSummary = Schemas['StoreProductSummary'];
type StoreProductDetail = Schemas['StoreProductDetail'];

const PAGE_SIZE = 12;
const LOW_STOCK_LIMIT = 10;

const IVA_RATE = 1.19;

/** La tienda ofrece solo las opciones que el negocio dejó activas en «Mi tienda → Compra y experiencia». */
const deliveryOptions = () => db.storeDeliveryOptions.filter((option) => option.isEnabled);

const COD_DEFAULT_INSTRUCTIONS = 'Pagas en efectivo cuando recibes el pedido.';

/** Métodos que ofrece el checkout: salen de lo que el negocio configuró en «Mi tienda → Pagos». */
const paymentMethods = (): { id: string; name: string; kind: PaymentKind; instructions: string | null }[] => {
  const { providers, manualMethods } = db.storePayments;
  const methods: { id: string; name: string; kind: PaymentKind; instructions: string | null }[] = [];
  if (providers.some((provider) => provider.status === 'connected')) {
    methods.push({ id: 'pay_gateway', name: 'Tarjeta, PSE o Nequi (pasarela de pagos)', kind: 'hosted_redirect', instructions: null });
  }
  const { bankTransfer, cashOnDelivery } = manualMethods;
  if (bankTransfer.isEnabled) {
    const account = `${bankTransfer.bankName} · ${bankTransfer.accountNumber} · ${bankTransfer.holderName}`;
    methods.push({
      id: 'pay_transfer',
      name: 'Transferencia bancaria',
      kind: 'bank_transfer',
      instructions: bankTransfer.instructions ? `${account}. ${bankTransfer.instructions}` : account,
    });
  }
  if (cashOnDelivery.isEnabled) {
    methods.push({ id: 'pay_cod', name: 'Pago contra entrega', kind: 'cash_on_delivery', instructions: cashOnDelivery.instructions || COD_DEFAULT_INSTRUCTIONS });
  }
  return methods;
};

const toSummary = (p: ProductFixtureLike): StoreProductSummary => ({
  id: p.id,
  name: p.name,
  slug: p.slug,
  priceCop: p.priceCop,
  previousPriceCop: p.compareAtPriceCop ?? null,
  isAvailable: p.inStock,
  imageUrl: p.images[0] ?? '',
  isBookable: isBookableProduct(p.id),
});

const toDetail = (p: ProductFixtureLike): StoreProductDetail => ({
  id: p.id,
  name: p.name,
  slug: p.slug,
  descriptionHtml: p.description,
  seoTitle: p.seoTitle,
  seoDescription: p.seoDescription,
  priceCop: p.priceCop,
  previousPriceCop: p.compareAtPriceCop ?? null,
  taxBreakdown: { includedTaxCop: Math.round(p.priceCop - p.priceCop / IVA_RATE), taxRatePercentage: 19 },
  availabilityStatus: !p.trackInventory
    ? 'in_stock'
    : p.stock <= 0 ? 'out_of_stock' : p.stock < LOW_STOCK_LIMIT ? 'low_stock' : 'in_stock',
  estimatedDelivery: '3 a 5 días hábiles',
  booking: bookingInfoFor(p.id),
  images: p.images.map((url) => ({ url, altText: p.name })),
  variants: p.variants.map((v) => ({
    id: v.id,
    sku: v.sku,
    attributes: v.attributes,
    priceCop: v.priceCop,
    isAvailable: !p.trackInventory || v.stock > 0,
  })),
  relatedProducts: db.products.filter((other) => other.category === p.category && other.id !== p.id).slice(0, 4).map(toSummary),
});

const collectionNamesById = (): Record<string, string> => Object.fromEntries(db.collections.map((collection) => [collection.id, collection.name]));

const sortProducts = (items: ProductFixtureLike[], sort: string): ProductFixtureLike[] => {
  const copy = [...items];
  if (sort === 'price_asc') return copy.sort((a, b) => a.priceCop - b.priceCop);
  if (sort === 'price_desc') return copy.sort((a, b) => b.priceCop - a.priceCop);
  if (sort === 'newest') return copy.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return copy;
};

const notFound = (message: string) =>
  HttpResponse.json({ code: 'not_found', message, requestId: 'req_404' }, { status: 404 });

const buildStoreConfig = (businessName: string): StoreConfig => {
  const settings = db.storeSettings;
  return {
    businessName,
    currency: 'COP',
    policies: settings.policies,
    policiesVersion: settings.policiesVersion,
    policiesUpdatedAt: settings.policiesUpdatedAt,
    // El RUT es solo del panel: la API pública no lo expone.
    legalData: {
      companyName: settings.legalData.companyName,
      nit: settings.legalData.nit,
      address: settings.legalData.address,
      phone: settings.legalData.phone,
      supportEmail: settings.legalData.supportEmail,
      ...(settings.legalData.taxRegime ? { taxRegime: settings.legalData.taxRegime } : {}),
    },
    pqrChannelUrl: settings.pqrChannelUrl,
    termsUrl: settings.termsUrl,
    privacyUrl: settings.privacyUrl,
    assistant: {
      enabled: settings.assistantEnabled,
      displayName: settings.assistantDisplayName ?? null,
      welcomeMessage: settings.assistantWelcomeMessage ?? null,
      chatStyle: settings.assistantChatStyle ?? 'classic',
      // Sin imagen propia: el front usa el logo publicado si es cuadrado.
      avatarUrl: settings.assistantAvatarUrl ?? null,
    },
    // La tienda pública usa solo la apariencia publicada, nunca el borrador.
    appearance: settings.publishedAppearance,
    purchaseRules: db.storePurchaseRules,
  };
};

const recalculateCart = (cart: Cart): Cart => {
  const total = cart.lines.reduce((acc, line) => acc + line.totalPriceCop, 0);
  const tax = Math.round(total - total / IVA_RATE);
  return { ...cart, totalCop: total, taxAmountCop: tax, subtotalCop: total - tax };
};

const emptyCart = (id: string): Cart => ({
  id,
  lines: [],
  subtotalCop: 0,
  taxAmountCop: 0,
  totalCop: 0,
  warnings: [],
});

/** Unidades disponibles de la línea: de su variante, o de la única variante del producto simple. */
const availableFor = (line: Cart['lines'][number]): number | null => {
  const product = db.products.find((p) => p.id === line.productId);
  if (!product || !product.trackInventory) return null;
  const variant = line.variantId ? product.variants.find((v) => v.id === line.variantId) : product.variants[0];
  return variant?.stock ?? product.stock;
};

/** Descuenta del inventario lo vendido (sin mutar los objetos del fixture: crea productos nuevos). */
const discountStock = (lines: Cart['lines']): void => {
  db.products = db.products.map((product) => {
    const sold = lines.filter((line) => line.productId === product.id);
    if (sold.length === 0 || !product.trackInventory) return product;
    const variants = product.variants.map((variant, position) => {
      const quantity = sold
        .filter((line) => (line.variantId ? line.variantId === variant.id : position === 0))
        .reduce((total, line) => total + line.quantity, 0);
      return quantity > 0 ? { ...variant, stock: Math.max(0, variant.stock - quantity) } : variant;
    });
    const stock = variants.reduce((total, variant) => total + variant.stock, 0);
    return { ...product, variants, stock, inStock: stock > 0, updatedAt: new Date().toISOString() };
  });
};

/** Vincula la compra con un contacto del panel (por teléfono o correo) o crea uno nuevo. */
const contactForPurchase = (contact: { fullName: string; phone?: string | undefined; email?: string | undefined }, totalCop: number): string => {
  const existing = db.contacts.find(
    (candidate) => (contact.phone && candidate.phone === contact.phone) || (contact.email && candidate.email === contact.email),
  );
  if (existing) {
    db.contacts = db.contacts.map((candidate) =>
      candidate.id === existing.id
        ? { ...candidate, totalOrdersCount: candidate.totalOrdersCount + 1, totalSpentCop: candidate.totalSpentCop + totalCop }
        : candidate,
    );
    return existing.id;
  }
  const id = `con_${Date.now()}`;
  db.contacts = [
    {
      id,
      fullName: contact.fullName,
      phone: contact.phone ?? '',
      email: contact.email ?? null,
      channel: 'webchat',
      tags: ['Cliente'],
      notes: null,
      totalOrdersCount: 1,
      totalSpentCop: totalCop,
      createdAt: new Date().toISOString(),
    },
    ...db.contacts,
  ];
  return id;
};

/** El envío es gratis cuando el subtotal del carrito alcanza el umbral que definió el propietario. */
const isFreeShipping = (cart: Cart | undefined): boolean => {
  const threshold = db.storePurchaseRules.freeShippingFromCop;
  return threshold !== null && cart !== undefined && cart.totalCop >= threshold;
};

const deliveryCost = (option: { costCop: number } | undefined, cart: Cart | undefined): number =>
  option === undefined || isFreeShipping(cart) ? 0 : option.costCop;

/** Pedido mínimo: el servidor lo valida al crear y al completar el checkout. */
const minimumOrderError = (cart: Cart | undefined) => {
  const minimum = db.storePurchaseRules.minimumOrderCop;
  if (minimum === null || cart === undefined || cart.totalCop >= minimum) return null;
  return HttpResponse.json(
    {
      code: 'minimum_order_not_met',
      message: 'El pedido no alcanza el valor mínimo de compra de la tienda',
      requestId: 'req_min_order',
      details: { minimumOrderCop: minimum },
    },
    { status: 422 },
  );
};

const checkoutTotal = (checkout: CheckoutDraft): number => {
  const cart = db.carts.get(checkout.cartId);
  const option = deliveryOptions().find((o) => o.id === checkout.deliveryOptionId);
  return (cart?.totalCop ?? 0) + deliveryCost(option, cart);
};

const sseEvent = (block: AssistantBlock): string => `data: ${JSON.stringify(block)}\n\n`;

/** Token del flujo en vivo de una conversación del asesor (el API lo firma; aquí es determinista). */
export const assistantTokenOf = (conversationId: string): string => `ctok_${conversationId}`;

const assistantListeners = new Map<string, Set<(block: AssistantBlock) => void>>();

const subscribeAssistantEvents = (conversationId: string, listener: (block: AssistantBlock) => void): (() => void) => {
  const listeners = assistantListeners.get(conversationId) ?? new Set();
  listeners.add(listener);
  assistantListeners.set(conversationId, listeners);
  return () => listeners.delete(listener);
};

/** Entrega un bloque a quien escucha la conversación (la respuesta del equipo; también lo usan las pruebas). */
export const emitAssistantEvent = (conversationId: string, block: AssistantBlock): void => {
  for (const listener of assistantListeners.get(conversationId) ?? []) listener(block);
};

/** Tras pedir una persona, en desarrollo alguien del equipo responde a los pocos segundos. */
const AGENT_REPLY_DELAY_MS = 4_000;
const scheduleAssistantAgentReply = (conversationId: string): void => {
  setTimeout(() => emitAssistantEvent(conversationId, { type: 'AssistantTextBlock', text: 'Hola, soy una persona del equipo. ¿En qué te ayudo?' }), AGENT_REPLY_DELAY_MS);
};

interface AssistantReplyContext {
  productId?: string | null;
  cartId?: string | null;
}

const formatCop = (amount: number): string =>
  new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(amount);

/** Texto visible de una política configurada por el negocio; nunca se inventa una política. */
const policyText = (html: string): string => {
  const text = html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  return text.length > 260 ? `${text.slice(0, 257)}…` : text;
};

const quickReplies = (...options: string[]): AssistantBlock => ({
  type: 'AssistantQuickRepliesBlock',
  options,
});

type BotSource = { type: 'product' | 'policy'; id: string; label: string };

const productSource = (product: ProductFixtureLike): BotSource => ({
  type: 'product',
  id: product.id,
  label: product.name,
});

const policySource = (id: string, label: string): BotSource => ({ type: 'policy', id, label });

const sourcesBlock = (sources: BotSource[], confidence: number): AssistantBlock => ({
  type: 'AssistantSourcesBlock',
  sources,
  confidence,
});

/**
 * Respuestas del asesor simulado. Imita el patrón comercial: entiende la intención, consulta el
 * catálogo y las políticas reales y nunca inventa precios, disponibilidad ni descuentos.
 */
const assistantReply = (text: string, context?: AssistantReplyContext): AssistantBlock[] => {
  const lower = normalize(text);
  const active = db.products.filter((p) => p.status === 'active');
  const contextProduct = context?.productId
    ? db.products.find((p) => p.id === context.productId && p.status === 'active')
    : undefined;

  const searchMatches = (query: string): ProductFixtureLike[] => {
    const found = query
      .split(/\s+/)
      .filter((word) => word.length > 3)
      .flatMap((word) => searchProducts(active, word, collectionNamesById()).items);
    return [...new Map(found.map((product) => [product.id, product])).values()];
  };

  const words = new Set(lower.split(' '));
  const wantsHuman =
    words.has('asesor') ||
    words.has('asesora') ||
    words.has('humano') ||
    words.has('humana') ||
    words.has('persona') ||
    lower.includes('hablar con');
  if (wantsHuman) {
    return [
      { type: 'AssistantTextBlock', text: 'Claro, te comunico con una persona de nuestro equipo.' },
      { type: 'AssistantHandoffNoticeBlock', reason: 'Te estamos comunicando con un asesor humano.' },
    ];
  }

  const normalizedWords = lower.split(' ').filter(Boolean);
  const isShortClosing =
    normalizedWords.length <= 3 &&
    normalizedWords.some((word) => word === 'gracias' || word === 'ok' || word === 'listo');
  if (isShortClosing) {
    return [
      { type: 'AssistantTextBlock', text: 'Con gusto. Si necesitas algo más, aquí estoy.' },
      quickReplies('Ver novedades', 'Hablar con un asesor'),
    ];
  }

  if (lower.includes('comparar') || lower.includes('comparacion') || lower.includes('diferencia')) {
    const compared = searchMatches(lower);
    if (contextProduct && !compared.some((product) => product.id === contextProduct.id)) {
      compared.unshift(contextProduct);
    }
    if (compared.length < 2) {
      for (const product of active) {
        if (compared.length >= 2) break;
        if (!compared.some((candidate) => candidate.id === product.id)) compared.push(product);
      }
    }
    const candidates = compared.slice(0, 2);
    if (candidates.length >= 2) {
      const attributeKeys = [
        ...new Set(candidates.flatMap((product) => product.variants.flatMap((variant) => Object.keys(variant.attributes)))),
      ].slice(0, 4);
      return [
        { type: 'AssistantTextBlock', text: 'Comparo estas opciones del catálogo real:' },
        {
          type: 'AssistantComparisonBlock',
          productIds: candidates.map((product) => product.id),
          attributeKeys,
        },
        sourcesBlock(candidates.map(productSource), 96),
        quickReplies('Ver más opciones', 'Hablar con un asesor'),
      ];
    }
    return [
      { type: 'AssistantTextBlock', text: 'Necesito dos productos para comparar. Dime cuáles te interesan.' },
      quickReplies('Ver novedades', 'Ver ofertas', 'Hablar con un asesor'),
    ];
  }

  if (lower.includes('envio') || lower.includes('entrega') || lower.includes('llega') || lower.includes('demora')) {
    const asksCost = lower.includes('cuesta') || lower.includes('costo') || lower.includes('precio');
    const delivery = contextProduct ? toDetail(contextProduct).estimatedDelivery : null;
    const threshold = db.storePurchaseRules.freeShippingFromCop;
    const freeShipping = threshold !== null ? ` El envío es gratis desde ${formatCop(threshold)}.` : '';
    const shippingCosts = deliveryOptions().map(
      (option) => `${option.name}: ${formatCop(option.costCop)} (${option.estimatedDays})`,
    ).join('; ');

    return [
      {
        type: 'AssistantTextBlock',
        text: asksCost
          ? `Opciones de entrega: ${shippingCosts}.${freeShipping}`
          : delivery
            ? `Este producto se entrega en ${delivery}.${freeShipping}`
            : `Sobre envíos: ${policyText(db.storeSettings.policies.shipping)}${freeShipping}`,
      },
      sourcesBlock(
        delivery && contextProduct ? [productSource(contextProduct)] : [policySource('shipping', 'Política de envíos')],
        94,
      ),
      quickReplies('¿Y las devoluciones?', 'Hablar con un asesor'),
    ];
  }

  if (
    lower.includes('devolucion') ||
    lower.includes('cambio') ||
    lower.includes('retracto') ||
    lower.includes('garantia')
  ) {
    return [
      {
        type: 'AssistantTextBlock',
        text: `Sobre devoluciones y cambios: ${policyText(db.storeSettings.policies.returns)}`,
      },
      sourcesBlock([policySource('returns', 'Política de cambios y devoluciones')], 94),
      quickReplies('¿Cuánto tarda el envío?', 'Hablar con un asesor'),
    ];
  }

  if (lower.includes('pago') || lower.includes('pagar') || lower.includes('tarjeta') || lower.includes('contra entrega')) {
    const methods = paymentMethods().map((method) => method.name);
    return [
      {
        type: 'AssistantTextBlock',
        text:
          methods.length > 0
            ? `Métodos de pago disponibles: ${methods.join('; ')}. El checkout muestra el total con impuestos y el costo de envío antes de pagar.`
            : 'El negocio no ha publicado medios de pago en este momento.',
      },
      quickReplies('¿Cuánto cuesta el envío?', 'Hablar con un asesor'),
    ];
  }

  if (lower.includes('oferta') || lower.includes('descuento') || lower.includes('promocion')) {
    const offers = active
      .filter((product) => typeof product.compareAtPriceCop === 'number' && product.compareAtPriceCop > product.priceCop)
      .slice(0, 2);
    if (offers.length > 0) {
      return [
        { type: 'AssistantTextBlock', text: 'Estas son las opciones con precio anterior en el catálogo:' },
        { type: 'AssistantProductRefsBlock', productIds: offers.map((product) => product.id) },
        sourcesBlock(offers.map(productSource), 96),
        quickReplies('Ver novedades', 'Hablar con un asesor'),
      ];
    }
    return [
      { type: 'AssistantTextBlock', text: 'No hay ofertas publicadas en este momento. Puedo mostrarte novedades del catálogo.' },
      quickReplies('Ver novedades', 'Hablar con un asesor'),
    ];
  }

  if (
    lower.includes('carrito') ||
    lower.includes('terminar mi compra') ||
    lower.includes('termino mi compra') ||
    lower.includes('finalizar')
  ) {
    const cart = context?.cartId ? db.carts.get(context.cartId) : undefined;
    const lineCount = cart?.lines.reduce((total, line) => total + line.quantity, 0) ?? 0;
    if (cart && lineCount > 0) {
      return [
        {
          type: 'AssistantTextBlock',
          text: `Tu carrito tiene ${lineCount} ${lineCount === 1 ? 'producto' : 'productos'} por ${formatCop(cart.totalCop)}.`,
        },
        { type: 'AssistantCartSummaryRequestBlock', cartId: cart.id },
        quickReplies('¿Tienen envío gratis?', 'Hablar con un asesor'),
      ];
    }
    return [
      { type: 'AssistantTextBlock', text: 'Todavía no veo productos en tu carrito. Puedo ayudarte a encontrar algo del catálogo.' },
      quickReplies('Buscar un regalo', 'Ver novedades', 'Hablar con un asesor'),
    ];
  }

  if (
    contextProduct &&
    (lower.includes('opcion') ||
      lower.includes('talla') ||
      lower.includes('color') ||
      lower.includes('variante'))
  ) {
    if (contextProduct.variants.length > 1) {
      return [
        {
          type: 'AssistantTextBlock',
          text: `Este producto tiene ${contextProduct.variants.length} opciones. Elige la que prefieras en la ficha; allí se confirman el precio y la disponibilidad.`,
        },
        {
          type: 'AssistantVariantPromptBlock',
          productId: contextProduct.id,
          promptText: 'Selecciona la opción para continuar.',
        },
        quickReplies('Comparar este producto', 'Hablar con un asesor'),
      ];
    }
    return [
      { type: 'AssistantTextBlock', text: 'Este producto no tiene opciones para elegir.' },
      { type: 'AssistantProductRefsBlock', productIds: [contextProduct.id] },
    ];
  }

  const matches = searchMatches(lower).slice(0, 2);
  if (matches.length > 0) {
    return [
      { type: 'AssistantTextBlock', text: 'Encontré estas opciones en el catálogo:' },
      { type: 'AssistantProductRefsBlock', productIds: matches.map((product) => product.id) },
      sourcesBlock(matches.map(productSource), 96),
      quickReplies('Ver más opciones', 'Hablar con un asesor'),
    ];
  }

  if (contextProduct) {
      return [
        {
          type: 'AssistantTextBlock',
          text: `Sigo con ${contextProduct.name}. Puedo ayudarte con sus opciones, el envío, la disponibilidad o compararlo con otra referencia.`,
        },
        { type: 'AssistantProductRefsBlock', productIds: [contextProduct.id] },
        sourcesBlock([productSource(contextProduct)], 95),
        quickReplies(
        '¿Qué opciones tiene?',
        '¿Cuánto tarda el envío?',
        'Comparar este producto',
        'Hablar con un asesor',
      ),
    ];
  }

  return [
    { type: 'AssistantTextBlock', text: '¿Qué estás buscando? Puedo recomendarte productos del catálogo.' },
    quickReplies('Ver ofertas', 'Hablar con un asesor'),
  ];
};

export const storeHandlers = [
  // GET /store/config
  http.get('/api/v1/store/config', ({ request }) => {
    const xForwardedHost = request.headers.get('x-forwarded-host');
    const xTenantSlug = request.headers.get('x-tenant-slug');
    const hostHeader = request.headers.get('host');
    const url = new URL(request.url);
    const queryTenant = url.searchParams.get('tenant') || url.searchParams.get('slug');
    const host = xForwardedHost || xTenantSlug || queryTenant || hostHeader || url.hostname || '';

    const tenant = db.tenants.find(
      (t) =>
        host.includes(t.slug) || host.includes(`${t.slug}.localhost`) || t.slug === host || t.slug === queryTenant || t.slug === xTenantSlug,
    );

    if (!tenant) {
      return HttpResponse.json(
        { code: 'store_not_found', message: 'Tienda no encontrada para este host', requestId: 'req_404' },
        { status: 404 },
      );
    }

    // `slug`, `id` y `status` son extras para el panel y las pruebas; el contrato los admite como campos adicionales.
    return HttpResponse.json({ ...buildStoreConfig(tenant.name), id: tenant.id, slug: tenant.slug, status: db.storeSettings.status });
  }),

  // GET /store/extensions: solo las que el propietario activó
  http.get('/api/v1/store/extensions', () =>
    HttpResponse.json({
      items: db.storeExtensions.filter((item) => item.enabled).map(({ id, slot, name, src, height }) => ({ id, slot, name, src, height })),
    }),
  ),

  // GET /store/categories
  http.get('/api/v1/store/categories', () =>
    HttpResponse.json({
      items: db.categories.map((c) => ({
        id: c.id,
        name: c.name,
        slug: c.slug,
        image: c.image,
        // Se calcula al pedirlo: lo que el panel active, archive o cree se refleja en la tienda.
        count: db.products.filter((p) => p.status === 'active' && p.categoryId === c.id).length,
      })),
      nextCursor: null,
    }),
  ),

  // GET /store/products (búsqueda, filtros por facet, orden y cursor)
  http.get('/api/v1/store/products', ({ request }) => {
    const url = new URL(request.url);
    const q = (url.searchParams.get('q') ?? '').trim().toLowerCase();
    const categorySlug = url.searchParams.get('category');
    const availability = url.searchParams.getAll('availability');
    const sort = url.searchParams.get('sort') ?? 'popular';
    const offset = Number(url.searchParams.get('cursor')?.replace('cur_', '') ?? '0') || 0;

    const categoryName = db.categories.find((c) => c.slug === categorySlug)?.name;
    let items = db.products.filter((p) => p.status === 'active');
    if (categoryName) items = items.filter((p) => p.category === categoryName);
    // Con texto, el orden por defecto es por relevancia; el resto de órdenes se aplica después.
    if (q) items = searchProducts(items, q, collectionNamesById()).items;
    if (availability.includes('in_stock')) items = items.filter((p) => p.inStock);

    const sorted = sortProducts(items, sort);
    const page = sorted.slice(offset, offset + PAGE_SIZE);
    const prices = sorted.map((p) => p.priceCop);

    return HttpResponse.json({
      items: page.map(toSummary),
      nextCursor: offset + PAGE_SIZE < sorted.length ? `cur_${offset + PAGE_SIZE}` : null,
      facets: [
        {
          name: 'Disponibilidad',
          key: 'availability',
          options: [{ value: 'in_stock', label: 'Solo disponibles', count: items.filter((p) => p.inStock).length }],
        },
      ],
      priceRange: { minCop: prices.length ? Math.min(...prices) : 0, maxCop: prices.length ? Math.max(...prices) : 0 },
      // Solo cuando la búsqueda no encontró nada y existe una escritura cercana en el catálogo.
      didYouMean: q && items.length === 0 ? suggestQuery(db.products.filter((p) => p.status === 'active'), q, { categoryNames: db.categories.map((c) => c.name), collectionNames: collectionNamesById() }) : null,
    });
  }),

  // GET /store/products/{slug}
  http.get('/api/v1/store/products/:slug', ({ params }) => {
    const product = db.products.find((p) => p.status === 'active' && p.slug === params.slug);
    return product ? HttpResponse.json(toDetail(product)) : notFound('Producto no encontrado');
  }),

  // GET /store/products/by-id/{id}: hidratación del asistente sin depender del slug.
  http.get('/api/v1/store/products/by-id/:id', ({ params }) => {
    const product = db.products.find((p) => p.status === 'active' && p.id === params.id);
    return product ? HttpResponse.json(toDetail(product)) : notFound('Producto no encontrado');
  }),

  // GET /store/search/suggestions
  http.get('/api/v1/store/search/suggestions', ({ request }) => {
    const q = (new URL(request.url).searchParams.get('q') ?? '').trim();
    return HttpResponse.json({
      products: searchProducts(db.products.filter((p) => p.status === 'active'), q, collectionNamesById())
        .items.slice(0, 5)
        .map((p) => ({ id: p.id, name: p.name, slug: p.slug, priceCop: p.priceCop, imageUrl: p.images[0] ?? '' })),
      categories: matchCategories(db.categories, q).map((c) => ({ id: c.id, name: c.name, slug: c.slug })),
    });
  }),

  // POST /store/carts
  http.post('/api/v1/store/carts', () => {
    const cart = emptyCart(`cart_${Date.now()}`);
    db.carts.set(cart.id, cart);
    return HttpResponse.json(cart, { status: 201 });
  }),

  // GET /store/carts/{id}
  // Igual que la API: un carrito que no existe (o venció) responde 404.
  http.get('/api/v1/store/carts/:id', ({ params }) => {
    const cart = db.carts.get(String(params.id));
    return cart ? HttpResponse.json(cart) : notFound('Carrito no encontrado');
  }),

  // POST /store/carts/{id}/items
  http.post('/api/v1/store/carts/:id/items', async ({ params, request }) => {
    const body = (await request.json().catch(() => ({}))) as { productId?: string; quantity?: number; variantId?: string | null };
    const id = String(params.id);
    const cart = db.carts.get(id);
    if (!cart) return notFound('Carrito no encontrado');
    const product = db.products.find((p) => p.status === 'active' && p.id === body.productId);
    if (!product) {
      return HttpResponse.json({ code: 'product_not_found', message: 'Producto no encontrado', requestId: 'req_404' }, { status: 404 });
    }
    const quantity = Math.max(1, body.quantity ?? 1);
    const variantId = body.variantId ?? null;
    const existing = cart.lines.find((l) => l.productId === product.id && (l.variantId ?? null) === variantId);
    const variant = variantId ? product.variants.find((candidate) => candidate.id === variantId) : undefined;
    if (variantId && !variant) {
      return HttpResponse.json({ code: 'variant_not_found', message: 'La variante no está disponible.', requestId: 'req_variant_404' }, { status: 404 });
    }
    if (!variantId && product.variants.length > 1) {
      return HttpResponse.json({ code: 'variant_required', message: 'Elige una opción del producto.', requestId: 'req_variant_422' }, { status: 422 });
    }
    const availableStock = variant?.stock ?? product.stock;
    if (product.trackInventory && availableStock < quantity + (existing?.quantity ?? 0)) {
      return HttpResponse.json({
        code: 'out_of_stock',
        message: 'No hay unidades suficientes disponibles.',
        requestId: 'req_inventory_409',
        details: { availableStock },
      }, { status: 409 });
    }
    const lines = existing
      ? cart.lines.map((l) =>
          l === existing ? { ...l, quantity: l.quantity + quantity, totalPriceCop: (l.quantity + quantity) * l.unitPriceCop } : l,
        )
      : [
          ...cart.lines,
          {
            itemId: `item_${Date.now()}`,
            productId: product.id,
            variantId,
            productName: product.name,
            productSlug: product.slug,
            imageUrl: product.images[0] ?? '',
            quantity,
            unitPriceCop: product.priceCop,
            totalPriceCop: product.priceCop * quantity,
          },
        ];
    const next = recalculateCart({ ...cart, lines });
    db.carts.set(id, next);
    return HttpResponse.json(next);
  }),

  // PATCH /store/carts/{id}/items/{itemId}
  http.patch('/api/v1/store/carts/:id/items/:itemId', async ({ params, request }) => {
    const cart = db.carts.get(String(params.id));
    if (!cart) return notFound('Carrito no encontrado');
    const body = (await request.json().catch(() => ({}))) as { quantity?: number };
    const quantity = body.quantity;
    const lines = cart.lines.map((l) =>
      l.itemId === params.itemId && typeof quantity === 'number'
        ? { ...l, quantity, totalPriceCop: quantity * l.unitPriceCop }
        : l,
    );
    const next = recalculateCart({ ...cart, lines });
    db.carts.set(next.id, next);
    return HttpResponse.json(next);
  }),

  // DELETE /store/carts/{id}/items/{itemId}
  http.delete('/api/v1/store/carts/:id/items/:itemId', ({ params }) => {
    const cart = db.carts.get(String(params.id));
    if (!cart) return notFound('Carrito no encontrado');
    const next = recalculateCart({ ...cart, lines: cart.lines.filter((l) => l.itemId !== params.itemId) });
    db.carts.set(next.id, next);
    return HttpResponse.json(next);
  }),

  // POST /store/checkouts
  http.post('/api/v1/store/checkouts', async ({ request }) => {
    const body = (await request.json().catch(() => ({}))) as { cartId?: string };
    const cart = body.cartId ? db.carts.get(body.cartId) : undefined;
    if (!cart || cart.lines.length === 0) {
      return HttpResponse.json({ code: 'empty_cart', message: 'El carrito está vacío', requestId: 'req_422' }, { status: 422 });
    }
    const belowMinimum = minimumOrderError(cart);
    if (belowMinimum) return belowMinimum;
    const draft: CheckoutDraft = { id: `chk_${Date.now()}`, cartId: cart.id, totalCop: cart.totalCop, status: 'open' };
    db.checkouts.set(draft.id, draft);
    return HttpResponse.json(draft, { status: 201 });
  }),

  // PATCH /store/checkouts/{id}
  http.patch('/api/v1/store/checkouts/:id', async ({ params, request }) => {
    const current = db.checkouts.get(String(params.id));
    if (!current) return notFound('Checkout no encontrado');
    const body = (await request.json().catch(() => ({}))) as Partial<CheckoutDraft>;
    const merged: CheckoutDraft = { ...current, ...body, id: current.id, cartId: current.cartId, status: current.status };
    const next: CheckoutDraft = { ...merged, totalCop: checkoutTotal(merged) };
    db.checkouts.set(next.id, next);
    return HttpResponse.json(next);
  }),

  // GET /store/checkouts/{id}/delivery-options
  http.get('/api/v1/store/checkouts/:id/delivery-options', ({ params }) => {
    const cart = db.carts.get(db.checkouts.get(String(params.id))?.cartId ?? '');
    return HttpResponse.json({
      items: deliveryOptions().map((option) => ({ ...option, costCop: deliveryCost(option, cart) })),
      nextCursor: null,
    });
  }),

  // GET /store/checkouts/{id}/payment-methods
  http.get('/api/v1/store/checkouts/:id/payment-methods', () =>
    HttpResponse.json({ items: paymentMethods(), nextCursor: null }),
  ),

  // POST /store/checkouts/{id}/complete
  http.post('/api/v1/store/checkouts/:id/complete', ({ request, params }) => {
    const dev = getDevState();
    const idempotencyKey = request.headers.get('Idempotency-Key');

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

    if (idempotencyKey && db.idempotentOrders.has(idempotencyKey)) {
      return HttpResponse.json(db.idempotentOrders.get(idempotencyKey));
    }

    const checkout = db.checkouts.get(String(params.id));
    const cart = checkout ? db.carts.get(checkout.cartId) : undefined;
    if (!checkout || !cart) return notFound('Checkout no encontrado');

    if (checkout.acceptTerms !== true) {
      return HttpResponse.json(
        { code: 'terms_not_accepted', message: 'Debes aceptar los términos y condiciones', requestId: 'req_terms' },
        { status: 422 },
      );
    }
    if (checkout.acceptDataProcessing !== true) {
      return HttpResponse.json(
        { code: 'data_consent_required', message: 'Debes autorizar el tratamiento de tus datos personales', requestId: 'req_data_consent' },
        { status: 422 },
      );
    }
    if (checkout.policiesVersion !== undefined && checkout.policiesVersion !== db.storeSettings.policiesVersion) {
      return HttpResponse.json(
        { code: 'policies_changed', message: 'Las políticas cambiaron; revisa y acepta la versión vigente', requestId: 'req_policies' },
        { status: 409 },
      );
    }

    const option = deliveryOptions().find((o) => o.id === checkout.deliveryOptionId);
    const kind = paymentMethods().find((m) => m.kind === checkout.paymentMethodKind)?.kind;
    if (!option || !kind || !checkout.contact?.fullName || !checkout.shippingAddress?.addressLine) {
      return HttpResponse.json(
        { code: 'checkout_incomplete', message: 'Faltan datos de contacto, dirección, envío o pago', requestId: 'req_422' },
        { status: 422 },
      );
    }

    // El inventario puede haber cambiado desde que se armó el carrito (otra compra o el panel).
    const short = cart.lines.find((line) => {
      const available = availableFor(line);
      return available !== null && available < line.quantity;
    });
    if (short) {
      return HttpResponse.json(
        { code: 'stock_exhausted', message: 'Un producto del carrito ya no tiene unidades suficientes', requestId: 'req_stock', details: { productId: short.productId } },
        { status: 409 },
      );
    }

    const isCod = kind === 'cash_on_delivery' || dev.scenarios.payOnDelivery;
    const paymentStatus: Order['paymentStatus'] = isCod ? 'pay_on_delivery' : dev.scenarios.paymentPending ? 'pending' : 'paid';
    const now = new Date().toISOString();
    const belowMinimum = minimumOrderError(cart);
    if (belowMinimum) return belowMinimum;
    const shippingCostCop = deliveryCost(option, cart);
    const totalCop = cart.totalCop + shippingCostCop;
    const order: Order = {
      id: `ord_${Date.now()}`,
      orderNumber: `PED-${String(Math.floor(Math.random() * 900000) + 100000)}`,
      contactId: contactForPurchase(
        { fullName: checkout.contact.fullName, phone: checkout.contact.phone, email: checkout.contact.email },
        totalCop,
      ),
      contactName: checkout.contact.fullName,
      contactPhone: checkout.contact.phone ?? '',
      orderStatus: paymentStatus === 'pending' ? 'pending_confirmation' : 'confirmed',
      paymentStatus,
      items: cart.lines.map((l) => ({
        id: l.productId,
        name: l.productName,
        quantity: l.quantity,
        unitPriceCop: l.unitPriceCop,
        totalPriceCop: l.totalPriceCop,
      })),
      subtotalCop: cart.subtotalCop,
      taxAmountCop: cart.taxAmountCop,
      shippingCostCop,
      totalCop,
      shippingAddress: {
        addressLine: checkout.shippingAddress.addressLine,
        city: checkout.shippingAddress.city ?? '',
        department: checkout.shippingAddress.department ?? '',
        notes: checkout.shippingAddress.notes ?? null,
      },
      paymentMethodKind: kind,
      createdAt: now,
      termsAcceptedAt: now,
      dataProcessingAcceptedAt: now,
      policiesVersion: checkout.policiesVersion ?? db.storeSettings.policiesVersion,
    };
    // Mismo almacén que lee el panel (GET /orders): la compra aparece allí de inmediato.
    db.orders = [order, ...db.orders];
    discountStock(cart.lines);
    db.carts.set(cart.id, emptyCart(cart.id));
    db.checkouts.set(checkout.id, { ...checkout, status: 'completed' });

    const orderAccessToken = `oat_${order.id}`;
    db.storeOrderTokens.set(order.id, orderAccessToken);
    const result = {
      order,
      orderAccessToken,
      paymentUrl: null,
      paymentInstructions: paymentMethods().find((m) => m.kind === kind)?.instructions ?? null,
    };
    if (idempotencyKey) db.idempotentOrders.set(idempotencyKey, result);
    return HttpResponse.json(result);
  }),

  // POST /store/assistant/messages (SSE con bloques tipados)
  http.post('/api/v1/store/assistant/messages', async ({ request }) => {
    const assistantMessageSchema = z.object({
      text: z.string().optional(),
      conversationId: z.string().nullable().optional(),
      context: z
        .object({
          productId: z.string().nullable().optional(),
          cartId: z.string().nullable().optional(),
        })
        .optional(),
    });
    const parsedBody = assistantMessageSchema.safeParse(await request.json().catch(() => ({})));
    const body = parsedBody.success ? parsedBody.data : {};
    const encoder = new TextEncoder();
    const blocks = assistantReply(body.text ?? '', body.context);
    const stream = new ReadableStream({
      start(controller) {
        for (const block of blocks) controller.enqueue(encoder.encode(sseEvent(block)));
        controller.enqueue(encoder.encode('data: [DONE]\n\n'));
        controller.close();
      },
    });
    const conversationId = body.conversationId ?? `conv_store_${Date.now()}`;
    return new HttpResponse(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'X-Conversation-Id': conversationId,
        'X-Conversation-Token': assistantTokenOf(conversationId),
      },
    });
  }),

  // POST /store/assistant/handoff: pide una persona del equipo (el mock responde como el API).
  http.post('/api/v1/store/assistant/handoff', async ({ request }) => {
    const parsed = z.object({ conversationId: z.string().min(1), reason: z.string().nullable().optional() }).safeParse(await request.json().catch(() => null));
    if (!parsed.success) return HttpResponse.json({ code: 'validation_failed', message: 'Indica la conversación.', requestId: 'req_assistant_handoff' }, { status: 422 });
    scheduleAssistantAgentReply(parsed.data.conversationId);
    return HttpResponse.json({ status: 'waiting_agent' });
  }),

  // GET /store/assistant/conversations/{id}/events: flujo en vivo con la respuesta del equipo.
  http.get('/api/v1/store/assistant/conversations/:id/events', ({ params, request }) => {
    const id = String(params.id);
    const token = new URL(request.url).searchParams.get('conversationToken');
    if (token !== assistantTokenOf(id)) return notFound('Esta tienda no está disponible.');
    const encoder = new TextEncoder();
    let unsubscribe = (): void => undefined;
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(encoder.encode(': conectado\n\n'));
        unsubscribe = subscribeAssistantEvents(id, (block) => controller.enqueue(encoder.encode(sseEvent(block))));
        request.signal.addEventListener('abort', () => {
          unsubscribe();
          try {
            controller.close();
          } catch {
            // El flujo ya estaba cerrado.
          }
        });
      },
      cancel() {
        unsubscribe();
      },
    });
    return new HttpResponse(stream, { headers: { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store' } });
  }),

  // GET /store/orders/{id}
  // POST /store/orders/{id}/access-sessions: cambia el token del pedido por la sesión de consulta.
  http.post('/api/v1/store/orders/:id/access-sessions', async ({ params, request }) => {
    const body = z.object({ orderAccessToken: z.string() }).safeParse(await request.json().catch(() => null));
    const id = String(params.id);
    const expected = db.storeOrderTokens.get(id);
    if (!body.success || (expected !== undefined && expected !== body.data.orderAccessToken)) return notFound('Pedido no encontrado');
    db.storeOrderTokens.delete(id);
    return HttpResponse.json({ expiresAt: new Date(Date.now() + 30 * 60_000).toISOString() });
  }),

  http.get('/api/v1/store/orders/:id', ({ params }) => {
    if (db.storeOrderTokens.has(String(params.id))) {
      return HttpResponse.json({ code: 'unauthenticated', message: 'Sin sesión para este pedido', requestId: 'req_order_session' }, { status: 401 });
    }
    const order = db.orders.find((candidate) => candidate.id === String(params.id));
    return order ? HttpResponse.json(order) : notFound('Pedido no encontrado');
  }),
];
