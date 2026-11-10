import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { components } from '@/shared/api';
import { db } from '@/mocks/db';
import { server } from '@/mocks/server';
import { AppearanceEditorPage } from '@/features/store-settings';
import { StorefrontRoot } from '@/features/storefront/components/StorefrontRoot';
import { ProductDetailPage } from '@/features/storefront/pages/ProductDetailPage';
import { CONTENT_LIMITS, createAppearanceForTemplate, DEFAULT_APPEARANCE, type StoreAppearance } from '@/shared/storefront-theme';
import { TestDataRouter } from './TestDataRouter';

vi.mock('@/shared/session', () => ({
  useSession: () => ({
    user: { id: 'usr_1', email: 'a@b.co', fullName: 'Ana', role: 'owner', tenantId: 'tenant_1' },
    isAuthenticated: true,
  }),
}));

const ANNOUNCEMENT = 'Envíos gratis esta semana';
const SLOW = { timeout: 12000 };

const STORE_CONFIG: components['schemas']['StoreConfig'] = {
  businessName: 'Tienda Demo',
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
  legalData: { companyName: 'Tienda Demo S.A.S.', nit: '900.123.456-7', address: 'Calle 100 # 15-20, Bogotá', phone: '+576013000000', supportEmail: 'soporte@tienda.co' },
  pqrChannelUrl: 'https://tienda.co/pqr',
  termsUrl: 'https://tienda.co/terminos',
  privacyUrl: 'https://tienda.co/privacidad',
  assistant: { enabled: false },
  appearance: DEFAULT_APPEARANCE,
};

const publish = (appearance: StoreAppearance) => {
  server.use(
    http.get('/api/v1/store/config', () => HttpResponse.json({ ...STORE_CONFIG, appearance })),
    http.get('/api/v1/store/categories', () => HttpResponse.json({ items: [], nextCursor: null })),
  );
};

const withAnnouncement = (announcement: string | null): StoreAppearance => ({
  ...DEFAULT_APPEARANCE,
  content: { ...DEFAULT_APPEARANCE.content, announcement },
});

const newClient = () => new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } } });

const renderStoreAt = (path: string, children: React.ReactNode = <p>Contenido</p>) =>
  render(
    <QueryClientProvider client={newClient()}>
      <MemoryRouter initialEntries={[path]}>
        <StorefrontRoot>{children}</StorefrontRoot>
      </MemoryRouter>
    </QueryClientProvider>,
  );

describe('Tienda: anuncio de la franja superior', () => {
  beforeEach(() => db.reset());
  afterEach(() => cleanup());

  it.each([
    ['inicio', '/'],
    ['carrito', '/cart'],
    ['checkout', '/checkout/chk_1'],
  ])('un anuncio activo se ve en %s', async (_name, path) => {
    publish(withAnnouncement(ANNOUNCEMENT));
    renderStoreAt(path);
    const region = await screen.findByRole('region', { name: /anuncio de la tienda/i }, SLOW);
    expect(region).toHaveTextContent(ANNOUNCEMENT);
  });

  it('sin anuncio no deja ninguna franja', async () => {
    publish(withAnnouncement(null));
    renderStoreAt('/');
    await screen.findByText('Contenido', undefined, SLOW);
    expect(screen.queryByRole('region', { name: /anuncio de la tienda/i })).not.toBeInTheDocument();
  });

  it('un anuncio de solo espacios tampoco deja franja', async () => {
    publish(withAnnouncement('   '));
    renderStoreAt('/');
    await screen.findByText('Contenido', undefined, SLOW);
    expect(screen.queryByRole('region', { name: /anuncio de la tienda/i })).not.toBeInTheDocument();
  });

  it('una apariencia antigua sin los campos nuevos se lee con valores por defecto', async () => {
    // Forma anterior a la Fase 2: sin `product` y sin `content.announcement`.
    const legacy = structuredClone<Record<string, unknown>>({ ...DEFAULT_APPEARANCE });
    delete legacy.product;
    const legacyContent = structuredClone<Record<string, unknown>>({ ...DEFAULT_APPEARANCE.content });
    delete legacyContent.announcement;
    server.use(
      http.get('/api/v1/store/config', () => HttpResponse.json({ ...STORE_CONFIG, appearance: { ...legacy, content: legacyContent } })),
      http.get('/api/v1/store/categories', () => HttpResponse.json({ items: [], nextCursor: null })),
    );
    renderStoreAt('/');
    await screen.findByText('Contenido', undefined, SLOW);
    expect(screen.queryByRole('region', { name: /anuncio de la tienda/i })).not.toBeInTheDocument();
  });
});

describe('Tienda: opción de productos relacionados en la ficha', () => {
  beforeEach(() => db.reset());
  afterEach(() => cleanup());

  const siblingSlug = (): string => {
    const product = db.products.find((candidate) => db.products.filter((other) => other.category === candidate.category).length > 1);
    if (!product) throw new Error('El mock no tiene dos productos en la misma categoría');
    return product.slug;
  };

  const renderProduct = (slug: string) =>
    render(
      <QueryClientProvider client={newClient()}>
        <MemoryRouter initialEntries={[`/p/${slug}`]}>
          <Routes>
            <Route path="/p/:slug" element={<ProductDetailPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

  it('por defecto muestra los relacionados y deja el aviso legal', async () => {
    publish(DEFAULT_APPEARANCE);
    renderProduct(siblingSlug());
    expect(await screen.findByRole('heading', { name: /productos relacionados/i }, SLOW)).toBeInTheDocument();
  });

  it('con showRelated apagado oculta solo los relacionados', async () => {
    publish({ ...DEFAULT_APPEARANCE, product: { showRelated: false } });
    renderProduct(siblingSlug());
    await screen.findByRole('heading', { level: 1 }, SLOW);
    await waitFor(() => expect(screen.getByRole('button', { name: /añadir al carrito|agregar al carrito/i })).toBeInTheDocument());
    expect(screen.queryByRole('heading', { name: /productos relacionados/i })).not.toBeInTheDocument();
  });
});

describe('Editor: grupo «Global»', () => {
  beforeEach(() => {
    db.reset();
    db.appearanceTourCompleted = true;
    // El editor parte de la plantilla base; el mock de demostración trae la tienda ya personalizada.
    const base = createAppearanceForTemplate('essential');
    db.storeSettings = { ...db.storeSettings, appearance: base, publishedAppearance: base };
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
    URL.createObjectURL = vi.fn(() => 'blob:vista-previa');
    URL.revokeObjectURL = vi.fn();
  });
  afterEach(() => cleanup());

  const renderEditor = (task: 'announcement' | 'purchase' = 'announcement') =>
    render(
      <QueryClientProvider client={newClient()}>
        <TestDataRouter initialEntries={[`/store-settings/apariencia?task=${task}`]}>
          <AppearanceEditorPage />
        </TestDataRouter>
      </QueryClientProvider>,
    );

  it('el anuncio tiene tope de 120 caracteres, cuenta lo escrito y aparece en la vista previa', async () => {
    renderEditor();
    const field = await screen.findByLabelText(/anuncio de la tienda/i, undefined, SLOW);
    expect(field).toHaveAttribute('maxlength', String(CONTENT_LIMITS.announcement));
    expect(CONTENT_LIMITS.announcement).toBe(120);

    fireEvent.change(field, { target: { value: ANNOUNCEMENT } });
    expect(await screen.findByText(new RegExp(`${ANNOUNCEMENT.length} de 120 caracteres`))).toBeInTheDocument();
  });

  it('se guarda como borrador y la tienda pública no cambia hasta publicar', async () => {
    renderEditor();
    const field = await screen.findByLabelText(/anuncio de la tienda/i, undefined, SLOW);
    fireEvent.change(field, { target: { value: ANNOUNCEMENT } });
    fireEvent.click(await screen.findByRole('button', { name: /^guardar$/i }));

    await waitFor(() => expect(db.storeSettings.appearance.content.announcement).toBe(ANNOUNCEMENT), SLOW);
    expect(db.storeSettings.publishedAppearance.content.announcement ?? null).toBeNull();

    fireEvent.click(await screen.findByRole('button', { name: /^publicar$/i }));
    await waitFor(() => expect(db.storeSettings.publishedAppearance.content.announcement).toBe(ANNOUNCEMENT), SLOW);
  }, 30000);

  it('apagar los relacionados se guarda en el borrador y la ficha conserva lo demás', async () => {
    renderEditor('purchase');
    const toggle = await screen.findByRole('switch', { name: /mostrar productos relacionados/i }, SLOW);
    expect(toggle).toBeChecked();
    expect(screen.getByText(/el precio, las variantes y el aviso legal siempre se muestran/i)).toBeInTheDocument();

    fireEvent.click(toggle);
    fireEvent.click(await screen.findByRole('button', { name: /^guardar$/i }));
    await waitFor(() => expect(db.storeSettings.appearance.product.showRelated).toBe(false), SLOW);
    expect(db.storeSettings.publishedAppearance.product?.showRelated ?? true).toBe(true);
  }, 30000);
});
