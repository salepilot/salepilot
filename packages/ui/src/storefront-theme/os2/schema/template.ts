import { z } from 'zod';
import {
  STORE_DENSITIES,
  STORE_RADII,
  type StoreAppearanceImage,
  type StoreFontPairId,
} from '../../appearance.constants';
import { STORE_FONT_PAIR_IDS } from '../../fonts.constants';
import type { SettingValue } from './field';

export const TEMPLATE_PAGES = ['home', 'product', 'collection', 'cart', 'search', 'not_found'] as const;
export type TemplatePage = (typeof TEMPLATE_PAGES)[number];

/** Tope de secciones por plantilla (el contrato lo replica en `StoreTemplateDocument.order`). */
export const TEMPLATE_SECTION_LIMIT = 20;

export interface BlockInstance {
  type: string;
  enabled: boolean;
  settings: Record<string, SettingValue>;
}

export interface SectionInstance {
  type: string;
  enabled: boolean;
  settings: Record<string, SettingValue>;
  blocks: Record<string, BlockInstance>;
  blockOrder: string[];
}

export interface TemplateDocument {
  schemaVersion: 1;
  page: TemplatePage;
  order: string[];
  sections: Record<string, SectionInstance>;
}

export interface AppearanceTokens {
  colors: { primary: string; accent: string | null };
  fontPairId: StoreFontPairId;
  radius: (typeof STORE_RADII)[number];
  density: (typeof STORE_DENSITIES)[number];
  logo: StoreAppearanceImage | null;
}

export interface AppearanceDocument {
  schemaVersion: 1;
  tokens: AppearanceTokens;
  templates: Record<string, TemplateDocument>;
}

const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/);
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

const settingValueSchema = z.union([
  z.string(),
  z.number(),
  z.boolean(),
  z.null(),
  z.array(z.string()),
  createImageSchema(z.string().min(1), z.string().max(160)),
]);

const blockInstanceSchema = z
  .object({
    type: z.string().min(1),
    enabled: z.boolean(),
    settings: z.record(z.string(), settingValueSchema),
  })
  .passthrough();

const sectionInstanceSchema = z
  .object({
    type: z.string().min(1),
    enabled: z.boolean(),
    settings: z.record(z.string(), settingValueSchema),
    blocks: z.record(z.string(), blockInstanceSchema),
    blockOrder: z.array(z.string().min(1)),
  })
  .passthrough();

const templateDocumentSchema = z
  .object({
    schemaVersion: z.literal(1),
    page: z.enum(TEMPLATE_PAGES),
    order: z.array(z.string().min(1)).max(TEMPLATE_SECTION_LIMIT),
    sections: z.record(z.string(), sectionInstanceSchema),
  })
  .passthrough()
  .superRefine((document, context) => {
    const ordered = new Set(document.order);

    for (const id of document.order) {
      if (!document.sections[id]) {
        context.addIssue({ code: 'custom', path: ['order'], message: 'section_missing' });
      }
    }

    for (const id of Object.keys(document.sections)) {
      if (!ordered.has(id)) {
        context.addIssue({ code: 'custom', path: ['sections', id], message: 'section_orphan' });
      }
    }

    if (ordered.size !== document.order.length) {
      context.addIssue({ code: 'custom', path: ['order'], message: 'section_duplicate' });
    }
  });

const tokensSchema = (imageSchema: z.ZodType<StoreAppearanceImage>) =>
  z.object({
    colors: z.object({ primary: hexColor, accent: hexColor.nullable() }),
    fontPairId: z.enum(STORE_FONT_PAIR_IDS),
    radius: z.enum(STORE_RADII),
    density: z.enum(STORE_DENSITIES),
    logo: imageSchema.nullable(),
  });

const createAppearanceDocumentSchema = (urlSchema: z.ZodString, altSchema: z.ZodString) => {
  const imageSchema = createImageSchema(urlSchema, altSchema);
  return z.object({
    schemaVersion: z.literal(1),
    tokens: tokensSchema(imageSchema),
    templates: z.record(z.string(), templateDocumentSchema),
  });
};

const httpsUrl = z.string().regex(/^https?:\/\//i);
const previewUrl = z.string().regex(/^(https?:\/\/|blob:|data:image\/)/i);

export const appearanceDocumentSchema = createAppearanceDocumentSchema(httpsUrl, z.string().trim().min(1).max(160));
export const previewAppearanceDocumentSchema = createAppearanceDocumentSchema(previewUrl, z.string().trim().max(160));

export interface ResolveDocumentOptions {
  /** La vista previa admite imágenes locales (`blob:` y `data:`) y un alt todavía vacío. */
  allowLocalImages?: boolean;
}

/** Convierte lo que llega de la API en un documento seguro; si no cumple, devuelve null y la tienda usa el camino legado. */
export const resolveAppearanceDocument = (
  raw: unknown,
  options: ResolveDocumentOptions = {},
): AppearanceDocument | null => {
  const schema = options.allowLocalImages ? previewAppearanceDocumentSchema : appearanceDocumentSchema;
  const parsed = schema.safeParse(raw);
  return parsed.success ? parsed.data : null;
};

/** Plantilla de una página concreta, solo si el documento es válido y la plantilla corresponde a esa página. */
export const resolveTemplateDocument = (
  raw: unknown,
  page: TemplatePage,
  options: ResolveDocumentOptions = {},
): TemplateDocument | null => {
  const document = resolveAppearanceDocument(raw, options);
  const template = document?.templates[page];
  return template && template.page === page ? template : null;
};

/**
 * Convierte el texto técnico de una sección en una instancia segura. Se usa en el editor JSON: una sección
 * desconocida o escrita a mano sigue siendo datos serializables, nunca código.
 */
export const resolveSectionInstance = (raw: unknown): SectionInstance | null => {
  const parsed = sectionInstanceSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
};
