import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import type { components } from '@/shared/api';
import { server } from '@/mocks/server';
import { StorefrontRoot } from '@/features/storefront/components/StorefrontRoot';
import { StorefrontHome } from '@/features/storefront/pages/StorefrontHome';
import { DEFAULT_APPEARANCE, createAppearanceForLayout, type StoreAppearance } from '@/shared/storefront-theme';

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
  legalData: { companyName: 'Tienda Moda S.A.S.', nit: '900.123.456-7', address: 'Calle 100 # 15-20, Bogotá', phone: '+576013000000', supportEmail: 'soporte@tiendamoda.co' },
  pqrChannelUrl: 'https://tiendamoda.co/pqr',
  termsUrl: 'https://tiendamoda.co/terminos',
  privacyUrl: 'https://tiendamoda.co/privacidad',
  assistant: { enabled: false },
  appearance: DEFAULT_APPEARANCE,
};

type StoreProductDto = {
  id: string;
  name: string;
  slug: string;
  priceCop: number;
  previousPriceCop: number | null;
  isAvailable: boolean;
  imageUrl: string;
  isBookable?: boolean;
};

const product = (patch: Partial<StoreProductDto> & Pick<StoreProductDto, 'id' | 'name' | 'slug'>): StoreProductDto => ({
  priceCop: 19900000,
  previousPriceCop: null,
  isAvailable: true,
  imageUrl: 'https://cdn.ejemplo.co/producto.jpg',
  ...patch,
});

const monoproduct = (patch: Partial<StoreAppearance> = {}): StoreAppearance => ({ ...createAppearanceForLayout('monoproduct_hero'), ...patch });

const withContent = (patch: Partial<StoreAppearance['content']>): StoreAppearance['content'] => ({ ...monoproduct().content, ...patch });

/** La tienda pública responde con la apariencia de portada de un solo producto y estos productos. */
const publish = (appearance: StoreAppearance, items: StoreProductDto[] | 'error') => {
  server.use(
    http.get('/api/v1/store/config', () => HttpResponse.json({ ...STORE_CONFIG, appearance })),
    http.get('/api/v1/store/categories', () => HttpResponse.json({ items: [], nextCursor: null })),
    http.get('/api/v1/store/products', () =>
      items === 'error'
        ? HttpResponse.json({ code: 'internal', message: 'x', requestId: 'req_tienda_500' }, { status: 500 })
        : HttpResponse.json({ items, nextCursor: null, facets: [], priceRange: { minCop: 0, maxCop: 0 } }),
    ),
  );
};

const renderStore = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } })}>
      <MemoryRouter>
        <StorefrontRoot>
          <StorefrontHome />
        </StorefrontRoot>
      </MemoryRouter>
    </QueryClientProvider>,
  );

describe('Tienda: portada de un solo producto (monoproducto)', { timeout: 30_000 }, () => {
  it('shows one loading status with the final shape and then the featured product as the page title', async () => {
    publish(monoproduct(), [product({ id: 'p1', name: 'Chaqueta de Cuero', slug: 'chaqueta-de-cuero' })]);
    renderStore();

    expect(await screen.findByRole('heading', { level: 1, name: 'Chaqueta de Cuero' })).toBeInTheDocument();
    expect(screen.queryByRole('status', { busy: true })).toBeNull();
    await waitFor(() => expect(document.title).toContain('Chaqueta de Cuero'));
  });

  it('links the image and the button to the product page, and offers to view it', async () => {
    publish(monoproduct(), [product({ id: 'p1', name: 'Chaqueta de Cuero', slug: 'chaqueta-de-cuero' })]);
    renderStore();

    const imageLink = await screen.findByRole('link', { name: /chaqueta de cuero/i });
    expect(imageLink).toHaveAttribute('href', expect.stringContaining('chaqueta-de-cuero'));
    expect(screen.getByRole('link', { name: /ver producto/i })).toHaveAttribute('href', expect.stringContaining('chaqueta-de-cuero'));
  });

  it('offers to reserve instead of viewing when the product is a bookable service', async () => {
    publish(monoproduct(), [product({ id: 'p1', name: 'Clase de cerámica', slug: 'clase-ceramica', isBookable: true })]);
    renderStore();

    expect(await screen.findByRole('link', { name: /reservar/i })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /^ver producto$/i })).toBeNull();
  });

  it('shows the previous price only when it is higher than the current one', async () => {
    publish(monoproduct(), [product({ id: 'p1', name: 'Con rebaja', slug: 'con-rebaja', priceCop: 15000000, previousPriceCop: 24900000 })]);
    const { unmount } = renderStore();
    await screen.findByRole('heading', { level: 1, name: 'Con rebaja' });
    expect(document.body.textContent).toContain('24.900.000');
    unmount();

    publish(monoproduct(), [product({ id: 'p2', name: 'Sin rebaja', slug: 'sin-rebaja', priceCop: 30000000, previousPriceCop: 20000000 })]);
    renderStore();
    await screen.findByRole('heading', { level: 1, name: 'Sin rebaja' });
    expect(document.body.textContent).not.toContain('20.000.000');
  });

  it('features the first available product and marks it out of stock when none is available', async () => {
    publish(monoproduct(), [
      product({ id: 'p1', name: 'Agotado', slug: 'agotado', isAvailable: false }),
      product({ id: 'p2', name: 'Disponible', slug: 'disponible' }),
    ]);
    const { unmount } = renderStore();
    expect(await screen.findByRole('heading', { level: 1, name: 'Disponible' })).toBeInTheDocument();
    unmount();

    publish(monoproduct(), [product({ id: 'p1', name: 'Agotado', slug: 'agotado', isAvailable: false })]);
    renderStore();
    expect(await screen.findByRole('heading', { level: 1, name: 'Agotado' })).toBeInTheDocument();
    expect(screen.getByText(/agotado|sin stock|no disponible/i, { selector: 'span, div, p' })).toBeInTheDocument();
  });

  it('shows the business headline and subtitle when they wrote them', async () => {
    publish(monoproduct({ content: withContent({ heroTitle: 'Lanzamiento', heroSubtitle: 'Hecha a mano en Medellín' }) }), [product({ id: 'p1', name: 'Chaqueta', slug: 'chaqueta' })]);
    renderStore();

    expect(await screen.findByText('Lanzamiento')).toBeInTheDocument();
    expect(screen.getByText('Hecha a mano en Medellín')).toBeInTheDocument();
  });

  it('lists the other products under "Más productos" with a way to see them all', async () => {
    publish(monoproduct(), [
      product({ id: 'p1', name: 'Principal', slug: 'principal' }),
      product({ id: 'p2', name: 'Otro uno', slug: 'otro-uno' }),
    ]);
    renderStore();

    expect(await screen.findByRole('heading', { level: 2, name: 'Más productos' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /ver todos los productos/i })).toBeInTheDocument();
    expect(screen.getByText('Otro uno')).toBeInTheDocument();
  });

  it('hides "Más productos" when there is only one product', async () => {
    publish(monoproduct(), [product({ id: 'p1', name: 'Único', slug: 'unico' })]);
    renderStore();

    await screen.findByRole('heading', { level: 1, name: 'Único' });
    expect(screen.queryByRole('heading', { level: 2, name: 'Más productos' })).toBeNull();
  });

  it('shows the story only when the business wrote it', async () => {
    publish(monoproduct({ content: withContent({ storyBody: 'Empezamos en un taller pequeño.', storyTitle: 'Nuestro origen' }) }), [product({ id: 'p1', name: 'Chaqueta', slug: 'chaqueta' })]);
    renderStore();

    expect(await screen.findByText('Empezamos en un taller pequeño.')).toBeInTheDocument();
    expect(screen.getByText('Nuestro origen')).toBeInTheDocument();
  });

  it('shows an empty state with a way to explore when the catalog has no products', async () => {
    publish(monoproduct(), []);
    renderStore();

    expect(await screen.findByText(/no hay productos en el catálogo/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /explorar categorías/i })).toBeInTheDocument();
  });

  it('shows the error with a retry that recovers when the server answers again', async () => {
    publish(monoproduct(), 'error');
    renderStore();

    expect(await screen.findByText(/no pudimos cargar el catálogo/i)).toBeInTheDocument();
    publish(monoproduct(), [product({ id: 'p1', name: 'Recuperado', slug: 'recuperado' })]);
    fireEvent.click(screen.getByRole('button', { name: /reintentar/i }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Recuperado' })).toBeInTheDocument();
  });
});
