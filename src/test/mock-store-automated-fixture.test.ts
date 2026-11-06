import { afterEach, describe, expect, it } from 'vitest';
import { createStoreSettingsFixture } from '@/mocks/fixtures/storeSettings';

const originalWebdriver = Object.getOwnPropertyDescriptor(navigator, 'webdriver');

const setWebdriver = (value: boolean) => {
  Object.defineProperty(navigator, 'webdriver', { configurable: true, value });
};

describe('Fixture de la tienda en navegadores automatizados', () => {
  afterEach(() => {
    if (originalWebdriver) Object.defineProperty(navigator, 'webdriver', originalWebdriver);
    else Reflect.deleteProperty(navigator, 'webdriver');
  });

  it('arranca publicada, con revisión legal y los ocho documentos completos', () => {
    setWebdriver(true);
    const settings = createStoreSettingsFixture();

    expect(settings.status).toBe('published');
    expect(settings.legalReviewedDate).toBe('2026-11-05');
    expect(settings.policiesVersion).toBeGreaterThan(0);
    expect(settings.policiesUpdatedAt).toBeTruthy();
    expect(Object.values(settings.policies)).toHaveLength(8);
    expect(Object.values(settings.policies).every((text) => text.trim().length > 0)).toBe(true);
  });

  it('mantiene el borrador en desarrollo manual', () => {
    setWebdriver(false);
    const settings = createStoreSettingsFixture();

    expect(settings.status).toBe('draft');
    expect(settings.legalReviewedDate).toBeNull();
  });
});
