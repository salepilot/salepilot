import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { renderHeadersFile, renderNginxSnippet } from '../../security/deploy';
import { HASHED_ASSET_CACHE_CONTROL, securityHeaders } from '../../security/headers';
import { inlineScriptHashes, metaCspOf } from '../../security/html';

describe('cabeceras de producción (R10-CP-04)', () => {
  it('producción añade HSTS y no-store; desarrollo no', () => {
    const prod = securityHeaders(true, ['sha256-abc']);
    expect(prod['Strict-Transport-Security']).toBe('max-age=31536000; includeSubDomains');
    expect(prod['Cache-Control']).toBe('no-store');
    const dev = securityHeaders(false);
    expect(dev['Strict-Transport-Security']).toBeUndefined();
    expect(dev['Cache-Control']).toBeUndefined();
  });

  it('las plantillas salen de securityHeaders() y cachean solo los assets con hash', () => {
    const file = renderHeadersFile(['sha256-abc']);
    for (const [name, value] of Object.entries(securityHeaders(true, ['sha256-abc']))) {
      expect(file).toContain(`${name}: ${value}`);
    }
    expect(file).toContain(`/assets/*\n  ! Cache-Control\n  Cache-Control: ${HASHED_ASSET_CACHE_CONTROL}`);
    const nginx = renderNginxSnippet(['sha256-abc']);
    expect(nginx).toContain('add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;');
    expect(nginx).toContain(`add_header Cache-Control "${HASHED_ASSET_CACHE_CONTROL}" always;`);
  });
});

// En CI se compila antes (`npm run build:admin`) y REQUIRE_ADMIN_DIST=1 convierte la ausencia de dist en fallo.
const distDir = path.resolve(import.meta.dirname, '../../dist');
const hasDist = existsSync(path.join(distDir, 'index.html'));

describe('dist/index.html compilado respeta la CSP', () => {
  it.skipIf(!hasDist && process.env['REQUIRE_ADMIN_DIST'] !== '1')('hash del script en línea, sin unsafe-inline y artefactos de despliegue', () => {
    expect(hasDist).toBe(true);
    const html = readFileSync(path.join(distDir, 'index.html'), 'utf8');
    const csp = metaCspOf(html) ?? '';
    const hashes = inlineScriptHashes(html);
    expect(hashes.length).toBeGreaterThan(0);
    for (const hash of hashes) expect(csp).toContain(`'${hash}'`);
    expect(csp).not.toContain('unsafe-inline');
    expect(csp).not.toContain('unsafe-eval');
    expect(csp).not.toContain('ws:');
    expect(/ style=/i.test(html)).toBe(false);
    const headers = readFileSync(path.join(distDir, '_headers'), 'utf8');
    expect(headers).toContain('Strict-Transport-Security');
    for (const hash of hashes) expect(headers).toContain(`'${hash}'`);
  });
});
