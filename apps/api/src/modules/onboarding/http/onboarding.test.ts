import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from '../../../testing/harness.js';

type Json = Record<string, unknown>;
const steps = (body: Json): Json[] => (Array.isArray(body['steps']) ? body['steps'].map((item) => Object(item)) : []);

describe('onboarding del negocio', { timeout: 240_000 }, () => {
  let h: Harness;
  beforeAll(async () => {
    h = await startHarness();
  });
  afterAll(async () => {
    await h.stop();
  });

  it('guarda el perfil por partes, avanza el estado y no admite un cuerpo vacío', async () => {
    const tenant = await h.newTenant({ users: true });
    expect((await h.api(tenant, 'owner', 'GET', '/onboarding/profile')).body).toEqual({});

    expect((await h.api(tenant, 'owner', 'PUT', '/onboarding/profile', { sector: 'food' })).status).toBe(204);
    expect((await h.api(tenant, 'admin', 'PUT', '/onboarding/profile', { sells: ' Postres ', country: 'CO' })).status).toBe(204);

    expect((await h.api(tenant, 'owner', 'GET', '/onboarding/profile')).body).toEqual({ sector: 'food', sells: 'Postres' });
    expect((await h.docById('tenants', tenant.tenantId))?.['onboardingStatus']).toBe('in_progress');
    expect((await h.api(tenant, 'owner', 'PUT', '/onboarding/profile', {})).status).toBe(422);
    expect((await h.api(tenant, 'agent', 'GET', '/onboarding/profile')).status).toBe(403);
  });

  it('deduce pasos de los datos y guarda los que marca la persona', async () => {
    const store = await h.newStore(await h.newTenant(), { stock: 3 });
    const first = steps((await h.api(store.tenant, 'owner', 'GET', '/onboarding/progress')).body);
    expect(first).toHaveLength(6);
    expect(first.find((step) => step['id'] === 'sync_catalog')?.['completed']).toBe(true);
    expect(first.find((step) => step['id'] === 'configure_bot')?.['completed']).toBe(false);

    const marked = await h.api(store.tenant, 'owner', 'PATCH', '/onboarding/steps/configure_bot', { completed: true });
    expect(marked.body).toMatchObject({ id: 'configure_bot', completed: true });
    const undone = await h.api(store.tenant, 'owner', 'PATCH', '/onboarding/steps/configure_bot', { completed: false });
    expect(undone.body['completed']).toBe(false);
    expect((await h.api(store.tenant, 'owner', 'PATCH', '/onboarding/steps/otro', { completed: true })).status).toBe(404);
  });
});
