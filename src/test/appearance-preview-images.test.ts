import { afterEach, describe, expect, it, vi } from 'vitest';
import { createAppearanceForTemplate } from '@/shared/storefront-theme';
import { resolvePreviewAppearanceImages } from '@/features/store-settings/model/appearancePreviewImages';

const PNG = 'data:image/png;base64,';
const BLOB_URL = 'blob:http://localhost:3003/logo';

const appearanceWithBlob = () => ({
  ...createAppearanceForTemplate('showcase'),
  logo: {
    url: BLOB_URL,
    alt: 'Logo de la tienda',
    width: 512,
    height: 512,
    focalX: 0.5,
    focalY: 0.5,
  },
});

describe('Vista previa: imágenes locales', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('lee el File pendiente sin depender de fetch(blob:), que la CSP bloquea', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('CSP connect-src'));
    const file = new File(['hola'], 'logo.png', { type: 'image/png' });

    const resolved = await resolvePreviewAppearanceImages(
      appearanceWithBlob(),
      new Map(),
      new Map([[BLOB_URL, file]]),
    );

    expect(fetchSpy).not.toHaveBeenCalled();
    expect(resolved.logo?.url.startsWith(PNG)).toBe(true);
  });

  it('mantiene la URL original si no hay File ni se puede leer el blob', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('CSP connect-src'));

    const resolved = await resolvePreviewAppearanceImages(appearanceWithBlob(), new Map());

    expect(resolved.logo?.url).toBe(BLOB_URL);
  });
});
