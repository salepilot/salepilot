import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildContentSecurityPolicy, renderHeadersFile } from '@/shared/config/securityHeaders';

const directive = (policy: string, name: string): string[] =>
  (policy.split(';').find((part) => part.trim().startsWith(`${name} `))?.trim().split(/\s+/).slice(1)) ?? [];

describe('CSP y cabeceras del alojamiento del front', () => {
  it('en producción no admite scripts en línea y fija frame-ancestors', () => {
    const policy = buildContentSecurityPolicy();
    expect(directive(policy, 'script-src')).not.toContain("'unsafe-inline'");
    expect(directive(policy, 'script-src')).not.toContain("'unsafe-eval'");
    expect(directive(policy, 'frame-ancestors')).toEqual(["'self'", 'https://app.salepilot.co']);
    expect(directive(policy, 'object-src')).toEqual(["'none'"]);
    expect(directive(policy, 'base-uri')).toEqual(["'self'"]);
    expect(directive(policy, 'require-trusted-types-for')).toEqual(["'script'"]);
  });

  it('el <meta> omite frame-ancestors (el navegador lo ignora ahí) y el desarrollo solo suma lo de la recarga en caliente', () => {
    expect(directive(buildContentSecurityPolicy({ meta: true }), 'frame-ancestors')).toEqual([]);
    expect(directive(buildContentSecurityPolicy({ development: true }), 'script-src')).toContain("'unsafe-inline'");
    expect(directive(buildContentSecurityPolicy({ mocking: true }), 'worker-src')).toEqual(["'self'", 'blob:']);
    expect(directive(buildContentSecurityPolicy(), 'worker-src')).toEqual([]);
  });

  it('el archivo _headers lleva la política completa y la caché larga solo de los recursos con huella', () => {
    const file = renderHeadersFile();
    expect(file).toContain('frame-ancestors');
    expect(file).toContain('X-Content-Type-Options: nosniff');
    expect(file).toContain('Strict-Transport-Security');
    expect(file).toMatch(/\/assets\/\*\n {2}Cache-Control: public, max-age=31536000, immutable/);
  });

  it('index.html no tiene scripts en línea: los arranques son archivos de public/boot', () => {
    const html = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf8');
    const inline = [...html.matchAll(/<script(?![^>]*\bsrc=)(?![^>]*type="application\/ld\+json")[^>]*>/g)];
    expect(inline).toHaveLength(0);
    expect(html).toContain('/boot/trusted-types.js');
    expect(html).toContain('/boot/theme-boot.js');
    for (const file of ['trusted-types.js', 'theme-boot.js']) {
      expect(fs.existsSync(path.resolve(process.cwd(), 'public/boot', file))).toBe(true);
    }
  });
});
