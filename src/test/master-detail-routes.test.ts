// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import type { RouteObject } from 'react-router-dom';
import { panelRoutes } from '@/app/App';
import { PANEL_PATHS } from '@/app/router/paths';

const collectPaths = (routes: RouteObject[], acc: string[] = []): string[] => {
  for (const route of routes) {
    if (route.path) acc.push(route.path);
    if (route.children) collectPaths(route.children, acc);
  }
  return acc;
};

describe('Page-level Master-Detail: rutas registradas', () => {
  const paths = collectPaths(panelRoutes);

  it.each([
    PANEL_PATHS.catalogNew,
    PANEL_PATHS.catalogProduct,
    PANEL_PATHS.catalogProductEdit,
    PANEL_PATHS.contactNew,
    PANEL_PATHS.teamInvite,
    PANEL_PATHS.channelsConnect,
    PANEL_PATHS.conversation,
    PANEL_PATHS.conversationNew,
    PANEL_PATHS.botConfig,
  ])('registra la ruta %s', (path) => {
    expect(paths).toContain(path);
  });
});
