import { describe, expect, it } from 'vitest';
import { AUTH_ROUTE, PANEL_ROUTE, STORE_ROUTE, authPath, panelPath, storePath } from '@/shared/navigation';
import { AUTH_PATHS, LEGACY_REDIRECTS, PANEL_PATHS, STORE_PATHS } from '@/app/router/paths';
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


describe('Rutas del panel y de autenticación (única fuente)', () => {
  it('construye cada ruta del panel con sus parámetros', () => {
    expect(panelPath.root()).toBe('/');
    expect(panelPath.dashboard()).toBe('/dashboard');
    expect(panelPath.accessMethods()).toBe('/acceso/metodos');
    expect(panelPath.bot()).toBe('/bots');
    expect(panelPath.botConfig()).toBe('/bots/config');
    expect(panelPath.billingCheckoutResult()).toBe('/billing/checkout-result');
    expect(panelPath.order('ord 1')).toBe('/orders/ord%201');
    expect(panelPath.contact('con_5000')).toBe('/contacts/con_5000');
    expect(panelPath.conversation('conv_1')).toBe('/conversations/conv_1');
  });

  it('los enlaces con búsqueda codifican el texto y sin texto no añaden query', () => {
    expect(panelPath.conversations()).toBe('/conversations');
    expect(panelPath.conversations('+57 300 123')).toBe('/conversations?q=%2B57%20300%20123');
    expect(panelPath.orders('Laura Gómez')).toBe('/orders?q=Laura%20G%C3%B3mez');
    expect(panelPath.contacts('PED-1')).toBe('/contacts?q=PED-1');
  });

  it('«Ir al chat» enlaza por id opaco del contacto, nunca por teléfono ni nombre (R10-PC-01)', () => {
    expect(panelPath.conversationsOfContact('con_5000')).toBe('/conversations?contactId=con_5000');
  });

  it('las rutas de autenticación son absolutas y coinciden con el router', () => {
    expect(authPath.login()).toBe('/login');
    expect(authPath.accessReturn()).toBe('/acceso/retorno');
    expect(authPath.accessReturn('status=error')).toBe('/acceso/retorno?status=error');
    for (const route of Object.values(AUTH_ROUTE)) expect(route.startsWith('/')).toBe(true);
  });

  it('el router usa los mismos patrones y las redirecciones antiguas llegan a rutas que existen', () => {
    expect(PANEL_PATHS).toBe(PANEL_ROUTE);
    expect(AUTH_PATHS).toBe(AUTH_ROUTE);
    const absolute = Object.values(PANEL_ROUTE).filter((route) => route !== '*' && route !== '/').map((route) => `/${route}`);
    for (const redirect of LEGACY_REDIRECTS) expect(absolute).toContain(redirect.to);
  });
});
