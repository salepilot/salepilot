import type { FieldError } from '../../../shared/errors.js';
import type { StoreAppearance } from './types.js';

/**
 * Reglas de apariencia que el servidor aplica por su cuenta: la interfaz las repite para avisar antes de guardar,
 * pero quien decide es el API. Es lógica pura (sin E/S). Las tablas de secciones espejan las del panel
 * (`src/shared/storefront-theme`); si una cambia, se cambia la otra en el mismo trabajo.
 */

export type SectionKey = StoreAppearance['sections'][number]['key'];
type TemplateId = StoreAppearance['templateId'];
type LayoutId = NonNullable<StoreAppearance['layoutId']>;

interface AllowedSection {
  key: SectionKey;
  required: boolean;
}

const optional = (key: SectionKey): AllowedSection => ({ key, required: false });
const required = (key: SectionKey): AllowedSection => ({ key, required: true });

const TEMPLATE_SECTIONS: Readonly<Record<TemplateId, readonly AllowedSection[]>> = {
  essential: [optional('hero'), optional('categories'), required('featured'), optional('testimonials'), optional('partners'), optional('faq'), optional('policies'), optional('contact')],
  showcase: [required('hero'), required('featured'), optional('story'), optional('categories'), optional('testimonials'), optional('partners'), optional('faq'), optional('policies'), optional('contact')],
  services: [required('hero'), required('featured'), optional('how_it_works'), optional('story'), optional('testimonials'), optional('partners'), optional('faq'), required('contact'), optional('policies')],
};

const LAYOUT_SECTIONS: Readonly<Record<LayoutId, readonly AllowedSection[]>> = {
  catalog_grid: [optional('banners'), optional('categories'), required('featured'), optional('policies')],
  monoproduct_hero: [required('hero'), optional('banners'), required('featured'), optional('story'), optional('policies')],
  editorial_magazine: [required('hero'), optional('banners'), optional('story'), required('featured'), optional('categories'), optional('testimonials'), optional('partners'), optional('faq'), optional('policies')],
  minimalist: [optional('banners'), required('featured'), optional('categories'), optional('policies')],
  promotional_retail: [optional('hero'), optional('banners'), optional('categories'), required('featured'), optional('policies')],
  visual_shopping: [required('hero'), optional('banners'), optional('story'), required('featured'), optional('categories')],
};

export const sectionsAllowedFor = (appearance: Pick<StoreAppearance, 'templateId' | 'layoutId'>): readonly AllowedSection[] =>
  appearance.layoutId ? LAYOUT_SECTIONS[appearance.layoutId] : TEMPLATE_SECTIONS[appearance.templateId];

const ON_BY_DEFAULT: ReadonlySet<SectionKey> = new Set<SectionKey>(['hero', 'categories', 'featured', 'story', 'how_it_works', 'policies']);

/**
 * PROPUESTA (ajustable): secciones iniciales de una plantilla o estructura. Van las que admite, en su orden, con las
 * obligatorias y las de uso habitual encendidas; opiniones, aliados, preguntas y banners nacen apagados (los textos los aporta el negocio).
 */
export const defaultSectionsFor = (appearance: Pick<StoreAppearance, 'templateId' | 'layoutId'>): Array<{ key: SectionKey; enabled: boolean }> =>
  sectionsAllowedFor(appearance).map((section) => ({ key: section.key, enabled: section.required || ON_BY_DEFAULT.has(section.key) }));

// ---- Color (WCAG 2.x) ----

/** Superficie clara de la tienda: no tiene modo oscuro. */
const SURFACE = '#fcfcfd';
const LIGHT_TEXT = '#ffffff';
const DARK_TEXT = '#111827';
const MIN_TEXT_CONTRAST = 4.5;
const MIN_UI_CONTRAST = 3;
const TINT_TO_LIGHT = 0.9;

type Rgb = readonly [number, number, number];

const toRgb = (hex: string): Rgb => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];

const linearize = (channel: number): number => {
  const value = channel / 255;
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
};

const luminance = (hex: string): number => {
  const [r, g, b] = toRgb(hex);
  return 0.2126 * linearize(r) + 0.7152 * linearize(g) + 0.0722 * linearize(b);
};

export const contrastRatio = (first: string, second: string): number => {
  const a = luminance(first);
  const b = luminance(second);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
};

const mix = (hex: string, other: string, amount: number): string => {
  const from = toRgb(hex);
  const to = toRgb(other);
  const channels = from.map((channel, index) => Math.round(channel + ((to[index] ?? 0) - channel) * amount));
  return `#${channels.map((channel) => channel.toString(16).padStart(2, '0')).join('')}`;
};

const readableOn = (background: string): string =>
  contrastRatio(background, LIGHT_TEXT) >= contrastRatio(background, DARK_TEXT) ? LIGHT_TEXT : DARK_TEXT;

/** El primario sirve de relleno con texto, de texto sobre la superficie y de texto sobre su tinte claro: AA en los tres usos. */
export const isAccessiblePrimary = (primary: string): boolean =>
  contrastRatio(primary, readableOn(primary)) >= MIN_TEXT_CONTRAST &&
  contrastRatio(primary, SURFACE) >= MIN_TEXT_CONTRAST &&
  contrastRatio(primary, mix(primary, LIGHT_TEXT, TINT_TO_LIGHT)) >= MIN_TEXT_CONTRAST;

/** El acento solo rellena insignias y acciones secundarias, con texto automático encima. */
export const isAccessibleAccent = (accent: string): boolean =>
  contrastRatio(accent, readableOn(accent)) >= MIN_TEXT_CONTRAST && contrastRatio(accent, SURFACE) >= MIN_UI_CONTRAST;

// ---- Textos comerciales de los banners ----

const PRICE_OR_DISCOUNT = /(\$\s?\d)|(\d\s?%)|(\b\d[\d.,]*\s?(cop|pesos|mil)\b)|(%\s?(de\s)?(dto|desc))/i;
const ARTIFICIAL_URGENCY = /(solo por hoy)|(últim[oa]s?\s+(unidades|horas|días|dias|cupos))|(se acaba)|(apres[uú]rate)|(no te lo pierdas)|(cuenta regresiva)|(oferta (rel[aá]mpago|limitada))/i;

/** Un banner no escribe precios, descuentos ni urgencia artificial: el precio real lo muestra siempre el catálogo (Ley 1480). */
const bannerCopyIssue = (value: string | null): string | null => {
  if (!value) return null;
  if (PRICE_OR_DISCOUNT.test(value)) return 'Quita precios y descuentos: el precio real lo muestra el catálogo.';
  if (ARTIFICIAL_URGENCY.test(value)) return 'Quita la urgencia artificial: no se puede prometer escasez.';
  return null;
};

// ---- Imágenes ----

/** Una imagen es de la tienda (subida a este almacenamiento) o una dirección https; nunca `http`, `data:` ni `javascript:`. */
const isAcceptedImageUrl = (url: string, isOwnUrl: (url: string) => boolean): boolean => isOwnUrl(url) || /^https:\/\//i.test(url);

export interface AppearanceCheck {
  isOwnUrl(url: string): boolean;
}

export interface AppearanceProblem extends FieldError {
  code: 'appearance_contrast' | 'validation_failed';
}

/** Problemas de la apariencia; lista vacía si se puede guardar o publicar. Cada campo usa la misma ruta que el panel. */
export const validateAppearance = (appearance: StoreAppearance, check: AppearanceCheck): AppearanceProblem[] => {
  const problems: AppearanceProblem[] = [];
  const add = (code: AppearanceProblem['code'], field: string, error: string): void => void problems.push({ code, field, error });

  if (!isAccessiblePrimary(appearance.colors.primary)) {
    add('appearance_contrast', 'appearance.colors.primary', 'El color principal no tiene contraste suficiente (WCAG AA).');
  }
  const accent = appearance.colors.accent;
  if (accent !== null && !isAccessibleAccent(accent)) {
    add('appearance_contrast', 'appearance.colors.accent', 'El color de acento no tiene contraste suficiente (WCAG AA).');
  }

  if (appearance.content.testimonials.length > 0 && !appearance.content.testimonialsConfirmed) {
    add('validation_failed', 'appearance.content.testimonialsConfirmed', 'Confirma que las opiniones son reales y autorizadas.');
  }

  const allowed = sectionsAllowedFor(appearance);
  const keys = appearance.sections.map((section) => section.key);
  const unique = new Set(keys);
  const sameSections = keys.length === allowed.length && unique.size === keys.length && allowed.every((section) => unique.has(section.key));
  if (!sameSections) {
    add('validation_failed', 'appearance.sections', 'Las secciones no corresponden a la plantilla elegida.');
  } else {
    for (const section of allowed) {
      if (section.required && appearance.sections.find((candidate) => candidate.key === section.key)?.enabled !== true) {
        add('validation_failed', `appearance.sections.${section.key}`, 'Esta sección es obligatoria en la plantilla.');
      }
    }
  }

  appearance.banners.forEach((banner, index) => {
    for (const field of ['title', 'text'] as const) {
      const issue = bannerCopyIssue(banner[field]);
      if (issue) add('validation_failed', `appearance.banners.${index}.${field}`, issue);
    }
  });

  const images: Array<[string, { url: string; alt?: string } | null | undefined]> = [
    ['appearance.logo', appearance.logo],
    ['appearance.hero', appearance.hero],
    ['appearance.story', appearance.story],
    ...appearance.banners.map((banner, index): [string, { url: string; alt?: string } | null] => [`appearance.banners.${index}.image`, banner.image]),
    ...appearance.partners.map((partner, index): [string, { url: string }] => [`appearance.partners.${index}`, partner]),
  ];
  for (const [field, image] of images) {
    if (!image) continue;
    if (!isAcceptedImageUrl(image.url, check.isOwnUrl)) {
      add('validation_failed', `${field}.url`, 'La imagen debe ser una dirección https o un archivo subido.');
    }
    if (image.alt !== undefined && image.alt.trim().length === 0) {
      add('validation_failed', `${field}.alt`, 'Describe la imagen con un texto alternativo.');
    }
  }
  return problems;
};

/** Tope de la estructura OS 2.0 que acompaña a la apariencia: evita documentos desmedidos (la forma la valida el contrato). */
export const DOCUMENT_LIMITS = { maxBytes: 200_000, maxPages: 6, maxSectionsPerPage: 20 } as const;

export const validateDocumentSize = (appearance: StoreAppearance): FieldError[] => {
  const document = appearance.document;
  if (!document) return [];
  const problems: FieldError[] = [];
  if (JSON.stringify(document).length > DOCUMENT_LIMITS.maxBytes) {
    problems.push({ field: 'appearance.document', error: 'El documento de apariencia es demasiado grande.' });
  }
  for (const [page, template] of Object.entries(document.templates)) {
    if (Object.keys(template.sections).length > DOCUMENT_LIMITS.maxSectionsPerPage || template.order.length > DOCUMENT_LIMITS.maxSectionsPerPage) {
      problems.push({ field: `appearance.document.templates.${page}`, error: 'La plantilla tiene demasiadas secciones.' });
    }
  }
  return problems;
};

// ---- Archivos ----

export const RUT_MAX_BYTES = 512 * 1024;
export type RutKind = 'pdf' | 'jpg' | 'png';

const startsWith = (bytes: Buffer, signature: readonly number[]): boolean => signature.every((value, index) => bytes[index] === value);

/** Tipo real del archivo por sus primeros bytes (nunca por el nombre ni el tipo que declara quien sube). */
export const detectRutKind = (bytes: Buffer): RutKind | null => {
  if (startsWith(bytes, [0x25, 0x50, 0x44, 0x46, 0x2d])) return 'pdf';
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return 'jpg';
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'png';
  return null;
};

/** Nombre mostrable: sin rutas ni caracteres de control, con tope de largo. */
export const cleanFileName = (raw: string, fallback: string): string => {
  const base = raw.split(/[\\/]/).pop() ?? '';
  // eslint-disable-next-line no-control-regex
  const cleaned = base.replace(/[\u0000-\u001f\u007f<>:"|?*]/g, '').trim().slice(0, 120);
  return cleaned.length > 0 ? cleaned : fallback;
};

export const APPEARANCE_VERSIONS_LIMIT = 10;
export const MEDIA_LIBRARY_LIMIT = 100;
export const SUGGESTION_PROMPT_MAX = 300;
