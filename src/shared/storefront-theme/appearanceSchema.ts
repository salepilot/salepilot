import { z } from 'zod';
import {
  CONTENT_LIMITS,
  IMAGE_ALT_MAX_LENGTH,
  STORE_BANNER_STYLES,
  STORE_BANNER_TARGETS,
  STORE_DENSITIES,
  STORE_HERO_VARIANTS,
  STORE_LISTING_SORTS,
  STORE_RADII,
  STORE_SECTION_KEYS,
  type StoreAppearance,
} from './appearance.constants';
import { findBannerCopyIssue } from './bannerCopy';
import { DEFAULT_APPEARANCE, completeSections } from './defaultAppearance';
import { STORE_FONT_PAIR_IDS } from './fonts.constants';
import { STOREFRONT_LAYOUT_IDS } from './layouts.constants';
import { isAccessibleAccent, isAccessiblePrimary } from './palette';
import { STORE_TEMPLATE_IDS } from './templates.constants';

const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/);
/** Solo http(s): una URL de imagen externa nunca puede ser `javascript:` ni `data:`. */
const imageUrl = z.string().regex(/^https?:\/\//i);
/** Vista previa del editor: además admite `blob:` y `data:`, la URL temporal de una imagen que aún no se sube. */
const previewImageUrl = z.string().regex(/^(https?:\/\/|blob:|data:image\/)/i);
const imageAlt = z.string().trim().min(1).max(IMAGE_ALT_MAX_LENGTH);
/** La vista previa no bloquea por un alt vacío: la imagen se prueba antes de completar el texto alternativo. */
const previewImageAlt = z.string().trim().max(IMAGE_ALT_MAX_LENGTH);
const focal = z.number().min(0).max(1);

const createImageSchema = (urlSchema: z.ZodString, altSchema: z.ZodString) =>
  z.object({
    url: urlSchema,
    alt: altSchema,
    width: z.number().int().positive(),
    height: z.number().int().positive(),
    focalX: focal,
    focalY: focal,
  });

const sectionKeySchema = z.enum(STORE_SECTION_KEYS);

const createAppearanceSchema = (urlSchema: z.ZodString, altSchema: z.ZodString) => {
  const imageSchema = createImageSchema(urlSchema, altSchema);
  return z.object({
  templateId: z.enum(STORE_TEMPLATE_IDS),
  layoutId: z.enum(STOREFRONT_LAYOUT_IDS).exactOptional(),
  colors: z.object({ primary: hexColor, accent: hexColor.nullable() }),
  fontPairId: z.enum(STORE_FONT_PAIR_IDS),
  radius: z.enum(STORE_RADII),
  density: z.enum(STORE_DENSITIES),
  sections: z.array(z.object({ key: sectionKeySchema, enabled: z.boolean() })),
  content: z.object({
    announcement: z.string().trim().max(CONTENT_LIMITS.announcement).nullable().default(null),
    heroTitle: z.string().trim().max(CONTENT_LIMITS.heroTitle).nullable(),
    heroSubtitle: z.string().trim().max(CONTENT_LIMITS.heroSubtitle).nullable(),
    storyTitle: z.string().trim().max(CONTENT_LIMITS.storyTitle).nullable(),
    storyBody: z.string().trim().max(CONTENT_LIMITS.storyBody).nullable(),
    testimonials: z
      .array(
        z.object({
          quote: z.string().trim().min(1).max(CONTENT_LIMITS.testimonialQuote),
          author: z.string().trim().min(1).max(CONTENT_LIMITS.testimonialAuthor),
        }),
      )
      .max(CONTENT_LIMITS.testimonialItems)
      .default([]),
    testimonialsConfirmed: z.boolean().default(false),
    faq: z
      .array(
        z.object({
          question: z.string().trim().min(1).max(CONTENT_LIMITS.faqQuestion),
          answer: z.string().trim().min(1).max(CONTENT_LIMITS.faqAnswer),
        }),
      )
      .max(CONTENT_LIMITS.faqItems)
      .default([]),
    steps: z
      .array(
        z.object({
          title: z.string().trim().min(1).max(CONTENT_LIMITS.stepTitle),
          description: z.string().trim().min(1).max(CONTENT_LIMITS.stepDescription),
        }),
      )
      .max(CONTENT_LIMITS.steps),
  }),
  product: z.object({ showRelated: z.boolean() }).default({ showRelated: true }),
  cart: z.object({ showSuggestions: z.boolean() }).default({ showSuggestions: true }),
  heroVariant: z.enum(STORE_HERO_VARIANTS).default('template'),
  listing: z.object({ defaultSort: z.enum(STORE_LISTING_SORTS) }).default({ defaultSort: 'popular' }),
  partners: z
    .array(z.object({ name: z.string().trim().min(1).max(CONTENT_LIMITS.partnerName), url: urlSchema, width: z.number().int().positive(), height: z.number().int().positive() }))
    .max(CONTENT_LIMITS.partnerItems)
    .default([]),
  banners: z
    .array(
      z.object({
        style: z.enum(STORE_BANNER_STYLES),
        title: z.string().trim().max(CONTENT_LIMITS.bannerTitle).nullable().refine((value) => findBannerCopyIssue(value) === null),
        text: z.string().trim().max(CONTENT_LIMITS.bannerText).nullable().refine((value) => findBannerCopyIssue(value) === null),
        ctaLabel: z.string().trim().max(CONTENT_LIMITS.bannerCta).nullable(),
        ctaTarget: z.enum(STORE_BANNER_TARGETS).nullable(),
        image: imageSchema.nullable(),
      }),
    )
    .max(CONTENT_LIMITS.bannerItems)
    .default([]),
  logo: imageSchema.nullable(),
  hero: imageSchema.nullable(),
  story: imageSchema.nullable(),
  });
};

export const storeAppearanceSchema = createAppearanceSchema(imageUrl, imageAlt);
/**
 * Igual que `storeAppearanceSchema`, pero admite imágenes locales (`blob:`/`data:`) y un texto alternativo
 * todavía vacío: la persona está probando la imagen antes de completar el formulario.
 */
export const previewAppearanceSchema = createAppearanceSchema(previewImageUrl, previewImageAlt);

/**
 * Convierte lo que llega de la API en una apariencia segura para pintar. Sin bloque, con forma inválida o con
 * colores que no cumplen AA, la tienda no se rompe: cae a los valores por defecto (el servidor ya valida; esto
 * solo evita una tienda ilegible si llegara algo inesperado).
 */
export const resolveAppearance = (raw: unknown, options: { allowLocalImages?: boolean } = {}): StoreAppearance => {
  const parsed = (options.allowLocalImages ? previewAppearanceSchema : storeAppearanceSchema).safeParse(raw);
  if (!parsed.success) return DEFAULT_APPEARANCE;
  const data = completeSections(parsed.data);
  const { colors } = data;
  const hasSafeColors = isAccessiblePrimary(colors.primary) && (colors.accent === null || isAccessibleAccent(colors.accent));
  return hasSafeColors ? data : { ...data, colors: DEFAULT_APPEARANCE.colors };
};
