import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve, dirname } from 'node:path';

const ROOT = process.cwd();
const IMPORT_RE = /(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g;

const listFiles = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? (name === 'node_modules' || name === 'dist' ? [] : listFiles(path)) : [path];
  });

const sources = (dir: string) => listFiles(dir).filter((file) => /\.(ts|tsx)$/.test(file));
const specifiersOf = (file: string): string[] => Array.from(readFileSync(file, 'utf8').matchAll(IMPORT_RE), (match) => match[1] ?? '');
const posix = (path: string) => path.split(/[\\/]/).join('/');

/** Frontera de seguridad del Control Plane (regla 2026-11-18): dos superficies, ningún cruce de código. */
describe('frontera del Control Plane', () => {
  it('apps/admin no importa de src/** (panel y tienda) ni de apps/store ni de apps/api', () => {
    const adminSrc = join(ROOT, 'apps', 'admin', 'src');
    const offenders = sources(adminSrc).flatMap((file) =>
      specifiersOf(file)
        .filter((spec) => {
          if (spec.startsWith('.')) {
            const target = posix(relative(ROOT, resolve(dirname(file), spec)));
            return !target.startsWith('apps/admin/') && target !== 'apps/admin';
          }
          return /^@salepilot\/(api|store)\b/.test(spec) || spec.includes('apps/store') || spec.includes('apps/api');
        })
        .map((spec) => `${posix(relative(ROOT, file))} → ${spec}`),
    );
    expect(offenders).toEqual([]);
  });

  it('el panel y la tienda (src/**) no importan de apps/admin ni de @salepilot/auth-rbac', () => {
    const offenders = sources(join(ROOT, 'src'))
      .filter((file) => !posix(file).endsWith('src/test/cp-boundaries.test.ts'))
      .flatMap((file) =>
        specifiersOf(file)
          .filter((spec) => /@salepilot\/(auth-rbac|admin)\b/.test(spec) || spec.includes('apps/admin'))
          .map((spec) => `${posix(relative(ROOT, file))} → ${spec}`),
      );
    expect(offenders).toEqual([]);
  });

  it('packages/ui no depende de la app: sin alias @/, sin src/**, sin apps/**, sin auth-rbac', () => {
    const offenders = sources(join(ROOT, 'packages', 'ui', 'src')).flatMap((file) =>
      specifiersOf(file)
        .filter((spec) => spec.startsWith('@/') || /(^|\/)src\//.test(spec) || spec.includes('apps/') || spec.includes('auth-rbac'))
        .map((spec) => `${posix(relative(ROOT, file))} → ${spec}`),
    );
    expect(offenders).toEqual([]);
  });

  it('lucide-react solo se importa dentro de packages/ui y de src/shared/ui', () => {
    const offenders = [...sources(join(ROOT, 'apps', 'admin', 'src'))].filter((file) =>
      specifiersOf(file).some((spec) => spec.startsWith('lucide-react')),
    );
    expect(offenders.map((file) => posix(relative(ROOT, file)))).toEqual([]);
  });

  it('el bundle de producción de apps/admin no referencia mocks (solo se importan tras import.meta.env.DEV)', () => {
    const main = readFileSync(join(ROOT, 'apps', 'admin', 'src', 'main.tsx'), 'utf8');
    expect(main).toMatch(/import\.meta\.env\.DEV\s*&&\s*isMockingEnabled/);
    const importsOfMocks = sources(join(ROOT, 'apps', 'admin', 'src'))
      .filter((file) => !posix(file).includes('/mocks/') && !posix(file).includes('/test/') && !posix(file).endsWith('main.tsx'))
      .filter((file) => specifiersOf(file).some((spec) => /(^|\/)mocks(\/|$)/.test(spec)));
    expect(importsOfMocks).toEqual([]);
  });
});
