import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { components } from '@/shared/api';
import { AppearanceEditorPage } from '@/features/store-settings';
import { AppearancePreview } from '@/features/store-settings/components/appearance/AppearancePreview';
import { useAppearanceValue, type AppearanceFormValues } from '@/features/store-settings/hooks/useAppearanceValue';
import { db } from '@/mocks/db';
import { server } from '@/mocks/server';
import { toStoreSettings } from '@/mocks/storeSettingsHandlers';
import { StorefrontRoot } from '@/features/storefront/components/StorefrontRoot';
import { StorefrontHome } from '@/features/storefront/pages/StorefrontHome';
import {
  DEFAULT_APPEARANCE,
  STORE_PREVIEW_READY,
  STORE_PREVIEW_UPDATE,
  createAppearanceForTemplate,
  fromLegacyAppearance,
  type StoreAppearance,
} from '@/shared/storefront-theme';
import { TestDataRouter } from './TestDataRouter';
import { expectDefined } from './expectDefined';

vi.mock('@/shared/session', () => ({
  useSession: () => ({
    user: { id: 'usr_1', email: 'a@b.co', fullName: 'Ana', role: 'owner', tenantId: 'tenant_1' },
    isAuthenticated: true,
  }),
}));

const IMAGE = {
  url: 'https://cdn.ejemplo.co/hero.webp',
  alt: 'Portada de prueba',
  width: 1600,
  height: 900,
  focalX: 0.5,
  focalY: 0.5,
};

const STORE_CONFIG: components['schemas']['StoreConfig'] = {
  businessName: 'Tienda Moda Demo',
  currency: 'COP',
  policies: {
    terms: 'Términos de prueba.',
    privacy: 'Privacidad de prueba.',
    shipping: 'Envíos en 2 a 5 días.',
    returns: 'Devoluciones en 30 días.',
    warranty: 'Garantía de 90 días.',
    rightOfWithdrawal: 'Retracto según la ley.',
    paymentReversal: 'Reversión del pago.',
    pqr: 'PQR de prueba.',
  },
  policiesVersion: 1,
  policiesUpdatedAt: '2026-11-05T15:00:00Z',
  legalData: {
    companyName: 'Tienda Moda S.A.S.',
    nit: '900.123.456-7',
    address: 'Calle 100 # 15-20, Bogotá',
    phone: '+576013000000',
    supportEmail: 'soporte@tiendamoda.co',
  },
  pqrChannelUrl: 'https://tiendamoda.co/pqr',
  termsUrl: 'https://tiendamoda.co/terminos',
  privacyUrl: 'https://tiendamoda.co/privacidad',
  assistant: { enabled: false },
  appearance: DEFAULT_APPEARANCE,
};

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

const renderEditor = () => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <TestDataRouter initialEntries={['/store-settings/apariencia']}>
        <AppearanceEditorPage />
      </TestDataRouter>
    </QueryClientProvider>,
  );
};

const SLOW = { timeout: 15000 };

const openTask = async (name: RegExp) => {
  const done = screen.queryByRole('button', { name: /^listo$/i });
  if (done) fireEvent.click(done);
  fireEvent.click(await screen.findByRole('button', { name }));
};

const homeSectionTitle = (appearance: StoreAppearance, sectionId: string): unknown =>
  appearance.document?.templates.home?.sections[sectionId]?.settings.title;

const publishConfig = (appearance: StoreAppearance) => {
  server.use(
    http.get('/api/v1/store/config', () => HttpResponse.json({ ...STORE_CONFIG, appearance })),
    http.get('/api/v1/store/categories', () =>
      HttpResponse.json({ items: [{ id: 'cat_1', name: 'Chaquetas', slug: 'chaquetas', count: 12 }], nextCursor: null }),
    ),
    http.get('/api/v1/store/products', () =>
      HttpResponse.json({ items: [], nextCursor: null, facets: [], priceRange: { minCop: 0, maxCop: 0 } }),
    ),
  );
};

const renderStore = () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <StorefrontRoot>
          <StorefrontHome />
        </StorefrontRoot>
      </MemoryRouter>
    </QueryClientProvider>,
  );
};

/** Envuelve la vista previa en un formulario real: el editor le entrega el mismo `appearance` que edita. */
const PreviewHarness: React.FC<{ appearance: StoreAppearance }> = ({ appearance }) => {
  const form = useForm<AppearanceFormValues>({ defaultValues: { appearance } });
  const { appearance: current } = useAppearanceValue(form);
  return (
    <>
      <AppearancePreview form={form} settings={{ ...toStoreSettings(), publicUrl: '', slug: '' }} />
      <p data-testid="preview-document-title">
        {String(current.document?.templates.home?.sections.hero_1?.settings.title ?? '')}
      </p>
    </>
  );
};

describe('Integración OS 2.0: borrador, vista previa y publicación', () => {
  beforeEach(() => {
    db.reset();
    db.appearanceTourCompleted = true;
    stubDesktop();
    URL.createObjectURL = vi.fn(() => 'blob:vista-previa');
    URL.revokeObjectURL = vi.fn();
  });
  afterEach(() => vi.restoreAllMocks());

  it('edita el documento en el borrador sin tocar lo publicado y lo promueve al publicar', async () => {
    const publishedBefore = JSON.stringify(db.storeSettings.publishedAppearance.document);
    expect(db.storeSettings.appearance.document).toBeDefined();

    renderEditor();
    await openTask(/^secciones del inicio/i);
    fireEvent.click(await screen.findByRole('button', { name: 'Editar Portada' }));

    const title = await screen.findByLabelText(/^título$/i);
    fireEvent.change(title, { target: { value: 'Portada editada en OS 2.0' } });

    fireEvent.click(screen.getByRole('button', { name: /^guardar$/i }));
    await waitFor(
      () => expect(homeSectionTitle(db.storeSettings.appearance, 'hero_1')).toBe('Portada editada en OS 2.0'),
      SLOW,
    );
    expect(JSON.stringify(db.storeSettings.publishedAppearance.document)).toBe(publishedBefore);
    await screen.findByText(/tienes cambios guardados sin publicar/i, undefined, SLOW);

    fireEvent.click(screen.getByRole('button', { name: /^publicar$/i }));
    await waitFor(
      () => expect(homeSectionTitle(db.storeSettings.publishedAppearance, 'hero_1')).toBe('Portada editada en OS 2.0'),
      SLOW,
    );
    expect(db.storeAppearanceVersions[0]?.appearance.document).toBeDefined();
    expect(db.storeAppearanceVersions[0]?.appearance.document?.templates.home?.sections.hero_1?.settings.title).toBe(
      'Portada editada en OS 2.0',
    );
  }, 40000);

  it('la vista previa recibe el documento del formulario, no el del servidor', async () => {
    const appearance = { ...db.storeSettings.appearance, hero: IMAGE };
    const document = appearance.document;
    expect(document).toBeDefined();
    if (document?.templates.home) {
      document.templates.home.sections.hero_1 = {
        ...expectDefined(document.templates.home.sections.hero_1),
        type: 'hero',
        enabled: true,
        settings: { ...document.templates.home.sections.hero_1?.settings, title: 'Título de la vista previa' },
        blocks: document.templates.home.sections.hero_1?.blocks ?? {},
        blockOrder: document.templates.home.sections.hero_1?.blockOrder ?? [],
      };
    }

    const { container } = render(<PreviewHarness appearance={appearance} />);
    expect(screen.getByTestId('preview-document-title')).toHaveTextContent('Título de la vista previa');

    const frame = container.querySelector('iframe');
    if (!frame?.contentWindow) throw new Error('La vista previa no montó el iframe');
    const postMessage = vi.fn();
    frame.contentWindow.postMessage = postMessage;

    act(() => {
      window.dispatchEvent(
        new MessageEvent('message', {
          data: { type: STORE_PREVIEW_READY },
          origin: window.location.origin,
          source: frame.contentWindow,
        }),
      );
    });

    await waitFor(() => expect(postMessage).toHaveBeenCalled(), SLOW);
    expect(postMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        type: STORE_PREVIEW_UPDATE,
        config: expect.objectContaining({
          appearance: expect.objectContaining({
            document: expect.objectContaining({
              templates: expect.objectContaining({
                home: expect.objectContaining({
                  sections: expect.objectContaining({
                    hero_1: expect.objectContaining({
                      settings: expect.objectContaining({ title: 'Título de la vista previa' }),
                    }),
                  }),
                }),
              }),
            }),
          }),
        }),
      }),
      window.location.origin,
    );
  });

  it('la tienda sin documento conserva el camino legado', async () => {
    const legacy: StoreAppearance = {
      ...createAppearanceForTemplate('essential'),
      content: { ...createAppearanceForTemplate('essential').content, heroTitle: 'Titular legado' },
      sections: createAppearanceForTemplate('essential').sections.map((section) =>
        section.key === 'hero' ? { ...section, enabled: true } : section,
      ),
    };
    expect(legacy.document).toBeUndefined();
    publishConfig(legacy);

    renderStore();
    expect(await screen.findByRole('heading', { level: 1, name: 'Titular legado' })).toBeInTheDocument();
  });

  it('una sección desconocida del documento se conserva y no rompe la tienda', async () => {
    const base: StoreAppearance = {
      ...createAppearanceForTemplate('essential'),
      content: { ...createAppearanceForTemplate('essential').content, heroTitle: 'Titular legado' },
    };
    const document = fromLegacyAppearance(base);
    const home = document.templates.home;
    if (!home) throw new Error('La migración no creó la plantilla home');
    home.sections = {
      hero_1: {
        ...expectDefined(home.sections.hero_1),
        settings: { ...home.sections.hero_1?.settings, title: 'Portada desde el documento' },
      },
      future_1: {
        type: 'future_section',
        enabled: true,
        settings: { custom: 'se conserva' },
        blocks: {},
        blockOrder: [],
      },
      future_2: {
        type: 'future_section',
        enabled: true,
        settings: {},
        blocks: {},
        blockOrder: [],
      },
    };
    home.order = ['hero_1', 'future_1', 'future_2'];

    publishConfig({ ...base, document });
    renderStore();

    expect(await screen.findByRole('heading', { level: 1, name: 'Portada desde el documento' })).toBeInTheDocument();
    expect(screen.queryByText('Titular legado')).not.toBeInTheDocument();
    // La sección desconocida sigue en el documento recibido, sin lanzar la página.
    expect(home.sections.future_1?.settings.custom).toBe('se conserva');
  });
});
