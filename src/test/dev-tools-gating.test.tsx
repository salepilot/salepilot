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

  it('el catálogo vive en su propia entrada (catalog.html), fuera del build de producción', () => {
    const root = process.cwd();
    expect(existsSync(join(root, 'catalog.html'))).toBe(true);
    // Vite solo empaqueta `index.html` mientras `build.rollupOptions.input` no nombre otras entradas.
    expect(readFileSync(join(root, 'vite.config.ts'), 'utf8')).not.toMatch(/catalog.html|rollupOptions:s*{s*input/);
    expect(readFileSync(join(root, 'index.html'), 'utf8')).not.toMatch(/catalog/i);
    expect(readFileSync(join(root, 'src', 'catalog', 'main.tsx'), 'utf8')).toContain('isDevelopmentMode');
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
