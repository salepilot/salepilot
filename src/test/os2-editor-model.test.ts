import { afterEach, describe, expect, it } from 'vitest';
import {
  SECTION_SCHEMAS,
  TEMPLATE_SECTION_LIMIT,
  addBlock,
  addSection,
  availableBlockDefinitions,
  availableSectionSchemas,
  canAddBlock,
  canAddSection,
  createSectionInstance,
  duplicateSection,
  isSectionLocked,
  moveBlock,
  moveSection,
  removeBlock,
  removeSection,
  removeSectionReference,
  replaceSection,
  resolveSectionInstance,
  sectionBlockEntries,
  sectionInstanceCount,
  setBlockEnabled,
  setSectionEnabled,
  updateBlockSettings,
  updateSectionSettings,
  type BlockDefinition,
  type SectionInstance,
  type SectionSchema,
  type StoreAppearanceImage,
  type TemplateDocument,
} from '@/shared/storefront-theme';
import { expectDefined } from './expectDefined';

const emptyDocument = (): TemplateDocument => ({
  schemaVersion: 1,
  page: 'home',
  order: [],
  sections: {},
});

const blankSection = (type: string): SectionInstance => ({
  type,
  enabled: true,
  settings: {},
  blocks: {},
  blockOrder: [],
});

const image = (patch: Partial<StoreAppearanceImage> = {}): StoreAppearanceImage => ({
  url: 'https://cdn.ejemplo.co/imagen.webp',
  alt: 'Imagen de prueba',
  width: 1200,
  height: 800,
  focalX: 0.5,
  focalY: 0.5,
  ...patch,
});

/** Registro temporal para probar límites por tipo y secciones de sistema que no existen en el catálogo real. */
const registeredTypes: string[] = [];
const registerSchema = (schema: SectionSchema): void => {
  Object.assign(SECTION_SCHEMAS, { [schema.type]: schema });
  registeredTypes.push(schema.type);
};

afterEach(() => {
  for (const type of registeredTypes.splice(0)) Reflect.deleteProperty(SECTION_SCHEMAS, type);
});

const blockLimitsSchema: SectionSchema = {
  type: 'test_block_limits',
  nameKey: 'theme.sections.faq.name',
  enabledOn: ['home'],
  maxBlocks: 2,
  settings: [],
  blocks: [
    {
      type: 'alpha',
      nameKey: 'theme.blocks.faqItem.name',
      limit: 1,
      settings: [{ type: 'text', id: 'title', labelKey: 'theme.sections.faq.question', default: '' }],
    },
    {
      type: 'beta',
      nameKey: 'theme.blocks.step.name',
      limit: 5,
      settings: [],
    },
  ],
};

const lockedSchema: SectionSchema = {
  type: 'test_locked',
  nameKey: 'theme.sections.policyHighlights.name',
  enabledOn: ['home'],
  locked: true,
  settings: [],
};

const alphaBlock = (): BlockDefinition => blockLimitsSchema.blocks?.[0] ?? { type: 'alpha', nameKey: 'theme.blocks.faqItem.name', settings: [] };
const betaBlock = (): BlockDefinition => blockLimitsSchema.blocks?.[1] ?? { type: 'beta', nameKey: 'theme.blocks.step.name', settings: [] };

describe('Modelo del editor OS 2.0: secciones', () => {
  it('agrega una sección con los valores por defecto del schema y respeta enabledOn, limit y el tope de veinte', () => {
    const document = emptyDocument();
    const hero = expectDefined(SECTION_SCHEMAS.hero);

    expect(canAddSection(hero, document)).toBe(true);
    const once = addSection(document, hero);
    const heroId = once.order[0] ?? '';

    expect(once.order).toEqual([heroId]);
    expect(once.sections[heroId]).toMatchObject({ type: 'hero', enabled: true, blockOrder: [] });
    expect(once.sections[heroId]?.settings).toMatchObject({
      title: '',
      subtitle: '',
      image: null,
      ctaLabel: '',
      ctaTarget: 'catalog',
      variant: 'template',
    });

    // El límite de la sección es 1: la segunda instancia no se agrega.
    expect(canAddSection(hero, once)).toBe(false);
    expect(addSection(once, hero)).toBe(once);

    // Una sección que no se permite en esta página no se ofrece.
    const productOnly: SectionSchema = { ...hero, type: 'test_product_only', enabledOn: ['product'] };
    registerSchema(productOnly);
    expect(canAddSection(productOnly, emptyDocument())).toBe(false);
    expect(availableSectionSchemas(emptyDocument()).some((schema) => schema.type === 'test_product_only')).toBe(false);

    // Con veinte secciones en el orden ya no cabe ninguna más.
    const full = emptyDocument();
    for (let index = 0; index < TEMPLATE_SECTION_LIMIT; index += 1) {
      const id = `section_${index}`;
      full.order.push(id);
      full.sections[id] = blankSection('contact');
    }
    expect(canAddSection(hero, full)).toBe(false);
    expect(addSection(full, hero)).toBe(full);
  });

  it('cuenta todas las instancias, también las que quedaron fuera del orden, para respetar limit', () => {
    const document = emptyDocument();
    document.sections.hero_orphan = blankSection('hero');
    expect(sectionInstanceCount(document, 'hero')).toBe(1);
    expect(canAddSection(expectDefined(SECTION_SCHEMAS.hero), document)).toBe(false);
  });

  it('duplica una sección justo después, con copia profunda y bloques con ids propios', () => {
    const document = addSection(emptyDocument(), expectDefined(SECTION_SCHEMAS.image_banner));
    const originalId = document.order[0] ?? '';
    const slide = expectDefined(SECTION_SCHEMAS.image_banner).blocks?.[0] ?? alphaBlock();
    const withBlocks = addBlock(addBlock(document, originalId, slide), originalId, slide);
    const [firstBlockId] = withBlocks.sections[originalId]?.blockOrder ?? [];
    const customized = updateBlockSettings(withBlocks, originalId, firstBlockId ?? '', { title: 'Banner original', futureFlag: true });

    const duplicated = duplicateSection(customized, originalId);
    expect(duplicated.order).toHaveLength(2);
    const copyId = duplicated.order[1] ?? '';
    const copy = duplicated.sections[copyId];

    expect(copyId).not.toBe(originalId);
    expect(copy).toBeDefined();
    expect(copy?.settings).toEqual(customized.sections[originalId]?.settings);
    expect(copy?.blockOrder).toHaveLength(2);
    expect(new Set(copy?.blockOrder ?? []).size).toBe(2);
    expect(copy?.blockOrder.every((id) => copy.blocks[id] !== undefined)).toBe(true);
    const copyBlockId = copy?.blockOrder[0] ?? '';
    expect(copyBlockId).toBeDefined();
    expect(copy?.blocks[copyBlockId]?.settings).toMatchObject({ title: 'Banner original', futureFlag: true });

    // La copia es independiente: cambiar sus ajustes no toca la original.
    const changedCopy = updateSectionSettings(duplicated, copyId, { heading: 'Solo la copia' });
    expect(changedCopy.sections[copyId]?.settings.heading).toBe('Solo la copia');
    expect(changedCopy.sections[originalId]?.settings.heading).toBe('');
  });

  it('no duplica si el tipo ya alcanzó su límite y cierra el tope de veinte', () => {
    const document = addSection(emptyDocument(), expectDefined(SECTION_SCHEMAS.hero));
    expect(duplicateSection(document, document.order[0] ?? '')).toBe(document);

    const full = emptyDocument();
    for (let index = 0; index < TEMPLATE_SECTION_LIMIT; index += 1) {
      const id = `image_banner_${index}`;
      full.order.push(id);
      full.sections[id] = blankSection('image_banner');
    }
    const firstId = full.order[0] ?? '';
    expect(duplicateSection(full, firstId)).toBe(full);
  });

  it('oculta, vuelve a mostrar, mueve y elimina secciones conservando el orden de las demás', () => {
    const document: TemplateDocument = {
      schemaVersion: 1,
      page: 'home',
      order: ['a', 'b', 'c'],
      sections: { a: blankSection('hero'), b: blankSection('faq'), c: blankSection('contact') },
    };

    const hidden = setSectionEnabled(document, 'b', false);
    expect(hidden.sections.b?.enabled).toBe(false);
    expect(hidden.order).toEqual(['a', 'b', 'c']);
    expect(setSectionEnabled(hidden, 'b', true).sections.b?.enabled).toBe(true);

    const moved = moveSection(document, 'c', 0);
    expect(moved.order).toEqual(['c', 'a', 'b']);
    expect(moveSection(moved, 'a', 99).order).toEqual(['c', 'b', 'a']);
    expect(moveSection(document, 'missing', 0)).toBe(document);

    const removed = removeSection(moved, 'a');
    expect(removed.order).toEqual(['c', 'b']);
    expect(removed.sections.a).toBeUndefined();
    expect(removed.sections.c?.type).toBe('contact');

    expect(removeSectionReference({ ...document, order: ['a', 'missing'] }, 'missing').order).toEqual(['a']);
  });

  it('una sección de sistema no se puede ocultar ni eliminar', () => {
    registerSchema(lockedSchema);
    const document: TemplateDocument = {
      schemaVersion: 1,
      page: 'home',
      order: ['system_1'],
      sections: { system_1: blankSection('test_locked') },
    };

    expect(isSectionLocked(lockedSchema)).toBe(true);
    expect(isSectionLocked(expectDefined(SECTION_SCHEMAS.hero))).toBe(false);
    expect(setSectionEnabled(document, 'system_1', false)).toBe(document);
    expect(removeSection(document, 'system_1')).toBe(document);
    expect(setSectionEnabled(document, 'system_1', true).sections.system_1?.enabled).toBe(true);
  });

  it('reemplaza una sección completa sin tocar el orden', () => {
    const document = addSection(emptyDocument(), expectDefined(SECTION_SCHEMAS.hero));
    const id = document.order[0] ?? '';
    const instance: SectionInstance = { ...blankSection('hero'), settings: { title: 'Nueva', future: ['dato'] } };
    const replaced = replaceSection(document, id, instance);

    expect(replaced.order).toEqual(document.order);
    expect(replaced.sections[id]).toEqual(instance);
    expect(replaceSection(document, 'missing', instance)).toEqual({ ...document, sections: { ...document.sections, missing: instance } });
  });
});

describe('Modelo del editor OS 2.0: bloques', () => {
  it('agrega, oculta, mueve y quita bloques respetando maxBlocks y limit por tipo', () => {
    registerSchema(blockLimitsSchema);
    const document = addSection(emptyDocument(), blockLimitsSchema);
    const sectionId = document.order[0] ?? '';
    const alpha = alphaBlock();
    const beta = betaBlock();

    expect(canAddBlock(blockLimitsSchema, document.sections[sectionId] ?? blankSection('test_block_limits'), alpha)).toBe(true);
    expect(availableBlockDefinitions(blockLimitsSchema, document.sections[sectionId] ?? blankSection('test_block_limits')).map((block) => block.type)).toEqual([
      'alpha',
      'beta',
    ]);

    const withAlpha = addBlock(document, sectionId, alpha);
    const alphaId = withAlpha.sections[sectionId]?.blockOrder[0] ?? '';
    expect(withAlpha.sections[sectionId]?.blocks[alphaId]).toMatchObject({ type: 'alpha', enabled: true, settings: { title: '' } });

    // El límite por tipo (1) ya se alcanzó, pero maxBlocks (2) todavía deja agregar el otro tipo.
    const sectionWithAlpha = withAlpha.sections[sectionId] ?? blankSection('test_block_limits');
    expect(canAddBlock(blockLimitsSchema, sectionWithAlpha, alpha)).toBe(false);
    expect(canAddBlock(blockLimitsSchema, sectionWithAlpha, beta)).toBe(true);
    expect(availableBlockDefinitions(blockLimitsSchema, sectionWithAlpha).map((block) => block.type)).toEqual(['beta']);
    expect(addBlock(withAlpha, sectionId, alpha)).toBe(withAlpha);

    const withBoth = addBlock(withAlpha, sectionId, beta);
    const betaId = withBoth.sections[sectionId]?.blockOrder[1] ?? '';
    expect(betaId).not.toBe(alphaId);

    // maxBlocks (2) ya se alcanzó: no cabe un tercero aunque su límite por tipo lo permita.
    const fullSection = withBoth.sections[sectionId] ?? blankSection('test_block_limits');
    expect(canAddBlock(blockLimitsSchema, fullSection, beta)).toBe(false);
    expect(availableBlockDefinitions(blockLimitsSchema, fullSection)).toEqual([]);
    expect(addBlock(withBoth, sectionId, beta)).toBe(withBoth);

    const hidden = setBlockEnabled(withBoth, sectionId, alphaId, false);
    expect(hidden.sections[sectionId]?.blocks[alphaId]?.enabled).toBe(false);

    const moved = moveBlock(hidden, sectionId, betaId, 0);
    expect(moved.sections[sectionId]?.blockOrder).toEqual([betaId, alphaId]);
    expect(moveBlock(moved, sectionId, 'missing', 0)).toBe(moved);

    const removed = removeBlock(moved, sectionId, betaId);
    expect(removed.sections[sectionId]?.blockOrder).toEqual([alphaId]);
    expect(removed.sections[sectionId]?.blocks[betaId]).toBeUndefined();
  });

  it('respeta maxBlocks y limit con el schema real de redes sociales', () => {
    const document = addSection(emptyDocument(), expectDefined(SECTION_SCHEMAS.social_media));
    const sectionId = document.order[0] ?? '';
    const section = document.sections[sectionId] ?? blankSection('social_media');

    // El preset crea un bloque inicial.
    expect(section.blockOrder).toHaveLength(1);
    const definition = expectDefined(SECTION_SCHEMAS.social_media).blocks?.[0];
    expect(definition).toBeDefined();

    let next = document;
    for (let index = 1; index < 8; index += 1) {
      next = addBlock(next, sectionId, definition ?? alphaBlock());
    }
    const full = next.sections[sectionId] ?? blankSection('social_media');
    expect(full.blockOrder).toHaveLength(8);
    expect(canAddBlock(expectDefined(SECTION_SCHEMAS.social_media), full, definition ?? alphaBlock())).toBe(false);
    expect(addBlock(next, sectionId, definition ?? alphaBlock())).toBe(next);
  });

  it('conserva ajustes y bloques desconocidos al editar, mover y ocultar', () => {
    const document: TemplateDocument = {
      schemaVersion: 1,
      page: 'home',
      order: ['social_1'],
      sections: {
        social_1: {
          type: 'social_media',
          enabled: true,
          settings: { heading: 'Síguenos', futureOption: true, futureList: ['a', 'b'] },
          blocks: {
            social_1: {
              type: 'social_link',
              enabled: true,
              settings: { network: 'instagram', url: 'https://instagram.com/tienda', label: '', futureLabel: 'futuro' },
            },
            future_1: {
              type: 'future_block',
              enabled: true,
              settings: { custom: 'se conserva' },
            },
          },
          blockOrder: ['social_1', 'future_1'],
        },
      },
    };

    const settingsUpdated = updateSectionSettings(document, 'social_1', { heading: 'Nuevo título' });
    expect(settingsUpdated.sections.social_1?.settings).toMatchObject({
      heading: 'Nuevo título',
      futureOption: true,
      futureList: ['a', 'b'],
    });

    const blockUpdated = updateBlockSettings(document, 'social_1', 'social_1', { label: 'Instagram' });
    expect(blockUpdated.sections.social_1?.blocks.social_1?.settings).toMatchObject({
      network: 'instagram',
      url: 'https://instagram.com/tienda',
      label: 'Instagram',
      futureLabel: 'futuro',
    });
    expect(blockUpdated.sections.social_1?.blocks.future_1?.settings.custom).toBe('se conserva');

    const hidden = setBlockEnabled(document, 'social_1', 'future_1', false);
    expect(hidden.sections.social_1?.blocks.future_1).toMatchObject({ enabled: false, settings: { custom: 'se conserva' } });

    const moved = moveBlock(document, 'social_1', 'future_1', 0);
    expect(moved.sections.social_1?.blockOrder).toEqual(['future_1', 'social_1']);
    expect(moved.sections.social_1?.blocks.future_1?.settings.custom).toBe('se conserva');

    expect(sectionBlockEntries(document.sections.social_1 ?? blankSection('social_media'), expectDefined(SECTION_SCHEMAS.social_media))).toEqual([
      {
        id: 'social_1',
        block: expect.objectContaining({ type: 'social_link' }),
        definition: expect.objectContaining({ type: 'social_link' }),
      },
      {
        id: 'future_1',
        block: expect.objectContaining({ type: 'future_block' }),
        definition: undefined,
      },
    ]);
  });
});

describe('Modelo del editor OS 2.0: instancia desde JSON', () => {
  it('acepta una instancia válida y conserva los datos conocidos y desconocidos', () => {
    const raw = {
      type: 'future_section',
      enabled: false,
      settings: { title: 'Hola', future: true, image: image(), list: ['uno'] },
      blocks: {
        future_1: { type: 'future_block', enabled: true, settings: { custom: 'valor', futureNumber: 3 } },
      },
      blockOrder: ['future_1'],
      futureSectionField: { keep: true },
    };

    const parsed = resolveSectionInstance(raw);
    expect(parsed).toMatchObject({
      type: 'future_section',
      enabled: false,
      blockOrder: ['future_1'],
      settings: { title: 'Hola', future: true },
      futureSectionField: { keep: true },
    });
    expect(parsed?.blocks.future_1?.settings).toMatchObject({ custom: 'valor', futureNumber: 3 });
    expect(parsed?.settings.image).toEqual(image());
  });

  it('rechaza una forma inválida sin tocar el documento', () => {
    expect(resolveSectionInstance(null)).toBeNull();
    expect(resolveSectionInstance({})).toBeNull();
    expect(resolveSectionInstance({ type: '', enabled: true, settings: {}, blocks: {}, blockOrder: [] })).toBeNull();
    expect(resolveSectionInstance({ type: 'hero', enabled: 'sí', settings: {}, blocks: {}, blockOrder: [] })).toBeNull();
    expect(resolveSectionInstance({ type: 'hero', enabled: true, settings: { title: { nested: true } }, blocks: {}, blockOrder: [] })).toBeNull();
    expect(resolveSectionInstance({ type: 'hero', enabled: true, settings: {}, blocks: {}, blockOrder: [1] })).toBeNull();
  });

  it('crea la instancia del preset del tema sin perder los valores por defecto', () => {
    const instance = createSectionInstance(expectDefined(SECTION_SCHEMAS.social_media));
    expect(instance.settings).toMatchObject({ heading: '', layout: 'row', alignment: 'center', size: 'medium', showLabels: false });
    expect(instance.blockOrder).toHaveLength(1);
    const blockId = instance.blockOrder[0] ?? '';
    expect(instance.blocks[blockId]?.settings).toMatchObject({ network: 'instagram', url: '', label: '' });
  });
});
