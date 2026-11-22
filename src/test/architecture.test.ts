import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const SRC = join(process.cwd(), 'src');
const FEATURES = join(SRC, 'features');

const listFiles = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? listFiles(path) : /\.(ts|tsx)$/.test(name) ? [path] : [];
  });

describe('Arquitectura: app → features → shared', () => {
  const featureNames = readdirSync(FEATURES).filter((name) => statSync(join(FEATURES, name)).isDirectory());

  it('ninguna feature importa de otra feature', () => {
    const offenders: string[] = [];
    for (const feature of featureNames) {
      for (const file of listFiles(join(FEATURES, feature))) {
        const source = readFileSync(file, 'utf8');
        for (const other of featureNames.filter((name) => name !== feature)) {
          if (new RegExp(`from '@/features/${other}[/']`).test(source) || new RegExp(`from '([.][.]/)+${other}/`).test(source)) {
            offenders.push(`${relative(SRC, file)} → ${other}`);
          }
        }
      }
    }
    expect(offenders).toEqual([]);
  });

  it('shared no importa de features', () => {
    const offenders = listFiles(join(SRC, 'shared'))
      .filter((file) => /from '@\/features\//.test(readFileSync(file, 'utf8')))
      .map((file) => relative(SRC, file));
    expect(offenders).toEqual([]);
  });

  it('la tienda construye sus enlaces con storePath, sin rutas escritas a mano', () => {
    const roots = [join(SRC, 'features', 'storefront'), join(SRC, 'features', 'assistant'), join(SRC, 'shared', 'ui', 'commerce'), join(SRC, 'shared', 'commerce')];
    // Rutas de la tienda entre comillas, navigate('/') y to="/" escritos a mano.
    const hardcoded = /['"`]\/(p\/|c\/|cart\b|checkout\b|order\/|search\b|politicas\/)|navigate\(\s*['"`]\/['"`]|\bto=(?:"\/"|\{['"`]\/)/;
    const offenders = roots
      .flatMap((root) => listFiles(root))
      .filter((file) => hardcoded.test(readFileSync(file, 'utf8')))
      .map((file) => relative(SRC, file));
    expect(offenders).toEqual([]);
  });

  it('el panel y la autenticación construyen sus enlaces con panelPath y authPath, sin rutas escritas a mano', () => {
    const roots = [join(SRC, 'app'), join(SRC, 'features')];
    // navigate('/x'), to="/x", to={`/x`}, href="/x" y constantes *_PATH = '/x' escritas a mano.
    // \x60 es la comilla invertida: así el patrón no necesita escribirla.
    const quote = String.raw`['"\x60]`;
    const hardcoded = new RegExp(
      [
        `navigate\\(\\s*${quote}\\/[a-z]`,
        `\\b(?:to|href)=(?:"\\/[a-z]|\\{${quote}\\/[a-z])`,
        // Las constantes *_PATH de la API (p. ej. /auth/google/start) no son navegación.
        `\\b[A-Z_]*PATH\\b\\s*=\\s*${quote}\\/(?!auth\\/)[a-z]`,
        // Solo propiedades de objeto (`{ path: '/x' }`), no anotaciones de tipo de una función.
        `[{,]\\s*path:\\s*${quote}\\/[a-z]`,
      ].join('|'),
    );
    const offenders = roots
      .flatMap((root) => listFiles(root))
      .filter((file) => !file.includes('storefront') && !file.includes('assistant'))
      .filter((file) => hardcoded.test(readFileSync(file, 'utf8')))
      .map((file) => relative(SRC, file));
    expect(offenders).toEqual([]);
  });

  it('las features no importan las rutas del router de la app: usan shared/navigation', () => {
    const offenders = listFiles(join(SRC, 'features'))
      .filter((file) => /from '@\/app\/router\/paths'/.test(readFileSync(file, 'utf8')))
      .map((file) => relative(SRC, file));
    expect(offenders).toEqual([]);
  });

  it('solo usePageTitle y useRouteFocusAndTitle asignan document.title (R10-LS-12)', () => {
    const allowed = new Set(['shared/navigation/usePageTitle.ts', 'app/hooks/useRouteFocusAndTitle.ts']);
    const offenders = listFiles(SRC)
      .map((file) => relative(SRC, file).split(sep).join('/'))
      .filter((rel) => !rel.startsWith('test/') && !rel.includes('__tests__/') && !allowed.has(rel))
      .filter((rel) => /^[ \t]*(?![*/]).*\bdocument\.title\s*=[^=]/m.test(readFileSync(join(SRC, rel), 'utf8')));
    expect(offenders).toEqual([]);
  });
});
