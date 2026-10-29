// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { server } from '@/mocks/server';
import { db } from '@/mocks/db';
import { t } from '@/shared/i18n';
import { mapToMoney } from '@/shared/commerce/mappers';
import { firstParagraph } from '@/shared/commerce/policies';
import { ProductDetailPage } from '@/features/storefront/pages/ProductDetailPage';
import { CategoryPage } from '@/features/storefront/pages/CategoryPage';
import { AuthProvider } from '@/features/auth/model/AuthContext';
import { RealtimeProvider } from '@/shared/realtime';
import { ToastProvider } from '@/shared/ui';
import { ProductCard } from '@/shared/ui/commerce/organisms/ProductCard';
import { SortSelect } from '@/shared/ui/commerce/organisms/SortSelect';

const newClient = () => new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } } });

const renderCategory = (slug: string) =>
  render(
    <QueryClientProvider client={newClient()}>
      <MemoryRouter initialEntries={[`/c/${slug}`]}>
        <Routes>
          <Route path="/c/:slug" element={<CategoryPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

const Where = () => <span data-testid="where">{useLocation().pathname}</span>;

describe('Tienda: prioridad media del recorrido', () => {
  beforeEach(() => {
    db.reset();
    localStorage.clear();
  });
  afterEach(() => cleanup());

  it('6. una categoría que no existe muestra «no encontrada», no el catálogo entero', async () => {
    renderCategory('no-existe');
    expect(await screen.findByRole('heading', { level: 1, name: /categoría no encontrada/i })).toBeInTheDocument();
    expect(screen.queryByText(/productos encontrados/i)).toBeNull();
  });

  it('6b. una categoría que existe sigue mostrando su listado', async () => {
    renderCategory('construccion');
    expect(await screen.findByRole('heading', { level: 1, name: 'Construcción' })).toBeInTheDocument();
  });

  it('7. el selector de orden tiene nombre accesible', () => {
    render(<SortSelect value="popular" onChange={() => undefined} />);
    expect(screen.getByRole('combobox', { name: /ordenar por/i })).toBeInTheDocument();
  });

  it('8. la tienda pública no restaura sesión del panel: sin /auth/refresh y sin pantalla de espera', async () => {
    let refreshCalls = 0;
    server.use(
      http.post('/api/v1/auth/refresh', () => {
        refreshCalls += 1;
        return HttpResponse.json({ code: 'unauthenticated', message: 'x', requestId: 'req_401' }, { status: 401 });
      }),
    );
    render(
      <QueryClientProvider client={newClient()}>
        <MemoryRouter>
          <ToastProvider>
            <RealtimeProvider>
              <AuthProvider restoreSession={false}>
                <span>contenido de la tienda</span>
              </AuthProvider>
            </RealtimeProvider>
          </ToastProvider>
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect(screen.getByText('contenido de la tienda')).toBeInTheDocument();
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(refreshCalls).toBe(0);
  });

  it('9. los textos de cantidad usan singular y plural', () => {
    expect(t('storefront.cart.items_hint_one', { count: 1 })).toBe('Tienes 1 producto en tu bolsa.');
    expect(t('storefront.cart.items_hint_other', { count: 3 })).toBe('Tienes 3 productos en tu bolsa.');
    expect(t('storefront.cart.total_count_one', { count: 1 })).toBe('Total (1 producto)');
    expect(t('auth.cartTotalItems_other', { count: 2 })).toBe('Total en tu carrito (2 productos):');
  });

  it('10. agregar desde la tarjeta un producto con variantes lleva a la ficha en vez de agregar sin elegir', async () => {
    const oso = db.products.find((product) => product.slug === 'oso-peluche-lazo-rojo');
    expect(oso).toBeDefined();
    render(
      <QueryClientProvider client={newClient()}>
        <MemoryRouter initialEntries={['/lista']}>
          <Where />
          <ProductCard
            product={{
              id: oso?.id ?? '',
              name: oso?.name ?? '',
              slug: oso?.slug ?? '',
              priceCop: oso?.priceCop ?? 0,
              price: mapToMoney(oso?.priceCop ?? 0),
              isAvailable: true,
              imageUrl: '',
            }}
          />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: /agregar al carrito/i }));
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent('/p/oso-peluche-lazo-rojo'));
    expect([...db.carts.values()].every((cart) => cart.lines.length === 0)).toBe(true);
  });
});

describe('Tienda: prioridad baja del recorrido', () => {
  beforeEach(() => {
    db.reset();
    localStorage.clear();
  });
  afterEach(() => cleanup());

  it('13. la ficha no repite el plazo de entrega y el punto de disponibilidad no parpadea', async () => {
    const settings = db.storeSettings;
    server.use(
      http.get('/api/v1/store/config', () =>
        HttpResponse.json({
          businessName: 'La Juguetería',
          logoUrl: '',
          currency: 'COP',
          allowedThemeTokens: {},
          policies: settings.policies,
          legalData: settings.legalData,
          pqrChannelUrl: settings.pqrChannelUrl,
          termsUrl: settings.termsUrl,
          privacyUrl: settings.privacyUrl,
          assistant: { enabled: true },
        }),
      ),
    );
    render(
      <QueryClientProvider client={newClient()}>
        <MemoryRouter initialEntries={['/p/torre-aros-arcoiris']}>
          <Routes>
            <Route path="/p/:slug" element={<ProductDetailPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
    await screen.findByRole('heading', { level: 1, name: /torre de aros/i });
    const shipping = firstParagraph(db.storeSettings.policies.shipping);
    await waitFor(() => expect(screen.getAllByText(new RegExp(shipping.slice(0, 30))).length).toBe(1));
    expect(document.querySelector('.animate-pulse')).toBeNull();
  });

  it('15. los datos legales de ejemplo llevan el nombre de la tienda', async () => {
    const res = await fetch('/api/v1/store/config', { headers: { 'x-forwarded-host': 'la-jugueteria.localhost' } });
    const config = (await res.json()) as { legalData: { companyName: string } };
    expect(config.legalData.companyName).toBe('La Juguetería S.A.S.');
  });
});
