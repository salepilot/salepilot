import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { TEST_PASSWORD, startHarness, type ApiResult, type Harness } from '../../../testing/harness.js';
import { loadConfig } from '../../../config/env.js';

describe('endurecimiento del acceso', { timeout: 240_000 }, () => {
  let h: Harness;
  beforeAll(async () => {
    h = await startHarness();
  });
  afterAll(async () => {
    await h.stop();
  });

  const login = (email: string, password = TEST_PASSWORD) => h.call('POST', '/auth/login', { email, password });
  const refreshCookie = (session: ApiResult) => ({ cookie: String(session.headers['set-cookie']).split(';')[0] ?? '' });
  const bearer = (session: ApiResult) => ({ authorization: `Bearer ${String(session.body['accessToken'])}` });

  it('muchos intentos a la vez no superan el tope de contraseñas', async () => {
    const tenant = await h.newTenant({ users: true });

    const results = await Promise.all(Array.from({ length: 20 }, () => login(tenant.emails.owner, 'Incorrecta123')));

    expect(results.filter((result) => result.status === 401).length).toBeLessThanOrEqual(5);
    expect(results.every((result) => result.status === 401 || result.status === 429)).toBe(true);
  });

  it('un access token sin la cookie vigente no abre otra sesión', async () => {
    const tenant = await h.newTenant({ users: true });
    const session = await login(tenant.emails.owner);

    const withoutCookie = await h.call('POST', '/auth/switch-tenant', { tenantId: tenant.tenantId }, bearer(session));
    expect(withoutCookie.status).toBe(401);
    const withCookie = await h.call('POST', '/auth/switch-tenant', { tenantId: tenant.tenantId }, { ...bearer(session), ...refreshCookie(session) });
    expect(withCookie.status).toBe(200);
  });

  it('cerrar sesión funciona solo con la cookie, aunque el access token ya no valga', async () => {
    const tenant = await h.newTenant({ users: true });
    const session = await login(tenant.emails.owner);

    expect((await h.call('POST', '/auth/logout', undefined, refreshCookie(session))).status).toBe(200);
    expect((await h.call('POST', '/auth/refresh', undefined, refreshCookie(session))).status).toBe(401);
  });

  it('quien solo lee recibe enmascarados el teléfono y el correo de los clientes', async () => {
    const tenant = await h.newTenant({ users: true });
    await h.api(tenant, 'owner', 'POST', '/contacts', { fullName: 'Cliente Reservado', phone: '+573001234321', email: 'cliente@ejemplo.co' });

    const seenBy = async (role: 'owner' | 'viewer') => (await h.api(tenant, role, 'GET', '/contacts')).raw;

    expect(await seenBy('owner')).toContain('+573001234321');
    const masked = await seenBy('viewer');
    expect(masked).not.toContain('+573001234321');
    expect(masked).not.toContain('cliente@ejemplo.co');
    expect(masked).toContain('4321');
    expect(masked).toContain('c•••@ejemplo.co');
  });

  it('las respuestas llevan cabeceras de seguridad y las de sesión no se guardan en caché', async () => {
    const response = await login('nadie@ejemplo.co', 'Incorrecta123');
    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['cache-control']).toBe('no-store');
  });

  it('la configuración confía en un número fijo de proxies y exige declarar el entorno', () => {
    const base = {
      NODE_ENV: 'test',
      MONGODB_URI: 'mongodb://localhost:27017',
      MONGODB_DB_NAME: 'salepilot_test',
      JWT_PRIVATE_KEY: 'x',
      JWT_PUBLIC_KEY: 'x',
      CODE_HASH_SECRET: 'x'.repeat(32),
    };
    expect(loadConfig({ ...base, TRUST_PROXY: 'true' }).TRUST_PROXY).toBe(1);
    expect(loadConfig({ ...base, TRUST_PROXY: '2' }).TRUST_PROXY).toBe(2);
    expect(loadConfig(base).TRUST_PROXY).toBe(false);
    expect(() => loadConfig({ ...base, NODE_ENV: undefined })).toThrow(/NODE_ENV/);
  });
});
