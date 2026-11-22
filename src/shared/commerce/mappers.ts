import type { components } from '@salepilot/contract';
import { Money, Product, ProductSummary, StoreProductDetail, StoreProductSummary, Variant, Cart } from './types';

import { formatCurrencyCOP } from '@/shared/i18n';
import { COP, VARIANT_STOCK_UNKNOWN } from './commerce.constants';

export const mapToMoney = (amount: number): Money => ({
  amount,
  currency: COP,
  formatted: formatCurrencyCOP(amount),
});

export const mapProductSummary = (dto: StoreProductSummary): ProductSummary => ({
  id: dto.id,
  name: dto.name,
  slug: dto.slug,
  priceCop: dto.priceCop,
  price: mapToMoney(dto.priceCop),
  previousPriceCop: dto.previousPriceCop,
  previousPrice: dto.previousPriceCop ? mapToMoney(dto.previousPriceCop) : undefined,
  isAvailable: dto.isAvailable,
  imageUrl: dto.imageUrl,
  isBookable: dto.isBookable ?? false,
  hasVariants: dto.hasVariants ?? false,
  requiresVariantSelection: dto.requiresVariantSelection ?? false,
});

type ContractImage = StoreProductDetail['images'][number];
type ContractVariant = StoreProductDetail['variants'][number] & { stock?: number; name?: string };

/** Imágenes: el contrato envía { url, altText }; se tolera una lista de URLs simples. */
const mapImage = (img: ContractImage | string, fallbackAlt: string) =>
  typeof img === 'string'
    ? { url: img, alt: fallbackAlt }
    : { url: img.url, alt: img.altText || fallbackAlt };

const mapVariant = (v: ContractVariant): Variant => {
  // El contrato no informa existencias por variante; si el backend las envía se respetan.
  const hasStockCount = typeof v.stock === 'number';
  const isAvailable = (hasStockCount ? (v.stock ?? 0) > 0 : true) && v.isAvailable;
  const attributeValues = Object.values(v.attributes ?? {});
  return {
    id: v.id,
    sku: v.sku,
    attributes: v.attributes ?? {},
    price: mapToMoney(v.priceCop),
    isAvailable,
    stock: hasStockCount ? (v.stock ?? 0) : v.isAvailable ? VARIANT_STOCK_UNKNOWN : 0,
    name: attributeValues.length > 0 ? attributeValues.join(' / ') : (v.name ?? v.sku),
  };
};

export const mapProductDetail = (dto: StoreProductDetail): Product => {
  const images = (dto.images ?? []).map((img) => mapImage(img, dto.name));

  return {
    id: dto.id,
    name: dto.name,
    slug: dto.slug,
    descriptionHtml: dto.descriptionHtml,
    seoTitle: dto.seoTitle,
    seoDescription: dto.seoDescription,
    priceCop: dto.priceCop,
    price: mapToMoney(dto.priceCop),
    previousPriceCop: dto.previousPriceCop,
    previousPrice: dto.previousPriceCop ? mapToMoney(dto.previousPriceCop) : undefined,
    images,
    imageUrl: images[0]?.url,
    variants: (dto.variants ?? []).map(mapVariant),
    isAvailable: dto.availabilityStatus !== 'out_of_stock',
    stock: dto.availabilityStatus === 'in_stock' ? 50 : dto.availabilityStatus === 'low_stock' ? 5 : 0,
    specifications: [],
    relatedProducts: (dto.relatedProducts ?? []).map(mapProductSummary),
    estimatedDelivery: dto.estimatedDelivery,
    booking: dto.booking ?? null,
  };
};

export const mapCart = (dto: components['schemas']['Cart']): Cart => ({
  id: dto.id,
  subtotalCop: dto.subtotalCop,
  totalCop: dto.totalCop,
  taxAmountCop: dto.taxAmountCop,
  discountCop: dto.discountCop ?? 0,
  couponCode: dto.couponCode ?? null,
  couponNotice: dto.couponNotice ?? null,
  lines: dto.lines.map(line => ({
    id: line.itemId,
    productId: line.productId,
    productName: line.productName,
    productSlug: line.productSlug ?? line.productId,
    imageUrl: line.imageUrl,
    variantId: line.variantId,
    quantity: line.quantity,
    unitPriceCop: line.unitPriceCop,
    totalPriceCop: line.totalPriceCop,
  })),
});
