import { components } from '../api/schema';
import { Money, Product, ProductSummary, StoreProductDetail, StoreProductSummary, Variant, Cart } from './types';

const formatCurrency = (amount: number): string => 
  new Intl.NumberFormat('es-CO', { 
    style: 'currency', 
    currency: 'COP', 
    maximumFractionDigits: 0 
  }).format(amount);

export const mapToMoney = (amount: number): Money => ({
  amount,
  currency: 'COP',
  formatted: formatCurrency(amount),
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
  const images = dto.images.map(img => ({
    url: img.url,
    alt: img.altText,
  }));

  const variants: Variant[] = dto.variants.map(v => ({
    id: v.id,
    sku: v.sku,
    attributes: v.attributes,
    price: mapToMoney(v.priceCop),
    isAvailable: v.isAvailable,
    stock: v.isAvailable ? 10 : 0, // Mock stock since API doesn't provide it
    name: Object.values(v.attributes).join(' / '),
  }));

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
    specifications: [], // API doesn't provide them yet
    relatedProducts: dto.relatedProducts.map(mapProductSummary),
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
    variantName: line.variantId ? 'Variante' : undefined, // Mock variant name
    quantity: line.quantity,
    unitPriceCop: line.unitPriceCop,
    totalPriceCop: line.totalPriceCop,
    stock: 10, // Mock stock
  })),
});
