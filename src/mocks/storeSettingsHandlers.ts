import { http, HttpResponse } from 'msw';
import type { components } from '@/shared/api';
import { env } from '@/shared/config/env';
import { storeAppearanceSchema, validateAppearance } from '@/shared/storefront-theme';
import { db } from './db';
import { MOCK_QUERY_PARAM } from './panel/queryFlags';

type Schemas = components['schemas'];
type StoreSettings = Schemas['StoreSettings'];
type StoreSettingsUpdate = Schemas['StoreSettingsUpdate'];
type ReadinessKey = Schemas['StoreReadiness']['items'][number]['key'];

const isFilled = (value: string): boolean => value.trim() !== '';
const isHttpUrl = (value: string): boolean => value === '' || /^https?:\/\//i.test(value);
const RUT_TYPES: readonly string[] = ['application/pdf', 'image/jpeg', 'image/png'];
const RUT_MAX_BYTES = 512 * 1024;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const IMAGE_TYPES: readonly string[] = ['image/jpeg', 'image/png', 'image/webp'];
const IMAGE_MAX_BYTES = 2 * 1024 * 1024;
const IMAGE_KINDS: readonly string[] = ['logo', 'hero', 'story'];
/** Dimensiones simuladas: el servidor real las lee del archivo. */
const MOCK_IMAGE_SIZE = { width: 1600, height: 900 } as const;

export const computeReadiness = (): StoreSettings['readiness'] => {
  const { legalData, policies, legalReviewedDate } = db.storeSettings;
  const checks: Record<ReadinessKey, boolean> = {
    // El RUT es obligatorio en todas las tiendas.
    legal_data: [legalData.companyName, legalData.nit, legalData.address, legalData.phone, legalData.supportEmail, legalData.rutFileName ?? ''].every(isFilled),
    legal_review: legalReviewedDate !== null,
    policies: Object.values(policies).every(isFilled),
    // El mock siempre ofrece envío nacional y pago contra entrega (ver storeHandlers.ts).
    delivery_method: true,
    payment_method: true,
    visible_product: db.products.some((product) => product.status === 'active' && product.inStock),
  };
  const items = (Object.keys(checks) as ReadinessKey[]).map((key) => ({ key, isMet: checks[key] }));
  return { isReady: items.every((item) => item.isMet), items };
};

/**
 * Simula la dirección que en producción entrega el servidor: <slug> + el host actual sin el subdominio del panel.
 * La tienda se abre en otra pestaña (otro host) y esa pestaña tiene su propia base simulada: no se entera de que el
 * panel publicó. Por eso, con la tienda publicada, la dirección lleva `?mock=storevisible` y la tienda se ve.
 */
const mockPublicUrl = (slug: string, isPublished: boolean): string => {
  const { hostname, port, protocol } = window.location;
  const panelPrefix = `${env.VITE_PANEL_SUBDOMAIN}.`;
  const baseHost = hostname.startsWith(panelPrefix) ? hostname.slice(panelPrefix.length) : hostname;
  const base = `${protocol}//${slug}.${baseHost}${port ? `:${port}` : ''}`;
  return isPublished ? `${base}/?${MOCK_QUERY_PARAM}=storevisible` : base;
};

export const toStoreSettings = (): StoreSettings => ({
  ...db.storeSettings,
  publicUrl: mockPublicUrl(db.storeSettings.slug, db.storeSettings.status === 'published'),
  readiness: computeReadiness(),
});

const validationError = (fields: string[]) =>
  HttpResponse.json(
    { code: 'validation_error', message: 'Revisa los campos del formulario', requestId: 'req_422', details: { fields } },
    { status: 422 },
  );

export const storeSettingsHandlers = [
  http.get('/api/v1/store-settings', () => HttpResponse.json(toStoreSettings())),

  http.put('/api/v1/store-settings', async ({ request }) => {
    const body = (await request.json().catch(() => null)) as StoreSettingsUpdate | null;
    if (!body) return validationError(['body']);

    if (body.version !== db.storeSettings.version) {
      return HttpResponse.json(
        { code: 'version_conflict', message: 'Otra persona modificó la tienda. Recarga para ver los cambios.', requestId: 'req_409' },
        { status: 409 },
      );
    }

    const invalid: string[] = [];
    if (!isFilled(body.legalData.rutFileName ?? '') || !isFilled(body.legalData.rutFileUrl ?? '')) invalid.push('legalData.rutFileName');
    if (!EMAIL.test(body.legalData.supportEmail)) invalid.push('legalData.supportEmail');
    for (const key of ['pqrChannelUrl', 'termsUrl', 'privacyUrl'] as const) {
      if (!isHttpUrl(body[key])) invalid.push(key);
    }
    if (body.legalReviewedDate !== null && !ISO_DATE.test(body.legalReviewedDate)) invalid.push('legalReviewedDate');
    if (Object.values(body.policies).some((text) => text.length > 8000)) invalid.push('policies');
    if (body.appearance) {
      const parsed = storeAppearanceSchema.safeParse(body.appearance);
      if (!parsed.success) invalid.push('appearance');
      else invalid.push(...validateAppearance(parsed.data).map((issue) => issue.field));
    }
    if (invalid.length > 0) return validationError(invalid);

    db.storeSettings = {
      ...db.storeSettings,
      ...(body.appearance ? { appearance: body.appearance } : {}),
      legalData: body.legalData,
      policies: body.policies,
      pqrChannelUrl: body.pqrChannelUrl,
      termsUrl: body.termsUrl,
      privacyUrl: body.privacyUrl,
      assistantEnabled: body.assistantEnabled,
      legalReviewedDate: body.legalReviewedDate,
      version: db.storeSettings.version + 1,
    };
    // Una tienda publicada que deja de cumplir los requisitos vuelve a borrador y deja de ser visitable.
    if (db.storeSettings.status === 'published' && !computeReadiness().isReady) {
      db.storeSettings = { ...db.storeSettings, status: 'draft' };
    }
    return HttpResponse.json(toStoreSettings());
  }),

  http.post('/api/v1/store-settings/rut', async ({ request }) => {
    const form = await request.formData().catch(() => null);
    const file = form?.get('file');
    if (!file || typeof file === 'string') return validationError(['file']);
    if (!RUT_TYPES.includes(file.type) || file.size === 0 || file.size > RUT_MAX_BYTES) {
      return HttpResponse.json(
        { code: 'invalid_file', message: 'El archivo debe ser PDF, JPG o PNG de hasta 512 KB', requestId: 'req_422' },
        { status: 422 },
      );
    }
    return HttpResponse.json({
      rutFileName: file.name,
      rutFileUrl: `https://cdn.ejemplo.co/rut/${encodeURIComponent(file.name)}`,
    });
  }),

  http.post('/api/v1/store-settings/appearance/images', async ({ request }) => {
    const form = await request.formData().catch(() => null);
    const file = form?.get('file');
    const kind = form?.get('kind');
    if (!file || typeof file === 'string' || typeof kind !== 'string' || !IMAGE_KINDS.includes(kind)) {
      return validationError(['file']);
    }
    if (!IMAGE_TYPES.includes(file.type) || file.size === 0 || file.size > IMAGE_MAX_BYTES) {
      return HttpResponse.json(
        { code: 'invalid_file', message: 'La imagen debe ser JPG, PNG o WebP de hasta 2 MB', requestId: 'req_422' },
        { status: 422 },
      );
    }
    return HttpResponse.json({
      url: `https://cdn.ejemplo.co/tienda/${kind}/${encodeURIComponent(file.name)}`,
      ...MOCK_IMAGE_SIZE,
    });
  }),

  http.post('/api/v1/store-settings/appearance/publish', () => {
    const issues = validateAppearance(db.storeSettings.appearance);
    if (issues.length > 0) {
      return HttpResponse.json(
        {
          code: 'appearance_contrast',
          message: 'La apariencia no cumple los requisitos de contraste o de secciones',
          requestId: 'req_422',
          details: { fields: issues.map((issue) => issue.field) },
        },
        { status: 422 },
      );
    }
    db.storeSettings = {
      ...db.storeSettings,
      publishedAppearance: db.storeSettings.appearance,
      version: db.storeSettings.version + 1,
    };
    return HttpResponse.json(toStoreSettings());
  }),

  http.post('/api/v1/store-settings/publish', () => {
    const readiness = computeReadiness();
    if (!readiness.isReady) {
      return HttpResponse.json(
        {
          code: 'store_not_ready',
          message: 'La tienda aún no cumple los requisitos para publicarse',
          requestId: 'req_422',
          details: { missing: readiness.items.filter((item) => !item.isMet).map((item) => item.key) },
        },
        { status: 422 },
      );
    }
    db.storeSettings = { ...db.storeSettings, status: 'published', version: db.storeSettings.version + 1 };
    return HttpResponse.json(toStoreSettings());
  }),

  http.post('/api/v1/store-settings/unpublish', () => {
    db.storeSettings = { ...db.storeSettings, status: 'draft', version: db.storeSettings.version + 1 };
    return HttpResponse.json(toStoreSettings());
  }),
];
