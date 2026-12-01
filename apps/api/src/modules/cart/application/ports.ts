import type {
  CartLine,
  PlacedOrderView,
  CartProduct,
  CartRecord,
  CheckoutChanges,
  CheckoutRecord,
  PaymentKind,
  ShopContext,
} from '../domain/types.js';

export interface Clock {
  now(): Date;
}

/**
 * Resuelve la tienda por el host de la petición (`request.host`). Lo implementa el módulo `store` vía `compose.ts`: este
 * módulo nunca importa sus internos. Lanza 404 `store_unavailable` si la tienda no existe, está en borrador o suspendida.
 */
export interface ShopResolver {
  resolve(host: string): Promise<ShopContext>;
}

/** Lectura pública del catálogo: solo productos activos con impuesto definido. La implementa el módulo de catálogo. */
export interface CartCatalog {
  findByIds(tenantId: string, ids: readonly string[]): Promise<CartProduct[]>;
}

/** Carritos anónimos. Toda consulta lleva `tenantId` y descarta los vencidos aunque Mongo aún no los haya borrado. */
export interface CartStore {
  insert(cart: CartRecord): Promise<void>;
  /** Carrito vigente de este negocio, o `null` si no existe, venció o es de otra tienda. */
  find(tenantId: string, id: string, now: Date): Promise<CartRecord | null>;
  /** Renueva el vencimiento (uso deslizante) y devuelve el carrito, o `null` si ya no está vigente. */
  touch(tenantId: string, id: string, now: Date, expiresAt: Date): Promise<CartRecord | null>;
  /**
   * Guarda las líneas solo si la revisión guardada es `expectedRev` (control de concurrencia) y renueva el vencimiento.
   * `conflict`: otra petición lo modificó entre medias; `gone`: ya no existe o venció.
   */
  saveLines(
    tenantId: string,
    id: string,
    expectedRev: number,
    lines: CartLine[],
    now: Date,
    expiresAt: Date,
  ): Promise<CartRecord | 'conflict' | 'gone'>;
}

/** Borradores de checkout. Mismos principios que `CartStore`. */
export interface CheckoutStore {
  /** `exists` si el carrito ya tiene un borrador abierto (el índice parcial lo garantiza). */
  insert(checkout: CheckoutRecord): Promise<'created' | 'exists'>;
  /** Borrador vigente de este negocio, de cualquier estado, o `null`. */
  find(tenantId: string, id: string, now: Date): Promise<CheckoutRecord | null>;
  findOpenByCart(tenantId: string, cartId: string, now: Date): Promise<CheckoutRecord | null>;
  /** Borra los borradores vencidos de ese carrito (Mongo tarda hasta un minuto en hacerlo solo). */
  removeExpiredForCart(tenantId: string, cartId: string, now: Date): Promise<void>;
  /** Aplica los cambios y renueva el vencimiento. `null` si ya no está abierto y vigente. */
  update(tenantId: string, id: string, changes: CheckoutChanges, now: Date, expiresAt: Date): Promise<CheckoutRecord | null>;
  /** Marca el borrador como completado (solo si sigue abierto) y lo conserva más tiempo para repetir la respuesta. */
  complete(tenantId: string, id: string, orderId: string, now: Date, expiresAt: Date): Promise<void>;
}

export interface OrderToPlace {
  tenantId: string;
  checkoutId: string;
  contact: { fullName: string; phone: string; email: string };
  shippingAddress: { addressLine: string; city: string; department: string; notes: string | null };
  items: Array<{ productId: string; variantId: string; name: string; quantity: number; unitPriceCop: number; totalPriceCop: number; tracked: boolean }>;
  subtotalCop: number;
  taxAmountCop: number;
  shippingCostCop: number;
  totalCop: number;
  paymentMethodKind: PaymentKind;
  acceptedAt: Date;
  policiesVersion: number;
}

/**
 * Crea el pedido. Lo implementa el módulo de pedidos vía `compose.ts`: contacto, inventario y numeración son suyos. Un
 * checkout produce un solo pedido; repetir devuelve el mismo, con el mismo token de consulta.
 */
/**
 * Pago en línea (lo implementa el módulo de pagos vía `compose.ts`). Dirección de pago del pedido si eligió pagar por
 * pasarela y aún se puede cobrar; `null` en cualquier otro caso. Repetirlo no genera otro cobro mientras el intento siga vigente.
 */
export interface HostedPayments {
  urlFor(tenantId: string, order: PlacedOrderView): Promise<string | null>;
}

export interface OrderPlacer {
  place(order: OrderToPlace): Promise<{ order: PlacedOrderView; accessToken: string }>;
  findByCheckout(tenantId: string, checkoutId: string): Promise<{ order: PlacedOrderView; accessToken: string } | null>;
}

/** Acuse de recibo del pedido a quien compró (lo envía `compose.ts` en segundo plano; un fallo nunca afecta el pedido). */
export interface OrderReceipts {
  orderPlaced(input: {
    host: string;
    tenantId: string;
    email: string;
    order: PlacedOrderView;
    deliveryName: string;
    deliveryEta: string;
    paymentInstructions: string | null;
  }): void;
}
