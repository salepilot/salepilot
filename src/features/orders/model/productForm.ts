/* eslint-disable i18next/no-literal-string -- rutas e códigos de incidencia de Zod: identificadores, no texto visible. */
import { z } from 'zod';
import type { CatalogProduct, CatalogProductInput } from '@/shared/api';
import type { ImageUploadItem } from '@/shared/ui';
import { moneyToInput, parseMoneyInput } from '@/shared/commerce/money';
import { CATALOG_PRODUCT_STATUS } from '../api/catalog.constants';

/** Máximo de imágenes por producto (contrato: `images` admite hasta 20). */
export const PRODUCT_IMAGES_MAX = 20;

export interface VariantFormValues {
  /** Id de una variante ya guardada: al actualizar la conserva (carrito e inventario siguen valiendo). */
  id?: string | undefined;
  title: string;
  sku: string;
  /** Precio en texto (coma o punto decimal, hasta 2 decimales); el esquema lo valida y `toProductInput` lo convierte. */
  priceCop: string;
  compareAtPriceCop: string;
  quantity: number;
  options: string;
}

/** Cómo se define el impuesto del producto en el formulario (se guarda como `tax` del contrato). */
export const TAX_MODE = { unset: 'unset', vat: 'vat', noVat: 'no_vat' } as const;
export type TaxMode = (typeof TAX_MODE)[keyof typeof TAX_MODE];

/** Tarifas de IVA más comunes: atajos del campo; la tarifa siempre se escribe a mano. */
export const TAX_RATE_SHORTCUTS = [19, 5, 0] as const;
/** Id de la lista de atajos que usa el campo de tarifa (`datalist`). */
export const TAX_RATE_LIST_ID = 'catalog-tax-rates';

export interface ProductFormValues {
  title: string;
  slug: string;
  descriptionHtml: string;
  status: CatalogProduct['status'];
  categoryId: string;
  collectionIds: string[];
  tags: string;
  /** Imágenes con su texto alternativo; las que traen `file` se suben al guardar. */
  images: ImageUploadItem[];
  seoTitle: string;
  seoDescription: string;
  optionNames: string;
  variants: VariantFormValues[];
  trackInventory: boolean;
  taxMode: TaxMode;
  /** Tarifa en texto (con coma o punto); solo cuenta si `taxMode` es `vat`. */
  taxRate: string;
}

export const emptyVariant = (title = ''): VariantFormValues => ({
  title,
  sku: '',
  priceCop: '0',
  compareAtPriceCop: '',
  quantity: 0,
  options: '',
});

export const productFormSchema = z.object({
  title: z.string().trim().min(2).max(180),
  slug: z.string().trim().min(2).max(180).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  descriptionHtml: z.string().max(20_000),
  status: z.enum([
    CATALOG_PRODUCT_STATUS.draft,
    CATALOG_PRODUCT_STATUS.active,
    CATALOG_PRODUCT_STATUS.archived,
  ]),
  categoryId: z.string(),
  collectionIds: z.array(z.string()),
  tags: z.string(),
  images: z.array(z.object({
    key: z.string(),
    url: z.string(),
    // El texto alternativo es obligatorio también en imágenes por enlace (WCAG 2.2).
    altText: z.string().trim().min(1).max(250),
    file: z.custom<File>((value) => value instanceof File).optional(),
    previewUrl: z.string().optional(),
  })).max(PRODUCT_IMAGES_MAX),
  seoTitle: z.string().max(70),
  seoDescription: z.string().max(320),
  optionNames: z.string(),
  variants: z.array(z.object({
    id: z.string().min(1).optional(),
    title: z.string().trim().min(1).max(100),
    sku: z.string().max(100),
    priceCop: z.string().refine((value) => parseMoneyInput(value) !== null),
    compareAtPriceCop: z.string().refine((value) => value.trim() === '' || parseMoneyInput(value) !== null),
    quantity: z.number().int().min(0),
    options: z.string(),
  })).min(1),
  trackInventory: z.boolean(),
  taxMode: z.enum([TAX_MODE.unset, TAX_MODE.vat, TAX_MODE.noVat]),
  taxRate: z.string(),
}).superRefine((values, context) => {
  if (values.taxMode === TAX_MODE.vat && parseTaxRate(values.taxRate) === null) {
    context.addIssue({ code: 'custom', path: ['taxRate'], message: 'tax_rate_invalid' });
  }
  if (values.status === CATALOG_PRODUCT_STATUS.active && values.taxMode === TAX_MODE.unset) {
    context.addIssue({ code: 'custom', path: ['taxMode'], message: 'tax_required' });
  }
});

/** Tarifa de 0 a 100 con hasta 2 decimales (acepta coma); `null` si no es válida. */
export const parseTaxRate = (value: string): number | null => {
  const normalized = value.trim().replace(',', '.');
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(normalized)) return null;
  const rate = Number(normalized);
  return rate >= 0 && rate <= 100 ? rate : null;
};

const splitList = (value: string): string[] =>
  value.split('|').map((item) => item.trim()).filter(Boolean);

export const slugify = (value: string): string =>
  value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** `defaultVariantTitle` es el nombre (ya traducido) de la única variante de un producto nuevo. */
export const toFormValues = (defaultVariantTitle: string, product?: CatalogProduct): ProductFormValues => {
  if (!product) {
    return {
      title: '',
      slug: '',
      descriptionHtml: '',
      status: CATALOG_PRODUCT_STATUS.draft,
      categoryId: '',
      collectionIds: [],
      tags: '',
      images: [],
      seoTitle: '',
      seoDescription: '',
      optionNames: '',
      variants: [emptyVariant(defaultVariantTitle)],
      trackInventory: true,
      taxMode: TAX_MODE.unset,
      taxRate: '',
    };
  }
  return {
    title: product.title,
    slug: product.slug,
    descriptionHtml: product.descriptionHtml,
    status: product.status,
    categoryId: product.categoryId ?? '',
    collectionIds: product.collectionIds,
    tags: product.tags.join(', '),
    images: product.images.map((image, index) => ({ key: `saved_${index}`, url: image.url, altText: image.altText })),
    seoTitle: product.seoTitle,
    seoDescription: product.seoDescription,
    optionNames: product.optionNames.join('|'),
    variants: product.variants.map((variant) => ({
      id: variant.id,
      title: variant.title,
      sku: variant.sku,
      priceCop: moneyToInput(variant.priceCop),
      compareAtPriceCop: variant.compareAtPriceCop === null ? '' : moneyToInput(variant.compareAtPriceCop),
      quantity: variant.quantity,
      options: variant.options.join('|'),
    })),
    trackInventory: product.trackInventory,
    taxMode: product.tax === null ? TAX_MODE.unset : product.tax.applies ? TAX_MODE.vat : TAX_MODE.noVat,
    taxRate: product.tax?.applies ? String(product.tax.ratePercentage) : '',
  };
};

/** `unset` envía `null` (quita el impuesto); la tarifa de un producto sin IVA es siempre 0. */
const toTax = (values: ProductFormValues): Exclude<CatalogProductInput['tax'], undefined> => {
  if (values.taxMode === TAX_MODE.unset) return null;
  if (values.taxMode === TAX_MODE.noVat) return { kind: 'iva', applies: false, ratePercentage: 0 };
  return { kind: 'iva', applies: true, ratePercentage: parseTaxRate(values.taxRate) ?? 0 };
};

export const toProductInput = (values: ProductFormValues): CatalogProductInput => ({
  title: values.title.trim(),
  slug: values.slug.trim(),
  descriptionHtml: values.descriptionHtml,
  status: values.status,
  categoryId: values.categoryId || null,
  collectionIds: values.collectionIds,
  tags: splitList(values.tags.replaceAll(',', '|')),
  // Las imágenes pendientes ya se subieron antes de llegar aquí: cada una trae su URL definitiva.
  images: values.images.map((image) => ({ url: image.url, altText: image.altText.trim() })),
  seoTitle: values.seoTitle,
  seoDescription: values.seoDescription,
  optionNames: splitList(values.optionNames),
  variants: values.variants.map((variant) => ({
    ...(variant.id ? { id: variant.id } : {}),
    title: variant.title.trim(),
    sku: variant.sku.trim(),
    priceCop: parseMoneyInput(variant.priceCop) ?? 0,
    compareAtPriceCop: variant.compareAtPriceCop.trim() === '' ? null : parseMoneyInput(variant.compareAtPriceCop),
    quantity: variant.quantity,
    options: splitList(variant.options),
  })),
  trackInventory: values.trackInventory,
  tax: toTax(values),
});
