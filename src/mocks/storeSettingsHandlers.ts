import { http, HttpResponse } from 'msw';
import type { components } from '@/shared/api';
import { env } from '@/shared/config/env';
import { db } from './db';

type Schemas = components['schemas'];
type StoreSettings = Schemas['StoreSettings'];
type StoreSettingsUpdate = Schemas['StoreSettingsUpdate'];
type ReadinessKey = Schemas['StoreReadiness']['items'][number]['key'];

const isFilled = (value: string): boolean => value.trim() !== '';
const isHttpUrl = (value: string): boolean => value === '' || /^https?:\/\//i.test(value);
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export const computeReadiness = (): StoreSettings['readiness'] => {
  const { legalData, policies, legalReviewedDate } = db.storeSettings;
  const checks: Record<ReadinessKey, boolean> = {
    legal_data: Object.values(legalData).every(isFilled),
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

/** Simula la dirección que en producción entrega el servidor: <slug> + el host actual sin el subdominio del panel. */
const mockPublicUrl = (slug: string): string => {
  const { hostname, port, protocol } = window.location;
  const panelPrefix = `${env.VITE_PANEL_SUBDOMAIN}.`;
  const baseHost = hostname.startsWith(panelPrefix) ? hostname.slice(panelPrefix.length) : hostname;
  return `${protocol}//${slug}.${baseHost}${port ? `:${port}` : ''}`;
};

export const toStoreSettings = (): StoreSettings => ({
  ...db.storeSettings,
  publicUrl: mockPublicUrl(db.storeSettings.slug),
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
    if (!EMAIL.test(body.legalData.supportEmail)) invalid.push('legalData.supportEmail');
    for (const key of ['pqrChannelUrl', 'termsUrl', 'privacyUrl'] as const) {
      if (!isHttpUrl(body[key])) invalid.push(key);
    }
    if (body.legalReviewedDate !== null && !ISO_DATE.test(body.legalReviewedDate)) invalid.push('legalReviewedDate');
    if (Object.values(body.policies).some((text) => text.length > 8000)) invalid.push('policies');
    if (invalid.length > 0) return validationError(invalid);

    db.storeSettings = {
      ...db.storeSettings,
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
