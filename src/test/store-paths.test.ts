import { describe, expect, it } from 'vitest';
import { STORE_ROUTE, storePath } from '@/shared/navigation';
import { STORE_PATHS } from '@/app/router/paths';
import { policyPath } from '@/shared/commerce/policies';

describe('Rutas de la tienda (única fuente)', () => {
  it('construye cada ruta con sus parámetros', () => {
    expect(storePath.home()).toBe('/');
    expect(storePath.category('juegos-de-mesa')).toBe('/c/juegos-de-mesa');
    expect(storePath.product('torre-aros-arcoiris')).toBe('/p/torre-aros-arcoiris');
    expect(storePath.cart()).toBe('/cart');
    expect(storePath.checkout('chk_1')).toBe('/checkout/chk_1');
    expect(storePath.checkoutResult()).toBe('/checkout/result');
    expect(storePath.order('ord_9')).toBe('/order/ord_9');
    expect(storePath.policy('shipping')).toBe('/politicas/shipping');
    expect(policyPath('returns')).toBe('/politicas/returns');
  });

  it('la búsqueda codifica el texto y sin texto va a /search', () => {
    expect(storePath.search()).toBe('/search');
    expect(storePath.search('muñeca grande')).toBe('/search?q=mu%C3%B1eca%20grande');
  });

  it('codifica los parámetros para que un id raro no rompa la ruta', () => {
    expect(storePath.order('a/b?c')).toBe('/order/a%2Fb%3Fc');
  });

  it('el router usa los mismos patrones que los constructores', () => {
    expect(STORE_PATHS).toBe(STORE_ROUTE);
    for (const [name, build] of [['category', storePath.category('x')], ['product', storePath.product('x')]] as const) {
      expect(build.slice(1).split('/')[0]).toBe(STORE_ROUTE[name].split('/')[0]);
    }
  });
});
