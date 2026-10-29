import { components } from '../api/schema';
import { Money, Product, ProductSummary, StoreProductDetail, StoreProductSummary, Variant, Cart } from './types';

import { formatCurrencyCOP } from '@/shared/i18n';

export const mapToMoney = (amount: number): Money => ({
  amount,
  currency: 'COP',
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
});

export const mapProductDetail = (dto: StoreProductDetail): Product => {
  const images = (dto.images || []).map(img => ({
    url: typeof img === 'string' ? img : img?.url || '',
    alt: typeof img === 'string' ? dto.name : (img as any)?.altText || (img as any)?.alt || dto.name,
  }));

  const variants: Variant[] = (dto.variants || []).map(v => {
    const stock = typeof (v as any).stock === 'number' ? (v as any).stock : (v.isAvailable !== false ? 10 : 0);
    const isAvailable = (typeof (v as any).stock === 'number' ? (v as any).stock > 0 : true) && (v.isAvailable ?? true);
    return {
      id: v.id,
      sku: v.sku || '',
      attributes: v.attributes || {},
      price: mapToMoney(v.priceCop ?? (v as any).price ?? dto.priceCop ?? 0),
      isAvailable,
      stock,
      name: v.attributes && Object.keys(v.attributes).length > 0 ? Object.values(v.attributes).join(' / ') : (v as any).name || 'Variante',
    };
  });

  return {
    id: dto.id,
    name: dto.name,
    slug: dto.slug,
    descriptionHtml: dto.descriptionHtml,
    priceCop: dto.priceCop,
    price: mapToMoney(dto.priceCop),
    previousPriceCop: dto.previousPriceCop,
    previousPrice: dto.previousPriceCop ? mapToMoney(dto.previousPriceCop) : undefined,
    images,
    imageUrl: images[0]?.url,
    variants,
    isAvailable: dto.availabilityStatus !== 'out_of_stock',
    stock: dto.availabilityStatus === 'in_stock' ? 50 : dto.availabilityStatus === 'low_stock' ? 5 : 0,
    specifications: [],
    relatedProducts: (dto.relatedProducts || []).map(mapProductSummary),
    estimatedDelivery: dto.estimatedDelivery,
  };
};

export const mapCart = (dto: components['schemas']['Cart']): Cart => ({
  id: dto.id,
  subtotalCop: dto.subtotalCop,
  totalCop: dto.totalCop,
  taxAmountCop: dto.taxAmountCop,
  lines: dto.lines.map(line => ({
    id: line.itemId,
    productId: line.productId,
    productName: line.productName,
    productSlug: line.productId.replace('prd_', 'product-'), // Mock slug
    imageUrl: 'https://placehold.co/100x100?text=Product', // Mock image
    variantId: line.variantId,
    variantName: (line as any).variantName || (line.variantId ? 'Talla M' : undefined),
    quantity: line.quantity,
    unitPriceCop: line.unitPriceCop,
    totalPriceCop: line.totalPriceCop,
    stock: 10, // Mock stock
  })),
});
