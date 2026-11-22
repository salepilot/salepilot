import { afterEach, describe, expect, it } from 'vitest';
import {
  SECTION_SCHEMAS,
  TEMPLATE_SECTION_LIMIT,
  addBlock,
  addSection,
  canAddBlock,
  canAddSection,
  createProductTemplate,
  createTemplatePreset,
  duplicateSection,
  moveSection,
  removeSection,
  sectionInstanceCount,
  setSectionEnabled,
  updateSectionSettings,
  type BlockDefinition,
  type SectionInstance,
  type SectionSchema,
  type TemplateDocument,
} from '@/shared/storefront-theme';
import { expectDefined } from './expectDefined';

const blankSection = (type: string): SectionInstance => ({
  type,
  enabled: true,
  settings: {},
  blocks: {},
  blockOrder: [],
});

const sectionOfType = (document: TemplateDocument, type: string): SectionInstance => {
  const section = Object.values(document.sections).find((candidate) => candidate.type === type);
  if (!section) throw new Error(`La plantilla no tiene la sección ${type}`);
  return section;
};

const idOfType = (document: TemplateDocument, type: string): string => {
  const id = document.order.find((sectionId) => document.sections[sectionId]?.type === type);
  if (!id) throw new Error(`La plantilla no tiene la sección ${type}`);
  return id;
};

const registeredTypes: string[] = [];
const registerSchema = (schema: SectionSchema): void => {
  Object.assign(SECTION_SCHEMAS, { [schema.type]: schema });
  registeredTypes.push(schema.type);
};

afterEach(() => {
  for (const type of registeredTypes.splice(0)) Reflect.deleteProperty(SECTION_SCHEMAS, type);
});

const blockSchema: SectionSchema = {
  type: 'product_blocks_demo',
  nameKey: 'theme.sections.productRelated.name',
  enabledOn: ['product'],
  maxBlocks: 2,
  settings: [],
  blocks: [
    { type: 'item', nameKey: 'theme.blocks.faqItem.name', limit: 1, settings: [] },
    { type: 'note', nameKey: 'theme.blocks.step.name', settings: [] },
  ],
};

const itemBlock = (): BlockDefinition =>
  blockSchema.blocks?.[0] ?? { type: 'item', nameKey: 'theme.blocks.faqItem.name', settings: [] };

describe('Modelo OS 2.0: plantilla de producto', () => {
  it('crea la ficha desde el preset con las tres secciones de sistema en orden', () => {
    const template = createProductTemplate();

    expect(template.page).toBe('product');
    expect(template.order.map((sectionId) => template.sections[sectionId]?.type)).toEqual([
      'product_info',
      'product_description',
      'product_related',
    ]);
    expect(sectionOfType(template, 'product_info')).toMatchObject({ enabled: true, settings: {} });
    expect(sectionOfType(template, 'product_description').settings).toMatchObject({
      heading: '',
      showSpecifications: true,
    });
    expect(sectionOfType(template, 'product_related').settings).toMatchObject({ heading: '', limit: 4 });
  });

  it('ignora tipos desconocidos o de otra página al armar una plantilla de sistema', () => {
    const template = createTemplatePreset('product', ['product_info', 'hero', 'future_section', 'product_related']);

    expect(template.order.map((sectionId) => template.sections[sectionId]?.type)).toEqual([
      'product_info',
      'product_related',
    ]);
    expect(template.sections.future_section).toBeUndefined();
  });

  it('respeta enabledOn, limit y el tope de veinte por página', () => {
    const template = createProductTemplate();
    const infoSchema = expectDefined(SECTION_SCHEMAS.product_info);
    const relatedSchema = expectDefined(SECTION_SCHEMAS.product_related);
    const homeDocument: TemplateDocument = { schemaVersion: 1, page: 'home', order: [], sections: {} };

    expect(canAddSection(infoSchema, template)).toBe(false);
    expect(canAddSection(relatedSchema, template)).toBe(false);
    expect(canAddSection(relatedSchema, homeDocument)).toBe(false);
    expect(addSection(template, relatedSchema)).toBe(template);

    const full = createProductTemplate();
    for (let index = 0; index < TEMPLATE_SECTION_LIMIT; index += 1) {
      const id = `filler_${index}`;
      full.order.push(id);
      full.sections[id] = blankSection('product_description');
    }
    const unrelated: SectionSchema = { type: 'product_filler', nameKey: 'theme.sections.faq.name', enabledOn: ['product'], settings: [] };
    registerSchema(unrelated);
    expect(canAddSection(unrelated, full)).toBe(false);
  });

  it('oculta, mueve y quita secciones; la información de compra queda protegida', () => {
    const template = createProductTemplate();
    const infoId = idOfType(template, 'product_info');
    const descriptionId = idOfType(template, 'product_description');
    const relatedId = idOfType(template, 'product_related');

    expect(setSectionEnabled(template, infoId, false)).toBe(template);
    expect(removeSection(template, infoId)).toBe(template);

    const hidden = setSectionEnabled(template, descriptionId, false);
    expect(hidden.sections[descriptionId]?.enabled).toBe(false);

    const moved = moveSection(template, relatedId, 0);
    expect(moved.order).toEqual([relatedId, infoId, descriptionId]);

    const removed = removeSection(moved, descriptionId);
    expect(removed.order).not.toContain(descriptionId);
    expect(sectionInstanceCount(removed, 'product_description')).toBe(0);
  });

  it('no duplica una sección única, pero conserva ajustes desconocidos al editarla', () => {
    const template = createProductTemplate();
    const relatedId = idOfType(template, 'product_related');
    const withFuture = updateSectionSettings(template, relatedId, {
      heading: 'También te puede gustar',
      futureOption: true,
      futureList: ['a', 'b'],
    });

    expect(duplicateSection(withFuture, relatedId)).toBe(withFuture);
    expect(withFuture.sections[relatedId]?.settings).toMatchObject({
      heading: 'También te puede gustar',
      futureOption: true,
      futureList: ['a', 'b'],
    });
  });

  it('aplica maxBlocks y limit por tipo también en una sección de producto', () => {
    registerSchema(blockSchema);
    const document = addSection(createProductTemplate(), blockSchema);
    const sectionId = document.order[document.order.length - 1] ?? '';
    const section = document.sections[sectionId] ?? blankSection('product_blocks_demo');
    const item = itemBlock();

    const withItem = addBlock(document, sectionId, item);
    const withSecond = addBlock(withItem, sectionId, item);
    expect(withSecond.sections[sectionId]?.blockOrder).toHaveLength(1);
    expect(withSecond).toBe(withItem);

    const secondDefinition = blockSchema.blocks?.[1];
    expect(secondDefinition).toBeDefined();
    const withNote = addBlock(withItem, sectionId, secondDefinition ?? item);
    const full = withNote.sections[sectionId] ?? section;
    expect(canAddBlock(blockSchema, full, secondDefinition ?? item)).toBe(false);
    expect(addBlock(withNote, sectionId, secondDefinition ?? item)).toBe(withNote);
  });
});
