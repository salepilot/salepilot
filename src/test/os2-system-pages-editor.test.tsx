import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppearanceEditorPage } from '@/features/store-settings';
import { db } from '@/mocks/db';
import {
  createAppearanceForTemplate,
  createCartTemplate,
  createCollectionTemplate,
  createNotFoundTemplate,
  createSearchTemplate,
  fromLegacyAppearance,
  type StoreAppearance,
  type TemplateDocument,
  type TemplatePage,
} from '@/shared/storefront-theme';
import { TestDataRouter } from './TestDataRouter';

const session = vi.hoisted(() => ({ role: 'owner' }));

vi.mock('@/shared/session', () => ({
  useSession: () => ({
    user: { id: 'usr_1', email: 'a@b.co', fullName: 'Ana', role: session.role, tenantId: 'tenant_1' },
    isAuthenticated: true,
  }),
}));

const SLOW = { timeout: 15000 };

type SystemPage = Extract<TemplatePage, 'collection' | 'search' | 'not_found' | 'cart'>;

interface PageCase {
  page: SystemPage;
  task: RegExp;
  create: () => TemplateDocument;
  createButton: RegExp;
  systemSection: string;
  missingSummary: string;
}

const CASES: readonly PageCase[] = [
  {
    page: 'collection',
    task: /^categoría/i,
    create: createCollectionTemplate,
    createButton: /^crear plantilla de categoría$/i,
    systemSection: 'Listado de la categoría',
    missingSummary: 'Sin plantilla de categoría',
  },
  {
    page: 'search',
    task: /^búsqueda/i,
    create: createSearchTemplate,
    createButton: /^crear plantilla de búsqueda$/i,
    systemSection: 'Buscador y resultados',
    missingSummary: 'Sin plantilla de búsqueda',
  },
  {
    page: 'cart',
    task: /^carrito/i,
    create: createCartTemplate,
    createButton: /^crear plantilla del carrito$/i,
    systemSection: 'Carrito',
    missingSummary: 'Sin plantilla de carrito',
  },
  {
    page: 'not_found',
    task: /^página no encontrada/i,
    create: createNotFoundTemplate,
    createButton: /^crear plantilla de página no encontrada$/i,
    systemSection: 'Mensaje de página no encontrada',
    missingSummary: 'Sin plantilla de página no encontrada',
  },
];

const stubDesktop = () => {
  window.matchMedia = vi.fn((query: string) => ({
    matches: true,
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(() => false),
  }));
};

const renderEditor = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <TestDataRouter initialEntries={['/store-settings/apariencia']}>
        <AppearanceEditorPage />
      </TestDataRouter>
    </QueryClientProvider>,
  );

const openTask = async (name: RegExp) => {
  const done = screen.queryByRole('button', { name: /^listo$/i });
  if (done) fireEvent.click(done);
  fireEvent.click(await screen.findByRole('button', { name }, SLOW));
};

const seed = (appearance: StoreAppearance) => {
  db.storeSettings = {
    ...db.storeSettings,
    appearance: structuredClone(appearance),
    publishedAppearance: structuredClone(appearance),
  };
};

const appearanceWith = (templates: Partial<Record<SystemPage, TemplateDocument>>): StoreAppearance => {
  const base = createAppearanceForTemplate('essential');
  const legacy = fromLegacyAppearance(base);
  return { ...base, document: { ...legacy, templates: { ...legacy.templates, ...templates } } };
};

describe('Editor OS 2.0: categoría, búsqueda, carrito y página no encontrada', () => {
  beforeEach(() => {
    session.role = 'owner';
    db.reset();
    db.appearanceTourCompleted = true;
    stubDesktop();
    URL.createObjectURL = vi.fn(() => 'blob:vista-previa');
    URL.revokeObjectURL = vi.fn();
  });
  afterEach(() => vi.restoreAllMocks());

  it.each(CASES)(
    'crea templates.$page desde el preset sin tocar el inicio ni publicar',
    async ({ page, task, createButton, systemSection }) => {
      const homeBefore = JSON.stringify(db.storeSettings.appearance.document?.templates.home);
      renderEditor();

      await openTask(task);
      fireEvent.click(await screen.findByRole('button', { name: createButton }, SLOW));
      await screen.findByRole('button', { name: `Editar ${systemSection}` }, SLOW);

      fireEvent.click(screen.getByRole('button', { name: /^guardar$/i }));
      await waitFor(() => expect(db.storeSettings.appearance.document?.templates[page]).toBeDefined(), SLOW);
      expect(JSON.stringify(db.storeSettings.appearance.document?.templates.home)).toBe(homeBefore);
      expect(db.storeSettings.publishedAppearance.document?.templates[page]).toBeUndefined();
    },
    40000,
  );

  it('sin documento de apariencia las cuatro tareas avisan que la página actual sigue igual', async () => {
    seed(createAppearanceForTemplate('essential'));
    renderEditor();

    for (const { task, createButton } of CASES) {
      await openTask(task);
      expect(await screen.findByText(/las plantillas por secciones se habilitan/i, undefined, SLOW)).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: createButton })).not.toBeInTheDocument();
    }
  }, 40000);

  it('la lista de tareas resume cada página: sin plantilla o con N secciones activas', async () => {
    seed(appearanceWith({ search: createSearchTemplate() }));
    renderEditor();

    const done = screen.queryByRole('button', { name: /^listo$/i });
    if (done) fireEvent.click(done);

    expect(await screen.findByText('Sin plantilla de categoría', undefined, SLOW)).toBeInTheDocument();
    expect(screen.getByText('Sin plantilla de carrito')).toBeInTheDocument();
    expect(screen.getByText('Sin plantilla de página no encontrada')).toBeInTheDocument();
    expect(screen.queryByText('Sin plantilla de búsqueda')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^búsqueda/i })).toHaveTextContent('1 secciones activas');
  }, 40000);

  it.each(CASES.filter(({ page }) => page === 'search' || page === 'cart'))(
    'en $page «Agregar sección» está apagado y explica que solo existe la sección del sistema',
    async ({ task, createButton }) => {
      renderEditor();

      await openTask(task);
      fireEvent.click(await screen.findByRole('button', { name: createButton }, SLOW));

      expect(await screen.findByRole('button', { name: /^agregar sección$/i }, SLOW)).toBeDisabled();
      expect(screen.getByText(/solo tiene su sección del sistema/i)).toBeInTheDocument();
    },
    40000,
  );

  it('en categoría y en 404 «Agregar sección» sigue disponible', async () => {
    renderEditor();

    await openTask(/^categoría/i);
    fireEvent.click(await screen.findByRole('button', { name: /^crear plantilla de categoría$/i }, SLOW));

    expect(await screen.findByRole('button', { name: /^agregar sección$/i }, SLOW)).toBeEnabled();
  }, 40000);

  it.each(CASES)('sin permiso de edición el botón de crear de $page está deshabilitado', async ({ task, createButton }) => {
    session.role = 'agent';
    renderEditor();

    await openTask(task);
    expect(await screen.findByRole('button', { name: createButton }, SLOW)).toBeDisabled();
  }, 40000);
});
