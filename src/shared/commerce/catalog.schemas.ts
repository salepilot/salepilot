/* eslint-disable i18next/no-literal-string -- Zod paths and issue codes are validation identifiers, not UI text. */
import { z } from 'zod';

export const catalogProductInputSchema = z.object({
  title: z.string().trim().min(2).max(180),
  slug: z.string().trim().min(2).max(180).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  descriptionHtml: z.string().max(20_000),
  status: z.enum(['draft', 'active', 'archived']),
  categoryId: z.string().nullable(),
  collectionIds: z.array(z.string()),
  tags: z.array(z.string().trim().min(1).max(80)).max(50),
  images: z.array(z.object({
    url: z.url({ protocol: /^https?$/ }),
    altText: z.string().trim().min(1).max(250),
  })).max(20),
  seoTitle: z.string().max(70),
  seoDescription: z.string().max(320),
  optionNames: z.array(z.string().trim().min(1).max(50)).max(3),
  variants: z.array(z.object({
    title: z.string().trim().min(1).max(100),
    sku: z.string().max(100),
    priceCop: z.number().int().min(0),
    compareAtPriceCop: z.number().int().min(0).nullable(),
    quantity: z.number().int().min(0),
    options: z.array(z.string().max(100)).max(3),
  })).min(1),
  trackInventory: z.boolean(),
}).superRefine((product, context) => {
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

export const catalogProductImportSchema = z.object({
  items: z.array(catalogProductInputSchema).min(1).max(500),
});
