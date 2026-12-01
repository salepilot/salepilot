// @vitest-environment node
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { resolveApiMocking } from '@/shared/config/mocking';

const read = (path: string) => readFileSync(join(process.cwd(), path), 'utf8');

describe('regla única de los mocks', () => {
  it.each([undefined, '', 'true', 'false'])('un build de producción nunca lleva mocks (VITE_API_MOCKING=%s)', (value) => {
    expect(resolveApiMocking(value, 'production')).toBe(false);
  });

  it.each(['development', 'test', 'staging'])('fuera de producción están activos salvo que se pida lo contrario (%s)', (mode) => {
    expect(resolveApiMocking(undefined, mode)).toBe(true);
    expect(resolveApiMocking('true', mode)).toBe(true);
    expect(resolveApiMocking('false', mode)).toBe(false);
  });

  it('el build y el runtime usan la misma regla', () => {
    expect(read('vite.config.ts')).toContain('resolveApiMocking(env.VITE_API_MOCKING, mode)');
    expect(read('src/shared/config/env.ts')).toContain('resolveApiMocking(val, import.meta.env.MODE)');
  });
});

describe('lo que se publica', () => {
  it('public/ no lleva documentos internos', () => {
    expect(existsSync(join(process.cwd(), 'public/assets/aistudio'))).toBe(false);
  });

  it('la comprobación del contrato falla si los tipos generados cambian', () => {
    expect(read('package.json')).toContain('"check:api": "npm run gen:api && git diff --exit-code packages/contract/src/schema.d.ts"');
  });

  it('el icono por nombre sale de un registro cerrado, no del mapa completo de la librería', () => {
    expect(read('src/shared/ui/atoms/Icon.tsx')).toContain("'@salepilot/ui/icons/panel'");
    expect(read('packages/ui/src/icons/panel.ts')).not.toMatch(/\bicons\b[^;]*from 'lucide-react'/);
  });
});
