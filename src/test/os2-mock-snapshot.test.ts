import { z } from 'zod';
import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '@/mocks/db';
import {
  STORE_SNAPSHOT_PARAM,
  applyStoreSnapshot,
  buildStoreSnapshot,
  readStoreSnapshot,
} from '@/mocks/panel/storeSnapshot';
import { toStoreSettings } from '@/mocks/storeSettingsHandlers';
import {
  createAppearanceForLayout,
  createAppearanceForTemplate,
  fromLegacyAppearance,
  type StoreAppearance,
  type StoreAppearanceImage,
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

const image = (patch: Partial<StoreAppearanceImage> = {}): StoreAppearanceImage => ({
  url: 'https://cdn.ejemplo.co/imagen.webp',
  alt: 'Imagen de prueba',
  width: 1200,
  height: 800,
  focalX: 0.5,
  focalY: 0.5,
  ...patch,
});

const appearanceWithDocument = (): StoreAppearance => {
  const appearance = createAppearanceForLayout('editorial_magazine');
  const document = fromLegacyAppearance(appearance, {
    socialLinks: [{ network: 'instagram', url: 'https://instagram.com/tienda' }],
  });
  const home = document.templates.home;
  if (!home) throw new Error('La migración no creó la plantilla home');
  home.sections.hero_1 = {
    ...expectDefined(home.sections.hero_1),
    settings: { ...home.sections.hero_1?.settings, title: 'Portada publicada', image: image() },
  };
  return { ...appearance, document };
};

const homeTemplate = (appearance: { document?: StoreAppearance['document'] | undefined }) => {
  const template = appearance.document?.templates.home;
  if (!template) throw new Error('La apariencia de prueba no tiene plantilla home');
  return template;
};

const editTitle = (appearance: StoreAppearance, title: string): void => {
  const template = homeTemplate(appearance);
  template.sections.hero_1 = {
    ...expectDefined(template.sections.hero_1),
    settings: { ...template.sections.hero_1?.settings, title },
  };
};

describe('Mock OS 2.0: captura para la tienda de otro host', () => {
  beforeEach(() => {
    db.reset();
  });

  it('conserva el documento publicado al viajar a la tienda de otro host', () => {
    const appearance = appearanceWithDocument();
    const snapshot = buildStoreSnapshot({ ...db.storeSettings, publishedAppearance: appearance });
    const read = readStoreSnapshot(hashFor(snapshot));

    expect(read).not.toBeNull();
    expect(homeTemplate(read?.publishedAppearance ?? appearance).sections.hero_1?.settings.title).toBe('Portada publicada');
    expect(homeTemplate(read?.publishedAppearance ?? appearance).sections.social_1?.blocks.social_1?.settings.url).toBe(
      'https://instagram.com/tienda',
    );

    // La otra pestaña arranca con su propia base; la captura le trae el documento publicado.
    db.storeSettings = { ...db.storeSettings, publishedAppearance: createAppearanceForTemplate('essential') };
    applyStoreSnapshot(hashFor(snapshot));
    expect(db.storeSettings.publishedAppearance.document).toBeDefined();
    expect(homeTemplate(db.storeSettings.publishedAppearance).sections.hero_1?.settings.title).toBe('Portada publicada');
  });

  it('un documento inválido se omite sin tirar la captura completa', () => {
    const appearance = appearanceWithDocument();
    // Forma inválida pero tipos válidos: el orden menciona una sección que no existe.
    homeTemplate(appearance).order = ['missing_section'];

    const snapshot = buildStoreSnapshot({ ...db.storeSettings, publishedAppearance: appearance });
    const read = readStoreSnapshot(hashFor(snapshot));

    expect(read).not.toBeNull();
    expect(read?.publishedAppearance.document).toBeUndefined();
    expect(read?.publishedAppearance.templateId).toBe(appearance.templateId);
    expect(read?.legalData.companyName).toBe(db.storeSettings.legalData.companyName);

    const before = db.storeSettings.publishedAppearance.templateId;
    applyStoreSnapshot(hashFor(snapshot));
    expect(db.storeSettings.publishedAppearance.document).toBeUndefined();
    expect(db.storeSettings.publishedAppearance.templateId).toBe(before);
  });
});

describe('Mock OS 2.0: 422 con rutas profundas', () => {
  beforeEach(() => {
    db.reset();
  });

  it('guardar el borrador rechaza un blob: en una imagen con la ruta completa de la sección', async () => {
    const appearance = appearanceWithDocument();
    editTitle(appearance, 'Con imagen local');
    const template = homeTemplate(appearance);
    template.sections.hero_1 = {
      ...expectDefined(template.sections.hero_1),
      settings: {
        ...template.sections.hero_1?.settings,
        image: image({ url: 'blob:http://localhost/portada.webp', alt: 'Portada' }),
      },
    };

    await call('GET', '/store-settings');
    const response = await call('PATCH', '/store-settings/appearance', {
      version: db.storeSettings.version,
      appearance,
    });

    expect(response.status).toBe(422);
    expect(validationFields(response.body)).toContain(
      'appearance.document.templates.home.sections.hero_1.settings.image.url',
    );
    expect(db.storeSettings.appearance.document?.templates.home?.sections.hero_1?.settings.title).not.toBe('Con imagen local');
  });

  it('guardar el borrador rechaza un enlace javascript: dentro de un bloque', async () => {
    const appearance = appearanceWithDocument();
    const template = homeTemplate(appearance);
    template.sections.social_1 = {
      ...expectDefined(template.sections.social_1),
      blocks: {
        social_1: {
          type: 'social_link',
          enabled: true,
          settings: { network: 'instagram', url: 'javascript:alert(1)', label: '' },
        },
      },
      blockOrder: ['social_1'],
    };

    await call('GET', '/store-settings');
    const response = await call('PATCH', '/store-settings/appearance', {
      version: db.storeSettings.version,
      appearance,
    });

    expect(response.status).toBe(422);
    expect(validationFields(response.body)).toContain(
      'appearance.document.templates.home.sections.social_1.blocks.social_1.settings.url',
    );
  });

  it('publicar rechaza un documento inválido con la ruta profunda', async () => {
    const appearance = appearanceWithDocument();
    homeTemplate(appearance).order = ['missing_section'];
    db.storeSettings = { ...db.storeSettings, appearance, publishedAppearance: appearance };

    const response = await call('POST', '/store-settings/appearance/publish');

    expect(response.status).toBe(422);
    expect(response.body).toMatchObject({ code: 'appearance_contrast' });
    expect(validationFields(response.body)).toContain('appearance.document.templates.home.order');
    expect(db.storeSettings.publishedAppearance.document).toEqual(appearance.document);
  });
});

describe('Mock OS 2.0: versiones y restauración conservan el documento', () => {
  beforeEach(() => {
    db.reset();
  });

  it('publicar crea la versión con el documento y restaurarla lo devuelve al borrador sin tocar la tienda', async () => {
    const appearance = appearanceWithDocument();
    editTitle(appearance, 'Título publicado');
    db.storeSettings = { ...db.storeSettings, appearance, publishedAppearance: appearance };

    const published = await call('POST', '/store-settings/appearance/publish');
    expect(published.status).toBe(200);
    const version = db.storeAppearanceVersions[0];
    expect(version?.appearance.document).toBeDefined();
    expect(version?.appearance.document?.templates.home?.sections.hero_1?.settings.title).toBe('Título publicado');

    const draft = structuredClone(appearance);
    editTitle(draft, 'Cambio posterior sin publicar');
    const patched = await call('PATCH', '/store-settings/appearance', {
      version: db.storeSettings.version,
      appearance: draft,
    });
    expect(patched.status).toBe(200);
    expect(db.storeSettings.appearance.document?.templates.home?.sections.hero_1?.settings.title).toBe(
      'Cambio posterior sin publicar',
    );

    const versionId = version?.id ?? '';
    const restored = await call('POST', `/store-settings/appearance/versions/${versionId}/restore`, {
      version: db.storeSettings.version,
    });
    expect(restored.status).toBe(200);
    expect(db.storeSettings.appearance.document?.templates.home?.sections.hero_1?.settings.title).toBe('Título publicado');
    expect(db.storeSettings.publishedAppearance.document?.templates.home?.sections.hero_1?.settings.title).toBe(
      'Título publicado',
    );
    expect(toStoreSettings().appearance.document).toBeDefined();
  });
});
