// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { getBaseUrl, getBrandingBaseUrl } from '@/shared/api';
import { commerceKeys } from '@/shared/commerce/queryKeys';

describe('Rutas y caché multi-tenant de la tienda', () => {
  it('mantiene /api/v1 para el panel y usa /api sin versión para branding', () => {
    expect(getBaseUrl()).toMatch(/\/api\/v1$/);
    expect(getBrandingBaseUrl()).toMatch(/\/api$/);
    expect(getBrandingBaseUrl()).not.toContain('/api/v1');
  });

  it('separa la configuración pública por host/slug', () => {
    expect(commerceKeys.storeConfigAll).toEqual(['store-config']);
    expect(commerceKeys.storeConfig('la-jugueteria.localhost:3000')).toEqual([
      'store-config',
      'la-jugueteria.localhost:3000',
    ]);
    expect(commerceKeys.storeConfig('otra.localhost:3000')).not.toEqual(
      commerceKeys.storeConfig('la-jugueteria.localhost:3000'),
    );
  });
});
