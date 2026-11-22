import { isValueField, type SettingRecord, type SettingValue, type ValueSettingField } from './field';
import type { BlockDefinition, SectionSchema } from './section';
import type { SectionInstance } from './template';

/** Valor inicial de un campo cuando la instancia todavía no lo guardó. */
export const defaultValueFor = (field: ValueSettingField): SettingValue => {
  switch (field.type) {
    case 'text':
    case 'textarea':
    case 'richtext':
      return field.default ?? '';
    case 'url':
      return field.default ?? '';
    case 'image_picker':
      return field.default ?? null;
    case 'color':
    case 'select':
    case 'range':
    case 'checkbox':
      return field.default;
  }
};

/** Ajustes de la sección con los valores por defecto del schema aplicados. */
export const resolveSectionSettings = (
  schema: SectionSchema,
  values: Readonly<Record<string, SettingValue>>,
): SettingRecord => {
  const resolved: SettingRecord = {};
  for (const field of schema.settings) {
    if (!isValueField(field)) continue;
    const value = values[field.id];
    resolved[field.id] = value === undefined ? defaultValueFor(field) : value;
  }
  return resolved;
};

export const resolveBlockSettings = (
  definition: BlockDefinition,
  values: Readonly<Record<string, SettingValue>>,
): SettingRecord => {
  const resolved: SettingRecord = {};
  for (const field of definition.settings) {
    if (!isValueField(field)) continue;
    const value = values[field.id];
    resolved[field.id] = value === undefined ? defaultValueFor(field) : value;
  }
  return resolved;
};

export interface ResolvedBlock {
  id: string;
  type: string;
  settings: SettingRecord;
}

/**
 * Bloques de una sección agrupados por tipo y en el orden guardado. Un bloque desconocido o desactivado se omite;
 * sus datos permanecen en el documento para que una versión futura pueda volver a mostrarlo.
 */
export const resolveSectionBlocks = (
  schema: SectionSchema,
  instance: SectionInstance,
): Record<string, readonly ResolvedBlock[]> => {
  const grouped: Record<string, ResolvedBlock[]> = {};
  for (const definition of schema.blocks ?? []) {
    grouped[definition.type] = [];
  }

  for (const blockId of instance.blockOrder) {
    const block = instance.blocks[blockId];
    if (!block || !block.enabled) continue;
    const definition = schema.blocks?.find((candidate) => candidate.type === block.type);
    if (!definition) continue;
    grouped[block.type]?.push({
      id: blockId,
      type: block.type,
      settings: resolveBlockSettings(definition, block.settings),
    });
  }

  return grouped;
};
