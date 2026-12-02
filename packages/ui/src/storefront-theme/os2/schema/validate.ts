import { isValueField, type SettingField, type SettingValue } from './field';
import type { SectionSchema } from './section';
import type { TemplateDocument } from './template';

export type TemplateIssueSeverity = 'error' | 'warning';

export interface TemplateIssue {
  path: string;
  code: string;
  severity: TemplateIssueSeverity;
}

export interface ValidateTemplateOptions {
  /** La vista previa admite imágenes locales (`blob:` y `data:`). */
  allowLocalImages?: boolean;
  /**
   * Exige texto alternativo aunque la imagen sea local. El guardado del borrador lo activa: la vista previa
   * puede mostrar una foto recién elegida antes de completar el alt, pero el servidor no la acepta así.
   */
  requireAlt?: boolean;
  /**
   * Permite `blob:` en las imágenes. La vista previa lo usa; el guardado y el mock lo apagan para no
   * persistir una URL temporal que la tienda pública no puede cargar. `data:image/` sigue permitido en el
   * mock porque su biblioteca de medios no tiene CDN.
   */
  allowBlobImages?: boolean;
}

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;
const HTTP_URL = /^https?:\/\//i;
const PREVIEW_URL = /^(https?:\/\/|blob:|data:image\/)/i;
/** Al guardar no se acepta `blob:`: es una URL del navegador del editor que la tienda no puede cargar. */
const STORED_URL = /^(https?:\/\/|data:image\/)/i;

const issue = (
  issues: TemplateIssue[],
  path: string,
  code: string,
  severity: TemplateIssueSeverity = 'error',
): void => {
  issues.push({ path, code, severity });
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const validateImage = (
  value: unknown,
  path: string,
  issues: TemplateIssue[],
  options: ValidateTemplateOptions,
): void => {
  if (value === null) return;
  if (!isRecord(value)) {
    issue(issues, path, 'image_invalid');
    return;
  }

  const url = value.url;
  const alt = value.alt;
  const width = value.width;
  const height = value.height;
  const focalX = value.focalX;
  const focalY = value.focalY;
  const allowBlob = options.allowBlobImages ?? true;
  const urlPattern = options.allowLocalImages ? (allowBlob ? PREVIEW_URL : STORED_URL) : HTTP_URL;
  const mustHaveAlt = options.requireAlt ?? !options.allowLocalImages;

  if (typeof url !== 'string' || !urlPattern.test(url)) issue(issues, `${path}.url`, 'image_url');
  if (typeof alt !== 'string' || (mustHaveAlt && alt.trim() === '')) issue(issues, `${path}.alt`, 'image_alt');
  if (typeof width !== 'number' || !Number.isInteger(width) || width <= 0) issue(issues, `${path}.width`, 'image_size');
  if (typeof height !== 'number' || !Number.isInteger(height) || height <= 0) issue(issues, `${path}.height`, 'image_size');
  if (typeof focalX !== 'number' || focalX < 0 || focalX > 1) issue(issues, `${path}.focalX`, 'image_focal');
  if (typeof focalY !== 'number' || focalY < 0 || focalY > 1) issue(issues, `${path}.focalY`, 'image_focal');
};

const validateSetting = (
  field: SettingField,
  value: SettingValue | undefined,
  path: string,
  issues: TemplateIssue[],
  options: ValidateTemplateOptions,
): void => {
  if (!isValueField(field) || value === undefined) return;

  switch (field.type) {
    case 'text':
    case 'textarea':
    case 'richtext':
      if (typeof value !== 'string') {
        issue(issues, path, 'text_invalid');
        return;
      }
      if (field.maxLength !== undefined && value.length > field.maxLength) issue(issues, path, 'text_too_long');
      return;
    case 'url':
      if (typeof value !== 'string') {
        issue(issues, path, 'url_invalid');
        return;
      }
      // Un enlace del negocio siempre es http(s): ni `javascript:` ni un `blob:` del editor.
      if (value.trim() !== '' && !HTTP_URL.test(value)) {
        issue(issues, path, 'url_scheme');
      }
      return;
    case 'image_picker':
      validateImage(value, path, issues, options);
      return;
    case 'color':
      if (typeof value !== 'string' || !HEX_COLOR.test(value)) issue(issues, path, 'color_invalid');
      return;
    case 'select':
      if (typeof value !== 'string' || !field.options.some((option) => option.value === value)) {
        issue(issues, path, 'select_invalid');
      }
      return;
    case 'range':
      if (typeof value !== 'number' || value < field.min || value > field.max) issue(issues, path, 'range_invalid');
      return;
    case 'checkbox':
      if (typeof value !== 'boolean') issue(issues, path, 'checkbox_invalid');
      return;
  }
};

const validateSettings = (
  schema: { settings: readonly SettingField[] },
  values: Readonly<Record<string, SettingValue>>,
  path: string,
  issues: TemplateIssue[],
  options: ValidateTemplateOptions,
): void => {
  for (const field of schema.settings) {
    if (!isValueField(field)) continue;
    validateSetting(field, values[field.id], `${path}.${field.id}`, issues, options);
  }
};

/**
 * Valida una plantilla contra el catálogo de secciones. Los tipos desconocidos son advertencias, no errores:
 * una versión nueva del tema puede retirar una sección y el documento debe conservar sus datos.
 */
export const validateTemplateDocument = (
  document: TemplateDocument,
  schemas: Readonly<Record<string, SectionSchema>>,
  options: ValidateTemplateOptions = {},
): TemplateIssue[] => {
  const issues: TemplateIssue[] = [];
  const ordered = new Set<string>();

  for (const id of document.order) {
    if (ordered.has(id)) issue(issues, `order.${id}`, 'section_duplicate');
    ordered.add(id);
    if (!document.sections[id]) issue(issues, `order.${id}`, 'section_missing');
  }

  for (const id of Object.keys(document.sections)) {
    if (!ordered.has(id)) issue(issues, `sections.${id}`, 'section_orphan');
  }

  const instanceCount = new Map<string, number>();

  for (const id of document.order) {
    const section = document.sections[id];
    if (!section) continue;

    const schema = schemas[section.type];
    if (!schema) {
      issue(issues, `sections.${id}.type`, 'section_unknown', 'warning');
      continue;
    }

    instanceCount.set(section.type, (instanceCount.get(section.type) ?? 0) + 1);
    if (schema.limit !== undefined && (instanceCount.get(section.type) ?? 0) > schema.limit) {
      issue(issues, `sections.${id}.type`, 'section_limit');
    }

    if (!schema.enabledOn.includes(document.page)) issue(issues, `sections.${id}.type`, 'section_page');
    if (schema.locked && !section.enabled) issue(issues, `sections.${id}.enabled`, 'section_locked');

    validateSettings(schema, section.settings, `sections.${id}.settings`, issues, options);

    const blockOrder = new Set<string>();
    for (const blockId of section.blockOrder) {
      if (blockOrder.has(blockId)) issue(issues, `sections.${id}.blockOrder`, 'block_duplicate');
      blockOrder.add(blockId);
      if (!section.blocks[blockId]) issue(issues, `sections.${id}.blockOrder`, 'block_missing');
    }

    if (schema.maxBlocks !== undefined && section.blockOrder.length > schema.maxBlocks) {
      issue(issues, `sections.${id}.blockOrder`, 'block_limit');
    }

    const perType = new Map<string, number>();
    for (const blockId of section.blockOrder) {
      const block = section.blocks[blockId];
      if (!block) continue;
      const definition = schema.blocks?.find((candidate) => candidate.type === block.type);
      if (!definition) {
        issue(issues, `sections.${id}.blocks.${blockId}.type`, 'block_unknown', 'warning');
        continue;
      }
      perType.set(block.type, (perType.get(block.type) ?? 0) + 1);
      if (definition.limit !== undefined && (perType.get(block.type) ?? 0) > definition.limit) {
        issue(issues, `sections.${id}.blocks.${blockId}.type`, 'block_limit');
      }
      validateSettings(definition, block.settings, `sections.${id}.blocks.${blockId}.settings`, issues, options);
    }
  }

  return issues;
};

export const hasTemplateErrors = (issues: readonly TemplateIssue[]): boolean =>
  issues.some((finding) => finding.severity === 'error');
