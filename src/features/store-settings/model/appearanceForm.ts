import { translateKey } from '@/shared/i18n';
import * as z from 'zod';
import type { components } from '@/shared/api';
import type { TranslationKey } from '@/shared/i18n/types';
import {
  CONTENT_LIMITS,
  IMAGE_ALT_MAX_LENGTH,
  findBannerCopyIssue,
  issueMessageKey,
  previewAppearanceDocumentSchema,
  STORE_BANNER_STYLES,
  STORE_BANNER_TARGETS,
  STORE_DENSITIES,
  STORE_FONT_PAIR_IDS,
  STORE_HERO_VARIANTS,
  STORE_LISTING_SORTS,
  STORE_RADII,
  STORE_SECTION_KEYS,
  STORE_TEMPLATE_IDS,
  STOREFRONT_LAYOUT_IDS,
  validateAppearance,
  validateAppearanceDocumentTemplates,
  type AppearanceIssueCode,
} from '@/shared/storefront-theme';
import { DOCUMENT_ZOD_PATH } from './appearanceOs2.constants';

type Translate = (key: TranslationKey) => string;
type StoreAppearanceDocument = components['schemas']['StoreAppearanceDocument'];

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;
const FOCAL_MIN = 0;
const FOCAL_MAX = 1;
const BANNER_CTA_PATH: string[] = ['ctaLabel'];
const BANNER_COPY_FIELDS = ['title', 'text'] as const;

/** Dónde se muestra cada regla de apariencia del servidor dentro del formulario, y con qué texto. */
const ISSUE_PATH: Readonly<Record<AppearanceIssueCode, readonly string[]>> = {
  primary_contrast: ['colors', 'primary'],
  accent_contrast: ['colors', 'accent'],
  sections_mismatch: ['sections'],
  required_section_off: ['sections'],
  testimonials_unconfirmed: ['content', 'testimonialsConfirmed'],
};
const ISSUE_MESSAGE: Readonly<Record<AppearanceIssueCode, TranslationKey>> = {
  primary_contrast: 'storeSettings.appearanceColors.errPrimary',
  accent_contrast: 'storeSettings.appearanceColors.errAccent',
  sections_mismatch: 'storeSettings.appearanceSections.errSections',
  required_section_off: 'storeSettings.appearanceSections.errSections',
  testimonials_unconfirmed: 'storeSettings.appearanceContent.errTestimonialsUnconfirmed',
};

/**
 * Esquema de la apariencia dentro del formulario de «Mi tienda». Admite la URL temporal (`blob:`) de una imagen
 * que aún no se subió; el servidor valida de nuevo todo al guardar y al publicar.
 */
export const createAppearanceFormSchema = (t: Translate) => {
  const text = (max: number) => z.string().trim().max(max).nullable();
  const image = z
    .object({
      url: z.string().min(1),
      alt: z.string().trim().min(1, t('storeSettings.appearanceImages.errAlt')).max(IMAGE_ALT_MAX_LENGTH),
      width: z.number().int().positive(),
      height: z.number().int().positive(),
      focalX: z.number().min(FOCAL_MIN).max(FOCAL_MAX),
      focalY: z.number().min(FOCAL_MIN).max(FOCAL_MAX),
    })
    .nullable();
  const hex = z.string().regex(HEX_COLOR);

  return z
    .object({
      templateId: z.enum(STORE_TEMPLATE_IDS),
      layoutId: z.enum(STOREFRONT_LAYOUT_IDS).optional(),
      colors: z.object({ primary: hex, accent: hex.nullable() }),
      fontPairId: z.enum(STORE_FONT_PAIR_IDS),
      radius: z.enum(STORE_RADII),
      density: z.enum(STORE_DENSITIES),
      document: z
        .custom<StoreAppearanceDocument>(
          (value) => previewAppearanceDocumentSchema.safeParse(value).success,
          { message: t('storeSettings.os2.errDocument') },
        )
        .optional(),
      sections: z.array(z.object({ key: z.enum(STORE_SECTION_KEYS), enabled: z.boolean() })),
      content: z.object({
        announcement: text(CONTENT_LIMITS.announcement),
        testimonials: z
          .array(
            z.object({
              quote: z.string().trim().min(1, t('storeSettings.appearanceContent.errTestimonialEmpty')).max(CONTENT_LIMITS.testimonialQuote),
              author: z.string().trim().min(1, t('storeSettings.appearanceContent.errTestimonialEmpty')).max(CONTENT_LIMITS.testimonialAuthor),
            }),
          )
          .max(CONTENT_LIMITS.testimonialItems),
        testimonialsConfirmed: z.boolean(),
        faq: z
          .array(
            z.object({
              question: z.string().trim().min(1, t('storeSettings.appearanceContent.errFaqEmpty')).max(CONTENT_LIMITS.faqQuestion),
              answer: z.string().trim().min(1, t('storeSettings.appearanceContent.errFaqEmpty')).max(CONTENT_LIMITS.faqAnswer),
            }),
          )
          .max(CONTENT_LIMITS.faqItems),
        heroTitle: text(CONTENT_LIMITS.heroTitle),
        heroSubtitle: text(CONTENT_LIMITS.heroSubtitle),
        storyTitle: text(CONTENT_LIMITS.storyTitle),
        storyBody: text(CONTENT_LIMITS.storyBody),
        steps: z
          .array(
            z.object({
              title: z.string().trim().min(1, t('storeSettings.appearanceContent.errStepEmpty')).max(CONTENT_LIMITS.stepTitle),
              description: z.string().trim().min(1, t('storeSettings.appearanceContent.errStepEmpty')).max(CONTENT_LIMITS.stepDescription),
            }),
          )
          .max(CONTENT_LIMITS.steps),
      }),
      product: z.object({ showRelated: z.boolean() }),
      heroVariant: z.enum(STORE_HERO_VARIANTS),
      partners: z
        .array(
          z.object({
            name: z.string().trim().min(1, t('storeSettings.appearanceContent.errPartnerName')).max(CONTENT_LIMITS.partnerName),
            url: z.string().min(1),
            width: z.number().int().positive(),
            height: z.number().int().positive(),
          }),
        )
        .max(CONTENT_LIMITS.partnerItems),
      banners: z
        .array(
          z
            .object({
              style: z.enum(STORE_BANNER_STYLES),
              title: text(CONTENT_LIMITS.bannerTitle),
              text: text(CONTENT_LIMITS.bannerText),
              ctaLabel: text(CONTENT_LIMITS.bannerCta),
              ctaTarget: z.enum(STORE_BANNER_TARGETS).nullable(),
              image,
            })
            .superRefine((banner, ctx) => {
              const hasImage = banner.image !== null && banner.style !== 'text';
              if (banner.style === 'image' ? !hasImage : !banner.title && !banner.text && !hasImage) {
                ctx.addIssue({ code: 'custom', path: [], message: t('storeSettings.appearanceContent.errBannerEmpty') });
              }
              for (const field of BANNER_COPY_FIELDS) {
                if (findBannerCopyIssue(banner[field]) !== null) {
                  ctx.addIssue({ code: 'custom', path: [field], message: t('storeSettings.appearanceContent.errBannerCopy') });
                }
              }
              if (Boolean(banner.ctaLabel) !== Boolean(banner.ctaTarget) && banner.style !== 'image') {
                ctx.addIssue({ code: 'custom', path: [...BANNER_CTA_PATH], message: t('storeSettings.appearanceContent.errBannerCta') });
              }
            }),
        )
        .max(CONTENT_LIMITS.bannerItems),
      listing: z.object({ defaultSort: z.enum(STORE_LISTING_SORTS) }),
      cart: z.object({ showSuggestions: z.boolean() }),
      logo: image,
      hero: image,
      story: image,
    })
    .superRefine((value, ctx) => {
      for (const issue of validateAppearance(value)) {
        ctx.addIssue({ code: 'custom', path: [...ISSUE_PATH[issue.code]], message: t(ISSUE_MESSAGE[issue.code]) });
      }

      if (!value.document) return;
      const parsed = previewAppearanceDocumentSchema.safeParse(value.document);
      if (!parsed.success) return;
      for (const issue of validateAppearanceDocumentTemplates(parsed.data, {
        allowLocalImages: true,
        allowBlobImages: false,
        requireAlt: true,
      })) {
        if (issue.severity !== 'error') continue;
        const path = issue.path
          .split('.')
          .map((segment) => (/^\d+$/.test(segment) ? Number(segment) : segment));
        ctx.addIssue({ code: 'custom', path: [...DOCUMENT_ZOD_PATH, ...path], message: translateKey(issueMessageKey(issue.code)) });
      }
    });
};

export type AppearanceFormValue = z.infer<ReturnType<typeof createAppearanceFormSchema>>;

/** Compara por valor, sin depender del orden de las claves ni de las que valen `undefined`. */
export const isSameAppearance = (a: unknown, b: unknown): boolean => {
  if (Object.is(a, b)) return true;
  if (Array.isArray(a) || Array.isArray(b)) {
    return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((item, index) => isSameAppearance(item, b[index]));
  }
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  const left = Object.entries(a).filter(([, value]) => value !== undefined);
  const right = new Map(Object.entries(b).filter(([, value]) => value !== undefined));
  return left.length === right.size && left.every(([key, value]) => right.has(key) && isSameAppearance(value, right.get(key)));
};

/** Texto vacío = sin texto (`null`), para que la sección no se muestre. */
export const toNullableText = (value: string): string | null => (value.trim() === '' ? null : value);
