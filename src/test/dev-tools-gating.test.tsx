// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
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
  const { PANEL_PATHS } = await import('@/app/router/paths');
  return { paths: collectPaths(panelRoutes), designSystemPath: PANEL_PATHS.designSystem };
};

describe('Herramientas de desarrollo: solo existen con isDevelopmentMode', { timeout: 30_000 }, () => {
  afterEach(() => {
    vi.doUnmock('@/shared/config/env');
    vi.resetModules();
  });

  it('registers the component catalog route only in development mode', async () => {
    const { paths, designSystemPath } = await loadRoutes(true);
    expect(paths).toContain(designSystemPath);
  });

  it('does not register the component catalog route outside development mode', async () => {
    const { paths, designSystemPath } = await loadRoutes(false);
    expect(paths).not.toContain(designSystemPath);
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
