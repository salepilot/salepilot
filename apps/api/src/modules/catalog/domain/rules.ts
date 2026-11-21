import type { FieldError } from '../../../shared/errors.js';
import type { ProductInput, ProductStatus, ProductTax } from './types.js';

/** PROPUESTA (ajustable): límites del servidor que el contrato no fija. Cambiarlos es editar este archivo. */
export const CATALOG_LIMITS = {
  /** Variantes por producto. */
  maxVariants: 100,
  /** Precio máximo por unidad, en pesos (evita desbordes y errores de digitación). */
  maxPriceCop: 1_000_000_000,
  /** Unidades máximas por variante. */
  maxQuantity: 1_000_000,
  /** Productos por acción masiva. */
  maxBulk: 200,
  /** Largo máximo de la búsqueda `q`. */
  maxQueryLength: 100,
  /** Largo máximo de una URL de imagen. */
  maxImageUrlLength: 2048,
} as const;

/** Minúsculas y sin tildes: la búsqueda, el SKU y los nombres únicos no distinguen mayúsculas ni acentos. */
export const normalizeText = (value: string): string =>
  value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();

/** Texto único donde busca `q`: título, SKU y etiquetas. */
export const buildSearchText = (input: Pick<ProductInput, 'title' | 'tags' | 'variants'>): string =>
  normalizeText([input.title, ...input.variants.map((variant) => variant.sku), ...input.tags].join(' '));

/** Clave de un archivo subido por el catálogo (`{tenantId}/catalog/{id}.{ext}`) al final de una URL; `null` si no lo es. */
export const imageKeyOf = (url: string): string | null =>
  /(?:^|\/)([A-Za-z0-9_-]+\/catalog\/[A-Za-z0-9_-]+\.(?:jpg|png|webp))(?:[?#].*)?$/.exec(url)?.[1] ?? null;

/**
 * Claves de los archivos subidos que usa un producto: su galería y las imágenes dentro de la descripción. Se compara
 * por clave y no por URL completa: si algún día cambia la dirección pública (CDN, dominio), nada deja de coincidir.
 * La descripción ya pasó por el saneador, así que `src` va entre comillas.
 */
export const collectImageKeys = (product: Pick<ProductInput, 'images' | 'descriptionHtml'>): string[] => {
  const urls = product.images.map((image) => image.url);
  for (const match of product.descriptionHtml.matchAll(/<img\b[^>]*?\ssrc="([^"]+)"/gi)) {
    if (match[1] !== undefined) {
      urls.push(match[1].replace(/&amp;/g, '&'));
    }
  }
  return [...new Set(urls.flatMap((url) => imageKeyOf(url) ?? []))];
};

/** SKU no vacíos y normalizados: la unicidad por negocio se hace sobre esta forma. */
export const skuKeysOf = (input: Pick<ProductInput, 'variants'>): string[] =>
  input.variants.map((variant) => normalizeText(variant.sku)).filter((sku) => sku.length > 0);

/** Etiquetas sin espacios sobrantes, sin vacías y sin repetidas (sin distinguir mayúsculas). */
export const cleanTags = (tags: readonly string[]): string[] => {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const tag of tags) {
    const trimmed = tag.trim();
    const key = normalizeText(trimmed);
    if (key.length > 0 && !seen.has(key)) {
      seen.add(key);
      result.push(trimmed);
    }
  }
  return result;
};

/** Una URL de imagen se acepta si es https, o si es de nuestro propio almacenamiento (en desarrollo puede ser http). */
export const isAcceptedImageUrl = (url: string, isOwnUrl: (url: string) => boolean): boolean =>
  url.length <= CATALOG_LIMITS.maxImageUrlLength && (url.startsWith('https://') || isOwnUrl(url));

const duplicates = (values: readonly string[]): boolean => new Set(values).size !== values.length;

/**
 * Reglas de negocio del producto que el esquema del contrato no puede expresar. Devuelve todos los problemas
 * a la vez (con la ruta del campo) para que la persona los corrija de una sola vez.
 */
/** Impuesto tal como se guarda: excluido de IVA siempre con tarifa 0. */
export const normalizeTax = (tax: ProductTax): ProductTax => ({
  kind: 'iva',
  applies: tax.applies,
  ratePercentage: tax.applies ? tax.ratePercentage : 0,
});

const hasAtMostTwoDecimals = (value: number): boolean => Math.abs(value * 100 - Math.round(value * 100)) < 1e-9;

/**
 * Valida el impuesto efectivo del producto (el enviado, o el que ya tenía si se omitió). Un producto `active` no puede
 * quedar sin impuesto: la norma tributaria exige definirlo a mano, y la tienda no vende con uno supuesto.
 */
export const validateTax = (tax: ProductTax | null, status: ProductStatus): FieldError[] => {
  if (tax === null) {
    return status === 'active' ? [{ field: 'tax', error: 'Define el IVA del producto antes de activarlo.' }] : [];
  }
  const problems: FieldError[] = [];
  if (!Number.isFinite(tax.ratePercentage) || tax.ratePercentage < 0 || tax.ratePercentage > 100 || !hasAtMostTwoDecimals(tax.ratePercentage)) {
    problems.push({ field: 'tax.ratePercentage', error: 'La tarifa va de 0 a 100, con hasta 2 decimales.' });
  }
  if (!tax.applies && tax.ratePercentage !== 0) {
    problems.push({ field: 'tax.ratePercentage', error: 'Un producto sin IVA tiene tarifa 0.' });
  }
  return problems;
};

export const validateProductInput = (
  input: ProductInput,
  isOwnImageUrl: (url: string) => boolean,
): FieldError[] => {
  const problems: FieldError[] = [];

  if (input.variants.length > CATALOG_LIMITS.maxVariants) {
    problems.push({ field: 'variants', error: `Máximo ${CATALOG_LIMITS.maxVariants} variantes por producto.` });
  }
  if (duplicates(input.collectionIds)) {
    problems.push({ field: 'collectionIds', error: 'Hay colecciones repetidas.' });
  }
  const optionNames = input.optionNames.map(normalizeText);
  if (duplicates(optionNames)) {
    problems.push({ field: 'optionNames', error: 'Hay opciones repetidas.' });
  }

  const combinations = new Set<string>();
  const skus = new Set<string>();
  input.variants.forEach((variant, index) => {
    const at = `variants.${index}`;
    if (variant.options.length !== input.optionNames.length) {
      problems.push({ field: `${at}.options`, error: 'Cada variante debe tener un valor por cada opción del producto.' });
    }
    if (variant.options.some((value) => value.trim().length === 0)) {
      problems.push({ field: `${at}.options`, error: 'Los valores de las opciones no pueden estar vacíos.' });
    }
    const combination = variant.options.map(normalizeText).join('|');
    if (combinations.has(combination)) {
      problems.push({ field: `${at}.options`, error: 'Ya hay otra variante con esta misma combinación.' });
    }
    combinations.add(combination);

    if (variant.priceCop > CATALOG_LIMITS.maxPriceCop) {
      problems.push({ field: `${at}.priceCop`, error: 'El precio supera el máximo permitido.' });
    }
    if (variant.compareAtPriceCop !== null && variant.compareAtPriceCop <= variant.priceCop) {
      problems.push({ field: `${at}.compareAtPriceCop`, error: 'El precio anterior debe ser mayor que el precio.' });
    }
    if (variant.quantity > CATALOG_LIMITS.maxQuantity) {
      problems.push({ field: `${at}.quantity`, error: 'La cantidad supera el máximo permitido.' });
    }
    const sku = normalizeText(variant.sku);
    if (sku.length > 0) {
      if (skus.has(sku)) {
        problems.push({ field: `${at}.sku`, error: 'El SKU está repetido en este producto.' });
      }
      skus.add(sku);
    }
  });

  input.images.forEach((image, index) => {
    if (!isAcceptedImageUrl(image.url, isOwnImageUrl)) {
      problems.push({ field: `images.${index}.url`, error: 'La imagen debe ser una dirección https o un archivo subido.' });
    }
    if (image.altText.trim().length === 0) {
      problems.push({ field: `images.${index}.altText`, error: 'Describe la imagen con un texto alternativo.' });
    }
  });

  return problems;
};
