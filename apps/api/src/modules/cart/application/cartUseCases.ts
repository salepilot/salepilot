import { AppError, ERROR_CODES, insufficientStock, notFound, outOfStock, validationFailed, variantRequired } from '../../../shared/errors.js';
import { newId, newOpaqueId } from '../../../shared/ids.js';
import { enforceRateLimit, type RateLimiter } from '../../../shared/rateLimit/rateLimiter.js';
import {
  CART_CREATE_RATE_LIMIT,
  CART_LIMITS,
  evaluateCart,
  lineName,
  stockOf,
  type CartEvaluation,
} from '../domain/rules.js';
import type { CartLine, CartProduct, CartRecord, CartView } from '../domain/types.js';
import type { CartCatalog, CartStore, CheckoutStore, Clock, HostedPayments, OrderPlacer, OrderReceipts, ShopResolver } from './ports.js';

export interface CartDeps {
  shops: ShopResolver;
  catalog: CartCatalog;
  carts: CartStore;
  checkouts: CheckoutStore;
  limiter: RateLimiter;
  receipts: OrderReceipts;
  orders: OrderPlacer;
  payments: HostedPayments;
  clock: Clock;
}

const DAY_MS = 86_400_000;

export const cartExpiryFrom = (now: Date): Date => new Date(now.getTime() + CART_LIMITS.cartTtlDays * DAY_MS);

type ProductMap = ReadonlyMap<string, CartProduct>;

/** Productos de las líneas (y de los ids extra) en una sola consulta. Los que no se pueden vender no vienen. */
export const loadProducts = async (
  deps: CartDeps,
  tenantId: string,
  lines: readonly CartLine[],
  extraIds: readonly string[] = [],
): Promise<ProductMap> => {
  const ids = [...new Set([...lines.map((line) => line.productId), ...extraIds])];
  const products = await deps.catalog.findByIds(tenantId, ids);
  return new Map(products.map((product) => [product.id, product]));
};

export const evaluateRecord = async (deps: CartDeps, cart: CartRecord, known?: ProductMap): Promise<CartEvaluation> =>
  evaluateCart(cart.lines, known ?? (await loadProducts(deps, cart.tenantId, cart.lines)));

const toView = (cart: CartRecord, evaluation: CartEvaluation): CartView => ({
  id: cart.id,
  lines: evaluation.lines,
  subtotalCop: evaluation.subtotalCop,
  taxAmountCop: evaluation.taxAmountCop,
  totalCop: evaluation.totalCop,
  warnings: evaluation.warnings,
});

const quantityProblem = (error: string) => validationFailed([{ field: 'quantity', error }]);

const requireValidQuantity = (quantity: number): void => {
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > CART_LIMITS.maxUnitsPerLine) {
    throw quantityProblem(`La cantidad debe estar entre 1 y ${CART_LIMITS.maxUnitsPerLine}.`);
  }
};

/** El stock bloquea agregar y cambiar la cantidad (no la lectura). Sin inventario controlado no hay tope. */
const requireStock = (product: CartProduct, variant: CartProduct['variants'][number], quantity: number): void => {
  const available = stockOf(product, variant);
  if (available === null) return;
  if (available === 0) throw outOfStock();
  if (quantity > available) throw insufficientStock(available);
};

/** Un producto de una sola variante no necesita `variantId`; con varias es obligatorio (422 `variant_required`). */
const pickVariant = (product: CartProduct, variantId: string | null | undefined): CartProduct['variants'][number] => {
  if (variantId !== undefined && variantId !== null) {
    const found = product.variants.find((variant) => variant.id === variantId);
    if (!found) throw notFound();
    return found;
  }
  const [only, ...rest] = product.variants;
  if (!only) throw notFound();
  if (rest.length > 0) throw variantRequired();
  return only;
};

/** La línea guardada refleja el producto de hoy: precio que la persona acaba de ver, y copia de nombre, slug e imagen. */
const lineFor = (
  itemId: string,
  product: CartProduct,
  variant: CartProduct['variants'][number],
  quantity: number,
): CartLine => ({
  itemId,
  productId: product.id,
  variantId: variant.id,
  quantity,
  unitPriceCop: variant.priceCop,
  productName: lineName(product, variant),
  productSlug: product.slug,
  imageUrl: product.images[0]?.url ?? null,
});

/**
 * Lee el carrito, calcula las líneas nuevas y las guarda con control de revisión. Si otra petición lo modificó a la vez,
 * vuelve a empezar (hasta `writeRetries` veces). El carrito de otra tienda o vencido es 404 `not_found`.
 */
const mutateCart = async (
  deps: CartDeps,
  tenantId: string,
  cartId: string,
  change: (cart: CartRecord, now: Date) => Promise<{ lines: CartLine[]; products: ProductMap }>,
): Promise<{ cart: CartRecord; products: ProductMap }> => {
  for (let attempt = 0; attempt <= CART_LIMITS.writeRetries; attempt += 1) {
    const now = deps.clock.now();
    const current = await deps.carts.find(tenantId, cartId, now);
    if (!current) throw notFound();
    const { lines, products } = await change(current, now);
    const saved = await deps.carts.saveLines(tenantId, cartId, current.rev, lines, now, cartExpiryFrom(now));
    if (saved === 'gone') throw notFound();
    if (saved !== 'conflict') return { cart: saved, products };
  }
  throw new AppError(409, ERROR_CODES.versionConflict, 'Tu carrito cambió mientras lo editabas. Inténtalo de nuevo.');
};

export const createCart = async (deps: CartDeps, host: string, ip: string): Promise<CartView> => {
  const shop = await deps.shops.resolve(host);
  await enforceRateLimit(deps.limiter, CART_CREATE_RATE_LIMIT, ip);
  const now = deps.clock.now();
  const cart: CartRecord = {
    id: newOpaqueId('cart'),
    tenantId: shop.tenantId,
    rev: 0,
    lines: [],
    createdAt: now,
    updatedAt: now,
    expiresAt: cartExpiryFrom(now),
  };
  await deps.carts.insert(cart);
  return toView(cart, evaluateCart(cart.lines, new Map()));
};

export const getCart = async (deps: CartDeps, host: string, cartId: string): Promise<CartView> => {
  const shop = await deps.shops.resolve(host);
  const now = deps.clock.now();
  const cart = await deps.carts.touch(shop.tenantId, cartId, now, cartExpiryFrom(now));
  if (!cart) throw notFound();
  return toView(cart, await evaluateRecord(deps, cart));
};

export interface AddCartItemInput {
  productId: string;
  variantId?: string | null | undefined;
  quantity: number;
}

export const addCartItem = async (deps: CartDeps, host: string, cartId: string, input: AddCartItemInput): Promise<CartView> => {
  const shop = await deps.shops.resolve(host);
  requireValidQuantity(input.quantity);

  const { cart, products } = await mutateCart(deps, shop.tenantId, cartId, async (current) => {
    const products = await loadProducts(deps, shop.tenantId, current.lines, [input.productId]);
    const product = products.get(input.productId);
    if (!product) throw notFound();
    const variant = pickVariant(product, input.variantId);

    const existing = current.lines.find((line) => line.productId === product.id && line.variantId === variant.id);
    const quantity = (existing?.quantity ?? 0) + input.quantity;
    if (quantity > CART_LIMITS.maxUnitsPerLine) {
      throw quantityProblem(`Puedes llevar hasta ${CART_LIMITS.maxUnitsPerLine} unidades de cada producto.`);
    }
    if (!existing && current.lines.length >= CART_LIMITS.maxLines) {
      throw validationFailed([{ field: 'productId', error: `Tu carrito ya tiene el máximo de ${CART_LIMITS.maxLines} productos.` }]);
    }
    requireStock(product, variant, quantity);

    const line = lineFor(existing?.itemId ?? newId('item'), product, variant, quantity);
    return {
      lines: existing ? current.lines.map((candidate) => (candidate.itemId === existing.itemId ? line : candidate)) : [...current.lines, line],
      products,
    };
  });
  return toView(cart, await evaluateRecord(deps, cart, products));
};

export const updateCartItem = async (
  deps: CartDeps,
  host: string,
  cartId: string,
  itemId: string,
  input: { quantity: number },
): Promise<CartView> => {
  const shop = await deps.shops.resolve(host);
  requireValidQuantity(input.quantity);

  const { cart, products } = await mutateCart(deps, shop.tenantId, cartId, async (current) => {
    const target = current.lines.find((line) => line.itemId === itemId);
    if (!target) throw notFound();
    const products = await loadProducts(deps, shop.tenantId, current.lines);
    // Un producto que ya no se puede vender (o una variante que ya no existe) no admite cambiar la cantidad: 404.
    const product = products.get(target.productId);
    const variant = product?.variants.find((candidate) => candidate.id === target.variantId);
    if (!product || !variant) throw notFound();
    requireStock(product, variant, input.quantity);

    const line = lineFor(target.itemId, product, variant, input.quantity);
    return { lines: current.lines.map((candidate) => (candidate.itemId === itemId ? line : candidate)), products };
  });
  return toView(cart, await evaluateRecord(deps, cart, products));
};

export const removeCartItem = async (deps: CartDeps, host: string, cartId: string, itemId: string): Promise<CartView> => {
  const shop = await deps.shops.resolve(host);
  const { cart } = await mutateCart(deps, shop.tenantId, cartId, async (current) => {
    if (!current.lines.some((line) => line.itemId === itemId)) throw notFound();
    return { lines: current.lines.filter((line) => line.itemId !== itemId), products: new Map() };
  });
  return toView(cart, await evaluateRecord(deps, cart));
};
