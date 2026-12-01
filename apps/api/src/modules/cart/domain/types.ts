import type { components } from '@salepilot/contract';

export type CartView = components['schemas']['Cart'];
export type CheckoutDraftView = components['schemas']['CheckoutDraft'];

/**
 * Línea de un carrito. `unitPriceCop` es el precio que la persona vio al agregarla; el nombre, el slug y la imagen son una
 * copia para poder mostrar la línea aunque el producto deje de estar disponible. El servidor nunca confía en un precio
 * del cliente: este precio sale del catálogo.
 */
export interface CartLine {
  itemId: string;
  productId: string;
  variantId: string;
  quantity: number;
  unitPriceCop: number;
  productName: string;
  productSlug: string;
  imageUrl: string | null;
}

/** Carrito anónimo, ligado a la tienda (negocio) donde se creó. `rev` evita perder escrituras simultáneas. */
export interface CartRecord {
  id: string;
  tenantId: string;
  rev: number;
  lines: CartLine[];
  createdAt: Date;
  updatedAt: Date;
  /** Vence tras un periodo sin uso (deslizante). */
  expiresAt: Date;
}

/** Métodos de pago manuales: los configura el negocio en `/store-settings/payments/manual`. */
export type ManualPaymentKind = 'bank_transfer' | 'cash_on_delivery';

/** Método de pago que elige el comprador. `hosted_redirect` solo existe con una pasarela conectada (B13). */
export type PaymentKind = ManualPaymentKind | 'hosted_redirect';

export interface CheckoutContact {
  fullName?: string;
  email?: string;
  phone?: string;
}

export interface CheckoutAddress {
  addressLine?: string;
  city?: string;
  department?: string;
  notes?: string;
}

/**
 * Borrador de checkout. Guarda datos personales sin cifrado por campo (decisión B12b): dura 2 horas desde el último cambio
 * y Mongo lo borra solo. Nunca datos de tarjeta.
 */
export interface CheckoutRecord {
  id: string;
  tenantId: string;
  cartId: string;
  status: 'open' | 'completed' | 'expired';
  contact: CheckoutContact;
  shippingAddress: CheckoutAddress;
  deliveryOptionId: string | null;
  paymentMethodKind: PaymentKind | null;
  acceptTerms: boolean;
  acceptDataProcessing: boolean;
  /** Versión de las políticas que la persona tenía delante al aceptar; se valida al completar (B12c). */
  policiesVersion: number | null;
  /** Envío que se le mostró (para qué opción y qué subtotal): completar no cobra otro sin avisar. */
  shippingQuote: ShippingQuote | null;
  createdAt: Date;
  updatedAt: Date;
  expiresAt: Date;
}

export interface ShippingQuote {
  deliveryOptionId: string;
  cartTotalCop: number;
  costCop: number;
}

/** Cambios que llegan en un PATCH del borrador: solo lo que viene se actualiza. */
export interface CheckoutChanges {
  shippingQuote?: ShippingQuote;
  contact?: CheckoutContact;
  shippingAddress?: CheckoutAddress;
  deliveryOptionId?: string;
  paymentMethodKind?: PaymentKind;
  acceptTerms?: boolean;
  acceptDataProcessing?: boolean;
  policiesVersion?: number;
}

/** Pedido tal como lo devuelve el módulo de pedidos (forma del contrato). */
export type PlacedOrderView = components['schemas']['Order'];

/** Producto tal como lo necesita el carrito (lectura pública del catálogo). */
export interface CartProduct {
  id: string;
  slug: string;
  title: string;
  images: ReadonlyArray<{ url: string }>;
  trackInventory: boolean;
  tax: { applies: boolean; ratePercentage: number };
  variants: ReadonlyArray<{
    id: string;
    title: string;
    priceCop: number;
    quantity: number;
    options: readonly string[];
  }>;
}

export interface ShopDeliveryOption {
  id: string;
  name: string;
  costCop: number;
  estimatedDays: string;
  isEnabled: boolean;
}

/** Lo que el carrito necesita saber de la tienda publicada que resolvió el host. */
export interface ShopContext {
  tenantId: string;
  /** Versión vigente de las políticas: lo que la persona aceptó debe coincidir al completar. */
  policiesVersion: number;
  purchaseRules: { freeShippingFromCop: number | null; minimumOrderCop: number | null };
  /** Hay una pasarela conectada: se ofrece el pago en línea (`hosted_redirect`). */
  hostedPayment: boolean;
  deliveryOptions: readonly ShopDeliveryOption[];
  manualPayments: {
    bankTransfer: { isEnabled: boolean; bankName: string; accountNumber: string; holderName: string; instructions: string };
    cashOnDelivery: { isEnabled: boolean; instructions: string };
  };
}
