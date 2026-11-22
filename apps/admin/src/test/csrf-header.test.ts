import { describe, expect, it } from 'vitest';
import { http, HttpResponse } from 'msw';
import { server } from '@/mocks/server';
import { CLIENT_HEADERS, cpClient, getApiBaseUrl, refreshSession } from '@/shared/api';

/** R10-CP-05: toda petición del cliente del Control Plane lleva la cabecera anti-CSRF que exige el servidor. */
describe('cabecera anti-CSRF del cliente', () => {
  it('el cliente y el refresh envían X-Requested-With: SalePilot-Client', async () => {
    const seen: Array<string | null> = [];
    server.use(
      http.post(`${getApiBaseUrl()}/cp/auth/login`, ({ request }) => {
        seen.push(request.headers.get('x-requested-with'));
        return HttpResponse.json({ code: 'unauthenticated', message: 'x', requestId: 'r' }, { status: 401 });
      }),
      http.post(`${getApiBaseUrl()}/cp/auth/refresh`, ({ request }) => {
        seen.push(request.headers.get('x-requested-with'));
        return HttpResponse.json({ code: 'unauthenticated', message: 'x', requestId: 'r' }, { status: 401 });
      }),
    );
    await cpClient.POST('/cp/auth/login', { params: { header: CLIENT_HEADERS }, body: { email: 'a@cp.test', password: 'ClaveDelControl2026' } }).catch(() => undefined);
    await refreshSession();
    expect(seen).toEqual(['SalePilot-Client', 'SalePilot-Client']);
  });
});
