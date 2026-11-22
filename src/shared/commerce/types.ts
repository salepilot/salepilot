import type { components } from '@salepilot/contract';

export type StoreProductDetail = components['schemas']['StoreProductDetail'];
export type StoreProductSummary = components['schemas']['StoreProductSummary'];
export type StoreBookingInfo = components['schemas']['StoreBookingInfo'];
export type StoreCategory = components['schemas']['StoreCategory'];

export type Money = {
  amount: number;
  currency: string;
  formatted: string;
};

export type Variant = {
  id: string;
  sku: string;
  name?: string | undefined;
  attributes: Record<string, string>;
  price: Money;
  stock: number;
  isAvailable: boolean;
};

export type ProductImage = {
  url: string;
  alt: string;
};

export type ProductSpecification = {
  name: string;
  value: string;
};

export type Product = {
  id: string;
  name: string;
  slug: string;
  descriptionHtml: string;
  seoTitle: string;
  seoDescription: string;
  priceCop: number;
  price: Money;
  previousPriceCop?: number | null | undefined;
  previousPrice?: Money | undefined;
  images: ProductImage[];
  imageUrl?: string | undefined;
  variants: Variant[];
  isAvailable: boolean;
  stock: number;
  category?: {
    id: string;
    name: string;
    slug: string;
  };
  specifications: ProductSpecification[];
  relatedProducts: ProductSummary[];
  estimatedDelivery?: string | undefined;
  /** Reglas de reserva cuando el producto es un servicio con cita; `null` si no se reserva. */
  booking?: StoreBookingInfo | null | undefined;
};

export type ProductSummary = {
  id: string;
  name: string;
  slug: string;
  priceCop: number;
  price: Money;
  previousPriceCop?: number | null | undefined;
  previousPrice?: Money | undefined;
  isAvailable: boolean;
  imageUrl: string;
  /** Servicio con la reserva activa: la tarjeta ofrece «Reservar» en lugar de «Agregar». */
  isBookable?: boolean | undefined;
  /** El producto tiene opciones (talla, color…): la tarjeta lleva a la ficha en lugar de agregar directo. */
  hasVariants?: boolean | undefined;
  requiresVariantSelection?: boolean | undefined;
};

export type CartCouponNotice = 'minimum_not_met' | 'no_longer_valid';

export type Cart = {
  id: string;
  lines: CartLine[];
  subtotalCop: number;
  /** Total con impuestos y con el descuento del cupón ya aplicado (sin envío). */
  totalCop: number;
  taxAmountCop: number;
  /** Descuento del cupón del carrito (0 sin cupón). */
  discountCop?: number | undefined;
  couponCode?: string | null | undefined;
  /** El servidor quitó el cupón tras un cambio del carrito: se avisa una sola vez. */
  couponNotice?: CartCouponNotice | null | undefined;
};

export type CartLine = {
  id: string;
  productId: string;
  productSlug: string;
  productName: string;
  imageUrl?: string | undefined;
  variantId?: string | null | undefined;
  variantName?: string | null | undefined;
  quantity: number;
  unitPriceCop: number;
  totalPriceCop: number;
  stock?: number | undefined;
};
