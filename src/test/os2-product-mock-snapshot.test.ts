import { z } from 'zod';
import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '@/mocks/db';
import { STORE_SNAPSHOT_PARAM, applyStoreSnapshot, buildStoreSnapshot, readStoreSnapshot } from '@/mocks/panel/storeSnapshot';
import { toStoreSettings } from '@/mocks/storeSettingsHandlers';
import {
  createAppearanceForTemplate,
  createProductTemplate,
  fromLegacyAppearance,
  resolveTemplateDocument,
  type AppearanceDocument,
  type StoreAppearance,
  type TemplateDocument,
} from '@/shared/storefront-theme';
import { expectDefined } from './expectDefined';

const JSON_HEADERS = { 'content-type': 'application/json' };
const RESPONSE_BODY_SCHEMA = z.record(z.string(), z.unknown());
const VALIDATION_FIELDS_SCHEMA = z.object({ fields: z.array(z.string()) });

const call = async (method: string, path: string, body?: unknown) => {
  const response = await fetch(`/api/v1${path}`, {
    method,
    headers: JSON_HEADERS,
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const raw: unknown = await response.json().catch(() => ({}));
  const parsed = RESPONSE_BODY_SCHEMA.safeParse(raw);
  return { status: response.status, body: parsed.success ? parsed.data : {} };
};

const validationFields = (body: Record<string, unknown>): string[] => {
  const parsed = VALIDATION_FIELDS_SCHEMA.safeParse(body.details);
  return parsed.success ? parsed.data.fields : [];
};

const hashFor = (snapshot: string) => `#${STORE_SNAPSHOT_PARAM}=${snapshot}`;

const appearanceWithProduct = (): { appearance: StoreAppearance; product: TemplateDocument } => {
  const base = createAppearanceForTemplate('essential');
  const product = createProductTemplate();
  const document: AppearanceDocument = {
    ...fromLegacyAppearance(base),
    templates: { ...fromLegacyAppearance(base).templates, product },
  };
  return { appearance: { ...base, document }, product };
};

const resolveProduct = (appearance: { document?: StoreAppearance['document'] | undefined }): TemplateDocument => {
  const template = resolveTemplateDocument(appearance.document, 'product', { allowLocalImages: true });
  if (!template) throw new Error('La apariencia de prueba no tiene una plantilla de producto válida');
  return template;
};

const sectionId = (template: TemplateDocument, type: string): string => {
  const id = template.order.find((candidate) => template.sections[candidate]?.type === type);
  if (!id) throw new Error(`La plantilla de producto no tiene ${type}`);
  return id;
};

const editDescription = (template: TemplateDocument, heading: string): void => {
  const id = sectionId(template, 'product_description');
  template.sections[id] = {
    ...expectDefined(template.sections[id]),
    settings: { ...template.sections[id]?.settings, heading },
  };
};

describe('Mock OS 2.0: ficha de producto en la captura de otro host', () => {
  beforeEach(() => db.reset());

  it('conserva templates.product al viajar a la tienda de otro host', () => {
    const { appearance, product } = appearanceWithProduct();
    editDescription(product, 'Descripción publicada de la ficha');
    const snapshot = buildStoreSnapshot({ ...db.storeSettings, publishedAppearance: appearance });
    const read = readStoreSnapshot(hashFor(snapshot));

    expect(read).not.toBeNull();
    const published = read ? resolveProduct(read.publishedAppearance) : null;
    expect(published ? published.sections[sectionId(published, 'product_description')]?.settings.heading : null).toBe(
      'Descripción publicada de la ficha',
    );

    db.storeSettings = { ...db.storeSettings, publishedAppearance: createAppearanceForTemplate('essential') };
    applyStoreSnapshot(hashFor(snapshot));
    expect(resolveProduct(db.storeSettings.publishedAppearance).order).toHaveLength(3);
  });

  it('un documento inválido en la ficha se omite sin tirar la captura completa', () => {
    const { appearance, product } = appearanceWithProduct();
    product.order = ['missing_section'];

    const snapshot = buildStoreSnapshot({ ...db.storeSettings, publishedAppearance: appearance });
    const read = readStoreSnapshot(hashFor(snapshot));

    expect(read).not.toBeNull();
    expect(read?.publishedAppearance.document).toBeUndefined();
    expect(read?.publishedAppearance.templateId).toBe(appearance.templateId);
  });
});

describe('Mock OS 2.0: validación de la ficha con rutas profundas', () => {
  beforeEach(() => db.reset());

  it('guardar el borrador rechaza un rango fuera de límites con la ruta de la ficha', async () => {
    const { appearance, product } = appearanceWithProduct();
    const relatedId = sectionId(product, 'product_related');
    product.sections[relatedId] = {
      ...expectDefined(product.sections[relatedId]),
      settings: { ...product.sections[relatedId]?.settings, limit: 99 },
    };

    await call('GET', '/store-settings');
    const response = await call('PATCH', '/store-settings/appearance', {
      version: db.storeSettings.version,
      appearance,
    });

    expect(response.status).toBe(422);
    expect(validationFields(response.body)).toContain(
      `appearance.document.templates.product.sections.${relatedId}.settings.limit`,
    );
  });

  it('publicar rechaza una ficha inválida sin promover el documento', async () => {
    const { appearance, product } = appearanceWithProduct();
    product.order = ['missing_section'];
    db.storeSettings = { ...db.storeSettings, appearance, publishedAppearance: appearance };

    const response = await call('POST', '/store-settings/appearance/publish');

    expect(response.status).toBe(422);
    expect(validationFields(response.body)).toContain('appearance.document.templates.product.order');
  });
});

describe('Mock OS 2.0: versiones y restauración de la ficha', () => {
  beforeEach(() => db.reset());

  it('publicar crea la versión con templates.product y restaurarla lo devuelve al borrador', async () => {
    const { appearance, product } = appearanceWithProduct();
    editDescription(product, 'Descripción publicada');
    db.storeSettings = { ...db.storeSettings, appearance, publishedAppearance: appearance };

    const published = await call('POST', '/store-settings/appearance/publish');
    expect(published.status).toBe(200);
    const version = db.storeAppearanceVersions[0];
    if (!version) throw new Error('La publicación no creó una versión');
    const versioned = resolveProduct(version.appearance);
    expect(versioned.sections[sectionId(versioned, 'product_description')]?.settings.heading).toBe('Descripción publicada');

    if (!appearance.document) throw new Error('La apariencia de prueba no tiene documento');
    const draftProduct = createProductTemplate();
    editDescription(draftProduct, 'Cambio de la ficha sin publicar');
    const draft: StoreAppearance = {
      ...appearance,
      document: {
        ...appearance.document,
        templates: { ...appearance.document.templates, product: draftProduct },
      },
    };
    const patched = await call('PATCH', '/store-settings/appearance', {
      version: db.storeSettings.version,
      appearance: draft,
    });
    expect(patched.status).toBe(200);
    const saved = resolveProduct(db.storeSettings.appearance);
    expect(saved.sections[sectionId(saved, 'product_description')]?.settings.heading).toBe('Cambio de la ficha sin publicar');

    const restored = await call('POST', `/store-settings/appearance/versions/${version.id}/restore`, {
      version: db.storeSettings.version,
    });
    expect(restored.status).toBe(200);
    const restoredProduct = resolveProduct(db.storeSettings.appearance);
    expect(restoredProduct.sections[sectionId(restoredProduct, 'product_description')]?.settings.heading).toBe(
      'Descripción publicada',
    );
    expect(toStoreSettings().appearance.document?.templates.product).toBeDefined();
  });
});
