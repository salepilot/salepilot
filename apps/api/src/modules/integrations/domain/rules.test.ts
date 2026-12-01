import { describe, expect, it } from 'vitest';
import { featureOf, isPublicIp, isSafeWebhookUrlShape, kindOf, secretField, signWebhookBody } from './rules.js';

describe('direcciones públicas (protección contra SSRF)', () => {
  it.each(['93.184.216.34', '8.8.8.8', '1.1.1.1', '2606:4700:4700::1111', '::ffff:8.8.8.8'])('acepta la pública %s', (ip) => {
    expect(isPublicIp(ip)).toBe(true);
  });

  it.each([
    '0.0.0.0', '10.0.0.1', '10.255.255.255', '127.0.0.1', '100.64.0.1', '169.254.169.254', '172.16.0.1', '172.31.255.255', '192.168.1.1', '192.0.2.1',
    '198.18.0.1', '198.51.100.7', '203.0.113.9', '224.0.0.1', '255.255.255.255', '::', '::1', 'fc00::1', 'fd12:3456::1', 'fe80::1', 'ff02::1',
    '::ffff:127.0.0.1', '::ffff:10.0.0.1', '64:ff9b::1', '2001:db8::1', 'no-es-una-ip', '', '999.1.1.1', '1.2.3',
  ])('rechaza la no pública o ambigua %j', (ip) => {
    expect(isPublicIp(ip)).toBe(false);
  });

  it('172.15 y 172.32 sí son públicas (solo 172.16 a 172.31 es privada)', () => {
    expect(isPublicIp('172.15.0.1')).toBe(true);
    expect(isPublicIp('172.32.0.1')).toBe(true);
  });
});

describe('forma de la dirección del webhook', () => {
  it('acepta https con nombre de dominio público', () => {
    expect(isSafeWebhookUrlShape('https://api.mi-negocio.co/hooks/salepilot?x=1')).toBe(true);
    expect(isSafeWebhookUrlShape('https://erp.negocio.co:8443/hook')).toBe(true);
  });

  it.each(['http://a.co/x', 'https://localhost/x', 'https://127.0.0.1/x', 'https://[::1]/x', 'https://u:p@a.co/x', 'https://a.co/x#y', 'https://intranet/x', 'https://app.local/x', 'https://x.internal/x', 'no es una url', ''])(
    'rechaza %j',
    (url) => {
      expect(isSafeWebhookUrlShape(url)).toBe(false);
    },
  );
});

describe('proveedores y firma', () => {
  it('cada proveedor tiene su tipo y su función del plan', () => {
    expect([kindOf('servientrega'), kindOf('alegra'), kindOf('custom_webhook'), kindOf('meta_catalog'), kindOf('shopify')]).toEqual(['shipping', 'invoicing', 'webhook', 'catalog', 'store']);
    expect([featureOf('coordinadora'), featureOf('siigo'), featureOf('custom_webhook'), featureOf('meta_catalog'), featureOf('google_merchant'), featureOf('woocommerce')]).toEqual([
      'integrations.shipping',
      'integrations.invoicing',
      'connectors.custom_webhook',
      'integrations.catalog.meta',
      'integrations.catalog.google',
      null,
    ]);
  });

  it('el campo cifrado lleva el id de la integración', () => {
    expect(secretField('int_1', 'secret')).toBe('integration.int_1.secret');
  });

  it('la firma depende del secreto, de la marca de tiempo y del cuerpo', () => {
    const base = signWebhookBody('secreto', '1700000000', '{"a":1}');
    expect(base).toMatch(/^sha256=[0-9a-f]{64}$/);
    expect(signWebhookBody('secreto', '1700000000', '{"a":1}')).toBe(base);
    expect(signWebhookBody('otro', '1700000000', '{"a":1}')).not.toBe(base);
    expect(signWebhookBody('secreto', '1700000001', '{"a":1}')).not.toBe(base);
    expect(signWebhookBody('secreto', '1700000000', '{"a":2}')).not.toBe(base);
  });
});
