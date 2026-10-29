import { http, HttpResponse } from 'msw';
import type { components } from '@/shared/api';
import { db } from './db';

type StoreBranding = components['schemas']['StoreBranding'];
type StoreBrandingUpdate = components['schemas']['StoreBrandingUpdate'];

const HEX_COLOR = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const HTTPS_URL = /^https:\/\/\S+$/i;
const TYPOGRAPHIES: readonly string[] = ['system', 'inter', 'roboto', 'poppins'];

const validationError = (fields: string[]) =>
  HttpResponse.json(
    { code: 'validation_error', message: 'Revisa los tokens de diseño', requestId: 'req_422', details: { fields } },
    { status: 422 },
  );

const toStoreBranding = (storeId: string): StoreBranding => ({
  storeId,
  version: db.storeBranding.version,
  tokens: {
    primaryColor: db.storeBranding.primaryColor,
    accentColor: db.storeBranding.accentColor,
    typography: db.storeBranding.typography,
    logoUrl: db.storeBranding.logoUrl,
  },
  updatedAt: db.storeBranding.updatedAt,
});

export const storeBrandingHandlers = [
  http.get('/api/v1/stores/:storeId/branding', ({ params }) => HttpResponse.json(toStoreBranding(String(params.storeId)))),

  http.put('/api/v1/stores/:storeId/branding', async ({ params, request }) => {
    const body = (await request.json().catch(() => null)) as StoreBrandingUpdate | null;
    if (!body) return validationError(['body']);

    if (body.version !== db.storeBranding.version) {
      return HttpResponse.json(
        { code: 'version_conflict', message: 'Otra persona modificó la apariencia. Recarga para ver los cambios.', requestId: 'req_409' },
        { status: 409 },
      );
    }

    const invalid: string[] = [];
    if (!HEX_COLOR.test(body.tokens.primaryColor)) invalid.push('tokens.primaryColor');
    if (!HEX_COLOR.test(body.tokens.accentColor)) invalid.push('tokens.accentColor');
    if (!TYPOGRAPHIES.includes(body.tokens.typography)) invalid.push('tokens.typography');
    if (body.tokens.logoUrl !== null && !HTTPS_URL.test(body.tokens.logoUrl)) invalid.push('tokens.logoUrl');
    if (invalid.length > 0) return validationError(invalid);

    db.storeBranding = {
      ...body.tokens,
      version: db.storeBranding.version + 1,
      updatedAt: new Date().toISOString(),
    };
    return HttpResponse.json(toStoreBranding(String(params.storeId)));
  }),
];
