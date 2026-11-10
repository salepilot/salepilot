import { SECTION_SCHEMAS, sectionSchemaFor } from '../registry/schemas';
import { resolveBlockSettings, resolveSectionSettings } from '../schema/defaults';
import type { SettingRecord, SettingValue } from '../schema/field';
import type { BlockDefinition, SectionSchema } from '../schema/section';
import {
  TEMPLATE_SECTION_LIMIT,
  type BlockInstance,
  type SectionInstance,
  type TemplateDocument,
  type TemplatePage,
} from '../schema/template';

const uniqueId = (base: string, used: ReadonlySet<string>): string => {
  let index = 1;
  let candidate = `${base}_${index}`;
  while (used.has(candidate)) {
    index += 1;
    candidate = `${base}_${index}`;
  }
  return candidate;
};

const sectionIdSet = (document: TemplateDocument): ReadonlySet<string> =>
  new Set([...document.order, ...Object.keys(document.sections)]);

const blockIdSet = (section: SectionInstance): ReadonlySet<string> =>
  new Set([...section.blockOrder, ...Object.keys(section.blocks)]);

/** Cuenta todas las instancias, incluidas las que quedaron fuera del orden, para no superar `limit`. */
export const sectionInstanceCount = (document: TemplateDocument, type: string): number =>
  Object.values(document.sections).reduce((count, section) => (section.type === type ? count + 1 : count), 0);

export const canAddSection = (schema: SectionSchema, document: TemplateDocument): boolean =>
  document.order.length < TEMPLATE_SECTION_LIMIT &&
  schema.enabledOn.includes(document.page) &&
  (schema.limit === undefined || sectionInstanceCount(document, schema.type) < schema.limit);

export const availableSectionSchemas = (document: TemplateDocument): readonly SectionSchema[] =>
  Object.values(SECTION_SCHEMAS).filter((schema) => canAddSection(schema, document));

export const isSectionLocked = (schema: SectionSchema | undefined): boolean => schema?.locked === true;

/** Instancia nueva con los valores por defecto del schema y, si existe, el preset del tema. */
export const createSectionInstance = (schema: SectionSchema): SectionInstance => {
  const preset = schema.presets?.[0];
  const settings = resolveSectionSettings(schema, preset?.settings ?? {});
  const blocks: Record<string, BlockInstance> = {};
  const blockOrder: string[] = [];
  const usedBlockIds = new Set<string>();

  for (const presetBlock of preset?.blocks ?? []) {
    const definition = schema.blocks?.find((candidate) => candidate.type === presetBlock.type);
    if (!definition) continue;
    const id = uniqueId(definition.type, usedBlockIds);
    usedBlockIds.add(id);
    blocks[id] = {
      type: definition.type,
      enabled: true,
      settings: resolveBlockSettings(definition, presetBlock.settings),
    };
    blockOrder.push(id);
  }

  return {
    type: schema.type,
    enabled: true,
    settings,
    blocks,
    blockOrder,
  };
};

/**
 * Plantilla nueva para una página de sistema, armada solo con tipos del registro. Es el punto único que
 * reutilizarán colección, búsqueda y 404 cuando lleguen: recibe la página y los tipos en el orden deseado.
 */
export const createTemplatePreset = (page: TemplatePage, types: readonly string[]): TemplateDocument => {
  const order: string[] = [];
  const sections: Record<string, SectionInstance> = {};
  const usedIds = new Set<string>();

  for (const type of types) {
    const schema = SECTION_SCHEMAS[type];
    if (!schema || !schema.enabledOn.includes(page)) continue;
    const id = uniqueId(type, usedIds);
    usedIds.add(id);
    sections[id] = createSectionInstance(schema);
    order.push(id);
  }

  return { schemaVersion: 1, page, order, sections };
};

/** Secciones de la ficha de producto, en el orden inicial recomendado. */
export const PRODUCT_TEMPLATE_SECTION_TYPES = ['product_info', 'product_description', 'product_related'] as const;

/** Colección y búsqueda parten solo de su sección del sistema; lo demás lo añade la persona. */
export const COLLECTION_TEMPLATE_SECTION_TYPES = ['collection_listing'] as const;
export const SEARCH_TEMPLATE_SECTION_TYPES = ['search_results'] as const;

export const NOT_FOUND_TEMPLATE_SECTION_TYPES = ['not_found_message'] as const;

export const createNotFoundTemplate = (): TemplateDocument =>
  createTemplatePreset('not_found', NOT_FOUND_TEMPLATE_SECTION_TYPES);

export const CART_TEMPLATE_SECTION_TYPES = ['cart_contents'] as const;

export const createCartTemplate = (): TemplateDocument => createTemplatePreset('cart', CART_TEMPLATE_SECTION_TYPES);

export const createCollectionTemplate = (): TemplateDocument =>
  createTemplatePreset('collection', COLLECTION_TEMPLATE_SECTION_TYPES);

export const createSearchTemplate = (): TemplateDocument =>
  createTemplatePreset('search', SEARCH_TEMPLATE_SECTION_TYPES);

export const createProductTemplate = (): TemplateDocument =>
  createTemplatePreset('product', PRODUCT_TEMPLATE_SECTION_TYPES);

export const addSection = (document: TemplateDocument, schema: SectionSchema): TemplateDocument => {
  if (!canAddSection(schema, document)) return document;
  const id = uniqueId(schema.type, sectionIdSet(document));
  return {
    ...document,
    order: [...document.order, id],
    sections: { ...document.sections, [id]: createSectionInstance(schema) },
  };
};

/** Copia profunda justo después de la original; los bloques reciben ids nuevos para no chocar. */
export const duplicateSection = (document: TemplateDocument, sectionId: string): TemplateDocument => {
  const source = document.sections[sectionId];
  if (!source) return document;
  const schema = sectionSchemaFor(source.type);
  if (schema && !canAddSection(schema, document)) return document;

  const nextBlocks: Record<string, BlockInstance> = {};
  const blockIds = new Map<string, string>();
  const usedBlockIds = new Set<string>();
  for (const [oldId, block] of Object.entries(source.blocks)) {
    const nextId = uniqueId(block.type, usedBlockIds);
    usedBlockIds.add(nextId);
    blockIds.set(oldId, nextId);
    nextBlocks[nextId] = structuredClone(block);
  }

  const nextId = uniqueId(source.type, sectionIdSet(document));
  const copy: SectionInstance = {
    ...structuredClone(source),
    blocks: nextBlocks,
    blockOrder: source.blockOrder.flatMap((oldId) => {
      const mapped = blockIds.get(oldId);
      return mapped ? [mapped] : [];
    }),
  };
  const order = [...document.order];
  const index = order.indexOf(sectionId);
  order.splice(index >= 0 ? index + 1 : order.length, 0, nextId);

  return {
    ...document,
    order,
    sections: { ...document.sections, [nextId]: copy },
  };
};

export const removeSection = (document: TemplateDocument, sectionId: string): TemplateDocument => {
  const section = document.sections[sectionId];
  if (!section || isSectionLocked(sectionSchemaFor(section.type))) return document;
  const sections: Record<string, SectionInstance> = {};
  for (const [id, instance] of Object.entries(document.sections)) {
    if (id !== sectionId) sections[id] = instance;
  }
  return {
    ...document,
    order: document.order.filter((id) => id !== sectionId),
    sections,
  };
};

/** Quita una referencia rota del orden (la sección ya no existe en `sections`). */
export const removeSectionReference = (document: TemplateDocument, sectionId: string): TemplateDocument => ({
  ...document,
  order: document.order.filter((id) => id !== sectionId),
});

export const setSectionEnabled = (document: TemplateDocument, sectionId: string, enabled: boolean): TemplateDocument => {
  const section = document.sections[sectionId];
  if (!section) return document;
  if (!enabled && isSectionLocked(sectionSchemaFor(section.type))) return document;
  return {
    ...document,
    sections: { ...document.sections, [sectionId]: { ...section, enabled } },
  };
};

export const moveSection = (document: TemplateDocument, sectionId: string, to: number): TemplateDocument => {
  const from = document.order.indexOf(sectionId);
  if (from < 0) return document;
  const order = [...document.order];
  const [moved] = order.splice(from, 1);
  if (!moved) return document;
  const target = Math.max(0, Math.min(to, order.length));
  order.splice(target, 0, moved);
  return { ...document, order };
};

export const replaceSection = (document: TemplateDocument, sectionId: string, instance: SectionInstance): TemplateDocument => ({
  ...document,
  sections: { ...document.sections, [sectionId]: instance },
});

export const updateSectionSettings = (
  document: TemplateDocument,
  sectionId: string,
  patch: Readonly<Record<string, SettingValue>>,
): TemplateDocument => {
  const section = document.sections[sectionId];
  if (!section) return document;
  return {
    ...document,
    sections: {
      ...document.sections,
      [sectionId]: { ...section, settings: { ...section.settings, ...patch } },
    },
  };
};

export const canAddBlock = (
  schema: SectionSchema,
  section: SectionInstance,
  definition: BlockDefinition,
): boolean => {
  if (schema.maxBlocks !== undefined && section.blockOrder.length >= schema.maxBlocks) return false;
  if (definition.limit === undefined) return true;
  const count = section.blockOrder.reduce(
    (total, id) => (section.blocks[id]?.type === definition.type ? total + 1 : total),
    0,
  );
  return count < definition.limit;
};

export const availableBlockDefinitions = (
  schema: SectionSchema,
  section: SectionInstance,
): readonly BlockDefinition[] => (schema.blocks ?? []).filter((definition) => canAddBlock(schema, section, definition));

export const addBlock = (
  document: TemplateDocument,
  sectionId: string,
  definition: BlockDefinition,
): TemplateDocument => {
  const section = document.sections[sectionId];
  if (!section) return document;
  const schema = sectionSchemaFor(section.type);
  if (!schema || !canAddBlock(schema, section, definition)) return document;
  const id = uniqueId(definition.type, blockIdSet(section));
  const block: BlockInstance = {
    type: definition.type,
    enabled: true,
    settings: resolveBlockSettings(definition, {}),
  };
  return {
    ...document,
    sections: {
      ...document.sections,
      [sectionId]: {
        ...section,
        blocks: { ...section.blocks, [id]: block },
        blockOrder: [...section.blockOrder, id],
      },
    },
  };
};

export const setBlockEnabled = (
  document: TemplateDocument,
  sectionId: string,
  blockId: string,
  enabled: boolean,
): TemplateDocument => {
  const section = document.sections[sectionId];
  const block = section?.blocks[blockId];
  if (!section || !block) return document;
  return {
    ...document,
    sections: {
      ...document.sections,
      [sectionId]: {
        ...section,
        blocks: { ...section.blocks, [blockId]: { ...block, enabled } },
      },
    },
  };
};

export const moveBlock = (
  document: TemplateDocument,
  sectionId: string,
  blockId: string,
  to: number,
): TemplateDocument => {
  const section = document.sections[sectionId];
  if (!section) return document;
  const from = section.blockOrder.indexOf(blockId);
  if (from < 0) return document;
  const blockOrder = [...section.blockOrder];
  const [moved] = blockOrder.splice(from, 1);
  if (!moved) return document;
  const target = Math.max(0, Math.min(to, blockOrder.length));
  blockOrder.splice(target, 0, moved);
  return {
    ...document,
    sections: { ...document.sections, [sectionId]: { ...section, blockOrder } },
  };
};

export const removeBlock = (document: TemplateDocument, sectionId: string, blockId: string): TemplateDocument => {
  const section = document.sections[sectionId];
  if (!section || !section.blockOrder.includes(blockId)) return document;
  const blocks: Record<string, BlockInstance> = {};
  for (const [id, block] of Object.entries(section.blocks)) {
    if (id !== blockId) blocks[id] = block;
  }
  return {
    ...document,
    sections: {
      ...document.sections,
      [sectionId]: {
        ...section,
        blocks,
        blockOrder: section.blockOrder.filter((id) => id !== blockId),
      },
    },
  };
};

export const updateBlockSettings = (
  document: TemplateDocument,
  sectionId: string,
  blockId: string,
  patch: Readonly<Record<string, SettingValue>>,
): TemplateDocument => {
  const section = document.sections[sectionId];
  const block = section?.blocks[blockId];
  if (!section || !block) return document;
  return {
    ...document,
    sections: {
      ...document.sections,
      [sectionId]: {
        ...section,
        blocks: {
          ...section.blocks,
          [blockId]: { ...block, settings: { ...block.settings, ...patch } },
        },
      },
    },
  };
};

export interface SectionBlockEntry {
  id: string;
  block: BlockInstance | null;
  definition: BlockDefinition | undefined;
}

/** Bloques en el orden guardado, incluidos los tipos que esta versión del tema ya no conoce. */
export const sectionBlockEntries = (
  section: SectionInstance,
  schema: SectionSchema | undefined,
): readonly SectionBlockEntry[] =>
  section.blockOrder.map((id) => {
    const block = section.blocks[id] ?? null;
    return {
      id,
      block,
      definition: block ? schema?.blocks?.find((candidate) => candidate.type === block.type) : undefined,
    };
  });

/** Ajustes vigentes de una sección (los defaults viven en el schema hasta que la persona los cambia). */
export const rawSectionSettings = (section: SectionInstance): SettingRecord => ({ ...section.settings });
