// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { RouteObject } from 'react-router-dom';

const collectPaths = (routes: RouteObject[], acc: string[] = []): string[] => {
  for (const route of routes) {
    if (route.path) acc.push(route.path);
    if (route.children) collectPaths(route.children, acc);
  }
  return acc;
};

const loadRoutes = async (developmentMode: boolean) => {
  vi.resetModules();
  vi.doMock('@/shared/config/env', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/shared/config/env')>()),
    isDevelopmentMode: developmentMode,
  }));
  const { panelRoutes } = await import('@/app/App');
  return { paths: collectPaths(panelRoutes) };
};

describe('Herramientas de desarrollo: solo existen con isDevelopmentMode', { timeout: 30_000 }, () => {
  afterEach(() => {
    vi.doUnmock('@/shared/config/env');
    vi.resetModules();
  });

  it('el catálogo de componentes no es una ruta del panel, ni en desarrollo ni fuera de él', async () => {
    for (const developmentMode of [true, false]) {
      const { paths } = await loadRoutes(developmentMode);
      expect(paths).not.toContain('ui');
      expect(paths).not.toContain('ui/preview');
    }
  });

  it('el panel no incluye ningún catálogo de componentes (vive solo en el Laboratorio UI del admin)', () => {
    const root = process.cwd();
    expect(existsSync(join(root, 'catalog.html'))).toBe(false);
    expect(existsSync(join(root, 'src', 'catalog'))).toBe(false);
    expect(readFileSync(join(root, 'vite.config.ts'), 'utf8')).not.toMatch(/catalog/i);
  });

  it('el ambiente simulado apaga las opciones de desarrollo sin recompilar', async () => {
    vi.resetModules();
    vi.doMock('@/shared/config/env', async (importOriginal) => ({
      ...(await importOriginal<typeof import('@/shared/config/env')>()),
      isDevelopmentMode: true,
    }));
    const { isDevEnvironmentActive, setDevEnvironmentPreview } = await import('@/shared/config/devEnvironment');

    expect(isDevEnvironmentActive()).toBe(true);
    setDevEnvironmentPreview('production');
    expect(isDevEnvironmentActive()).toBe(false);
    setDevEnvironmentPreview('development');
    expect(isDevEnvironmentActive()).toBe(true);
  });
});
