// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import type { RouteObject } from 'react-router-dom';
import { panelRoutes, marketingRoutes } from '@/app/App';
import { AUTH_ROUTE } from '@/shared/navigation';

const collectPaths = (routes: RouteObject[], acc: string[] = []): string[] => {
  for (const route of routes) {
    if (route.path) acc.push(route.path);
    if (route.children) collectPaths(route.children, acc);
  }
  return acc;
};

describe('Documentos legales públicos', () => {
  const panelPaths = collectPaths(panelRoutes);
  const publicPaths = collectPaths(marketingRoutes);

  it.each([AUTH_ROUTE.terms, AUTH_ROUTE.privacy, AUTH_ROUTE.legal])('%s vive en la web pública, no en el panel', (path) => {
    expect(publicPaths).toContain(path);
    expect(panelPaths).not.toContain(path);
  });
});
