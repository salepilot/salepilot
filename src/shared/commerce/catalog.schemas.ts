/* eslint-disable i18next/no-literal-string -- Zod paths and issue codes are validation identifiers, not UI text. */
import { z } from 'zod';

/** Imagen subida por el mock: no hay CDN, así que viaja como `data:` (solo con mocks; el servidor real da una URL https). */
const LOCAL_IMAGE_PATTERN = /^data:image\/(?:jpeg|png|webp);base64,/;

/**
 * Entrada de un producto del catálogo. `allowLocalImages` solo lo usa el servidor simulado, que conserva las imágenes
 * subidas como `data:`; el formulario valida siempre con la versión estricta (`catalogProductInputSchema`).
 */
export const createCatalogProductInputSchema = (options: { allowLocalImages?: boolean } = {}) => z.object({
  title: z.string().trim().min(2).max(180),
  slug: z.string().trim().min(2).max(180).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  descriptionHtml: z.string().max(20_000),
  status: z.enum(['draft', 'active', 'archived']),
  categoryId: z.string().nullable(),
  collectionIds: z.array(z.string()),
  tags: z.array(z.string().trim().min(1).max(80)).max(50),
  images: z.array(z.object({
    url: options.allowLocalImages
      ? z.union([z.url({ protocol: /^https?$/ }), z.string().regex(LOCAL_IMAGE_PATTERN)])
      : z.url({ protocol: /^https?$/ }),
    altText: z.string().trim().min(1).max(250),
  })).max(20),
  seoTitle: z.string().max(70),
  seoDescription: z.string().max(320),
  optionNames: z.array(z.string().trim().min(1).max(50)).max(3),
  variants: z.array(z.object({
    /** Al actualizar, el `id` de una variante existente la conserva (carrito e inventario siguen valiendo); sin `id` es nueva. */
    id: z.string().min(1).optional(),
    title: z.string().trim().min(1).max(100),
    sku: z.string().max(100),
    priceCop: z.number().int().min(0),
    compareAtPriceCop: z.number().int().min(0).nullable(),
    quantity: z.number().int().min(0),
    baseQuantity: z.number().int().min(0).optional(),
    options: z.array(z.string().max(100)).max(3),
  })).min(1),
  trackInventory: z.boolean(),
  /** Impuesto definido a mano (0.4.5). Omitido al actualizar conserva el que tenía; `null` lo quita. */
  tax: z.object({
    kind: z.literal('iva'),
    applies: z.boolean(),
    ratePercentage: z.number().min(0).max(100),
  }).nullable().optional(),
}).superRefine((product, context) => {
  // La norma tributaria exige definir el IVA a mano: un producto activo no puede quedar sin él.
  if (product.status === 'active' && !product.tax) {
    context.addIssue({ code: 'custom', path: ['tax'], message: 'tax_required' });
  }
  if (product.tax && !product.tax.applies && product.tax.ratePercentage !== 0) {
    context.addIssue({ code: 'custom', path: ['tax', 'ratePercentage'], message: 'tax_rate_without_vat' });
  }
  const skus = product.variants.map((variant) => variant.sku.trim()).filter(Boolean);
  if (new Set(skus).size !== skus.length) {
    context.addIssue({ code: 'custom', path: ['variants'], message: 'duplicate_variant_sku' });
  }
  for (const [index, variant] of product.variants.entries()) {
    if (variant.compareAtPriceCop !== null && variant.compareAtPriceCop < variant.priceCop) {
      context.addIssue({ code: 'custom', path: ['variants', index, 'compareAtPriceCop'], message: 'compare_price_below_price' });
    }
    if (variant.options.length > product.optionNames.length) {
      context.addIssue({ code: 'custom', path: ['variants', index, 'options'], message: 'variant_options_mismatch' });
    }
  }
});

/** Validación estricta del formulario y del cliente: solo URL http(s). */
export const catalogProductInputSchema = createCatalogProductInputSchema();
