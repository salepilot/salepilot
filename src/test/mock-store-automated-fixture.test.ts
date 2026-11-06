import { describe, expect, it } from 'vitest';
import { createStoreSettingsFixture } from '@/mocks/fixtures/storeSettings';

describe('Fixture de la tienda de ejemplo', () => {
  it('arranca publicada, con revisión legal y los ocho documentos completos', () => {
    const settings = createStoreSettingsFixture();

    expect(settings.status).toBe('published');
    expect(settings.legalReviewedDate).toBe('2026-11-05');
    expect(settings.policiesVersion).toBeGreaterThan(0);
    expect(settings.policiesUpdatedAt).toBeTruthy();
    expect(Object.values(settings.policies)).toHaveLength(8);
    expect(Object.values(settings.policies).every((text) => text.trim().length > 0)).toBe(true);
  });

  it('puede arrancar en borrador para probar el flujo de publicación', () => {
    const settings = createStoreSettingsFixture({ published: false });

    expect(settings.status).toBe('draft');
    expect(settings.legalReviewedDate).toBeNull();
  });
});
