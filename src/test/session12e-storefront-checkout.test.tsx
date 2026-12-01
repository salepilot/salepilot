import React from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, renderHook, within } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { server } from '@/mocks/server';
import { db } from '@/mocks/db';
import { apiClient } from '@/shared/api';
import { CheckoutPage } from '@/features/storefront/pages/CheckoutPage';
import { OrderConfirmationPage } from '@/features/storefront/pages/OrderConfirmationPage';
import { CheckoutResultPage } from '@/features/storefront/pages/CheckoutResultPage';
import { LegalPolicyPage } from '@/features/storefront/pages/LegalPolicyPage';
import { LegalPoliciesPage } from '@/features/storefront/pages/LegalPoliciesPage';
import { StoreFooter } from '@/shared/ui/commerce/organisms/StoreFooter';
import { DEFAULT_APPEARANCE } from '@/shared/storefront-theme';
import { clearIdempotencyKey, useIdempotencyKey } from '@/features/storefront/hooks/useIdempotencyKey';

const renderWithProviders = (ui: React.ReactElement, path: string, routePath: string) => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path={routePath} element={ui} />
          <Route path="/order/:id" element={<OrderConfirmationPage />} />
          <Route path="/cart" element={<div>Pantalla del carrito</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
};

/** Crea carrito con 2 unidades del primer producto y un borrador de checkout, como lo haría la tienda. */
const seedCheckout = async () => {
  const { data: cart } = await apiClient.POST('/store/carts', {});
  const cartId = cart?.id ?? '';
  const productId = db.products.find((product) => product.status === 'active')?.id ?? '';
  await apiClient.POST('/store/carts/{id}/items', {
    params: { path: { id: cartId } },
    body: { productId, variantId: null, quantity: 2 },
  });
  const { data: draft } = await apiClient.POST('/store/checkouts', { body: { cartId } });
  localStorage.setItem('store_cart_id', JSON.stringify({ id: cartId, expiresAt: Date.now() + 60_000 }));
  return { cartId, checkoutId: draft?.id ?? '' };
};

describe('Feature: Storefront Checkout & Confirmation', () => {
  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
  });

  describe('useIdempotencyKey', () => {
    it('generates a key per checkout, reuses it while valid and drops it when cleared', () => {
      const { result } = renderHook(() => useIdempotencyKey('chk_test_123'));
      const key1 = result.current;
      expect(key1).toBeTruthy();
      expect(sessionStorage.getItem('idempotency-key-chk_test_123')).toBe(key1);

      const { result: again } = renderHook(() => useIdempotencyKey('chk_test_123'));
      expect(again.current).toBe(key1);

      clearIdempotencyKey('chk_test_123');
      expect(sessionStorage.getItem('idempotency-key-chk_test_123')).toBeNull();
    });

    it('issues a new key once the stored one has expired', () => {
      sessionStorage.setItem('idempotency-key-chk_old', 'stale-key');
      sessionStorage.setItem('idempotency-key-chk_old:expires', String(Date.now() - 1));
      const { result } = renderHook(() => useIdempotencyKey('chk_old'));
      expect(result.current).not.toBe('stale-key');
    });
  });

  describe('Pages: CheckoutPage', () => {
    // El host de las pruebas no es una tienda del mock: sin los datos del vendedor no se puede confirmar la compra.
    beforeEach(() => {
      server.use(
        http.get('/api/v1/store/config', () =>
          HttpResponse.json({
            businessName: 'Tienda Demo',
            currency: 'COP',
            policies: {},
            policiesVersion: db.storeSettings.policiesVersion,
            legalData: { companyName: 'Demo S.A.S.', nit: '900.111.222-3', address: 'Calle 1 # 2-3', phone: '+57 300 111 2233', supportEmail: 'ayuda@demo.co' },
            pqrChannelUrl: '',
            termsUrl: '',
            privacyUrl: '',
            assistant: { enabled: false },
          }),
        ),
      );
    });

    it('does not allow confirming without the seller data, and shows how to retry', async () => {
      server.use(http.get('/api/v1/store/config', () => HttpResponse.json({ code: 'internal', message: 'x', requestId: 'req_config_1' }, { status: 500 })));
      const { checkoutId } = await seedCheckout();
      renderWithProviders(<CheckoutPage />, `/checkout/${checkoutId}`, '/checkout/:id');

      expect(await screen.findByText(/req_config_1/)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /realizar pedido/i })).toBeDisabled();
    });

    it('shows summary with taxes, delivery ETA before paying, no preselected options and validates the form', async () => {
      const { checkoutId } = await seedCheckout();
      renderWithProviders(<CheckoutPage />, `/checkout/${checkoutId}`, '/checkout/:id');

      expect(await screen.findByRole('heading', { level: 1, name: /finalizar compra/i })).toBeInTheDocument();

      // Resumen con IVA incluido y envío pendiente
      const summary = await screen.findByRole('complementary');
      expect(within(summary).getByText(/IVA incluido en el precio/i)).toBeInTheDocument();
      expect(within(summary).getByText(/elige un método de envío/i)).toBeInTheDocument();

      // Plazo y costo de entrega visibles antes de pagar, sin opción preseleccionada
      const standard = await screen.findByRole('radio', { name: /envío nacional por transportadora/i });
      expect(screen.getByText(/3 a 5 días hábiles/)).toBeInTheDocument();
      expect(standard).not.toBeChecked();
      expect(await screen.findByRole('radio', { name: /pago contra entrega/i })).not.toBeChecked();
      expect(screen.getByRole('checkbox', { name: /acepto los términos/i })).not.toBeChecked();
      expect(screen.getByRole('checkbox', { name: /autorizo el tratamiento de mis datos/i })).not.toBeChecked();

      // Enviar vacío muestra el resumen de errores en español
      fireEvent.click(screen.getByRole('button', { name: /realizar pedido/i }));
      const errorSummary = await screen.findByText(/corrige estos campos/i);
      expect(errorSummary).toBeInTheDocument();
      expect(screen.getAllByRole('alert').length).toBeGreaterThan(0);
      expect(screen.getAllByText(/escribe tu nombre completo/i).length).toBeGreaterThan(0);
    });

    it('keeps focus in the field being corrected instead of jumping back to the error summary', async () => {
      const { checkoutId } = await seedCheckout();
      renderWithProviders(<CheckoutPage />, `/checkout/${checkoutId}`, '/checkout/:id');

      fireEvent.click(await screen.findByRole('button', { name: /realizar pedido/i }));
      const summary = await screen.findByRole('alert', { name: /corrige estos campos/i });
      await waitFor(() => expect(summary).toHaveFocus());

      const fullName = screen.getByLabelText(/nombre completo/i);
      fullName.focus();
      fireEvent.change(fullName, { target: { value: 'María Torres' } });

      await waitFor(() => expect(screen.queryAllByText(/escribe tu nombre completo/i)).toHaveLength(0));
      expect(fullName).toHaveFocus();
    });

    it('completes a purchase end to end with a server-calculated total and lands on the confirmation', async () => {
      const { checkoutId, cartId } = await seedCheckout();
      const cartTotal = db.carts.get(cartId)?.totalCop ?? 0;
      renderWithProviders(<CheckoutPage />, `/checkout/${checkoutId}`, '/checkout/:id');

      fireEvent.change(await screen.findByLabelText(/nombre completo/i), { target: { value: 'María Torres' } });
      fireEvent.change(screen.getByLabelText(/correo electrónico/i), { target: { value: 'maria@correo.com' } });
      fireEvent.change(screen.getByLabelText(/teléfono celular/i), { target: { value: '3001234567' } });
      fireEvent.change(screen.getByLabelText(/^dirección/i, { selector: 'input' }), { target: { value: 'Calle 100 # 15-20' } });
      fireEvent.change(screen.getByLabelText(/departamento/i), { target: { value: 'Bogotá D.C.' } });
      await waitFor(() => expect(screen.getByLabelText(/municipio/i)).not.toBeDisabled());
      fireEvent.change(screen.getByLabelText(/municipio/i), { target: { value: 'Bogotá D.C.' } });

      fireEvent.click(await screen.findByRole('radio', { name: /envío nacional por transportadora/i }));
      fireEvent.click(await screen.findByRole('radio', { name: /pago contra entrega/i }));
      fireEvent.click(screen.getByRole('checkbox', { name: /acepto los términos/i }));
      fireEvent.click(screen.getByRole('checkbox', { name: /autorizo el tratamiento de mis datos/i }));

      // El total que se muestra es el que calcula el servidor: productos + envío elegido
      const expectedTotal = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(cartTotal + 12000).replace(/\s/g, ' ');
      await waitFor(() => {
        const summary = screen.getByRole('complementary');
        // MoneyText aísla el símbolo y la cifra; el valor exacto vive en el title.
        expect(within(summary).getAllByTitle(expectedTotal).length).toBeGreaterThan(0);
      });

      fireEvent.click(screen.getByRole('button', { name: /realizar pedido/i }));

      expect(await screen.findByRole('heading', { level: 1, name: /gracias por tu compra/i })).toBeInTheDocument();
      expect(screen.getByText(/pedido #PED-/i)).toBeInTheDocument();
      expect(screen.getByText(/pagas contra entrega/i)).toBeInTheDocument();
      // La clave de idempotencia se descarta al completar
      expect(sessionStorage.getItem(`idempotency-key-${checkoutId}`)).toBeNull();
    });

    it('explains a stock conflict in plain Spanish with the request id and a way back to the cart', async () => {
      const { checkoutId } = await seedCheckout();
      server.use(
        http.post('/api/v1/store/checkouts/:id/complete', () =>
          HttpResponse.json({ code: 'stock_exhausted', message: 'sin stock', requestId: 'req_stock_77' }, { status: 409 }),
        ),
      );
      renderWithProviders(<CheckoutPage />, `/checkout/${checkoutId}`, '/checkout/:id');

      fireEvent.change(await screen.findByLabelText(/nombre completo/i), { target: { value: 'María Torres' } });
      fireEvent.change(screen.getByLabelText(/correo electrónico/i), { target: { value: 'maria@correo.com' } });
      fireEvent.change(screen.getByLabelText(/teléfono celular/i), { target: { value: '3001234567' } });
      fireEvent.change(screen.getByLabelText(/^dirección/i, { selector: 'input' }), { target: { value: 'Calle 100 # 15-20' } });
      fireEvent.change(screen.getByLabelText(/departamento/i), { target: { value: 'Bogotá D.C.' } });
      await waitFor(() => expect(screen.getByLabelText(/municipio/i)).not.toBeDisabled());
      fireEvent.change(screen.getByLabelText(/municipio/i), { target: { value: 'Bogotá D.C.' } });
      fireEvent.click(await screen.findByRole('radio', { name: /envío nacional por transportadora/i }));
      fireEvent.click(await screen.findByRole('radio', { name: /pago contra entrega/i }));
      fireEvent.click(screen.getByRole('checkbox', { name: /acepto los términos/i }));
      fireEvent.click(screen.getByRole('checkbox', { name: /autorizo el tratamiento de mis datos/i }));
      // Solo se puede confirmar con el total vigente del servidor.
      await waitFor(() => expect(screen.getByRole('button', { name: /realizar pedido/i })).toBeEnabled());
      fireEvent.click(screen.getByRole('button', { name: /realizar pedido/i }));

      expect(await screen.findByText(/uno de los productos se agotó/i)).toBeInTheDocument();
      expect(screen.getByText(/req_stock_77/)).toBeInTheDocument();
      fireEvent.click(screen.getByRole('link', { name: /volver al carrito/i }));
      expect(await screen.findByText('Pantalla del carrito')).toBeInTheDocument();
    });

    it('does not allow confirming while the server total is missing, and lets the person retry', async () => {
      const { checkoutId } = await seedCheckout();
      server.use(
        http.patch('/api/v1/store/checkouts/:id', () => HttpResponse.json({ code: 'internal', message: 'x', requestId: 'req_total_1' }, { status: 500 })),
      );
      renderWithProviders(<CheckoutPage />, `/checkout/${checkoutId}`, '/checkout/:id');

      fireEvent.click(await screen.findByRole('radio', { name: /envío nacional por transportadora/i }));

      expect(await screen.findByText(/no pudimos calcular el total/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /realizar pedido/i })).toBeDisabled();

      server.resetHandlers();
      fireEvent.click(screen.getByRole('button', { name: /reintentar/i }));
      await waitFor(() => expect(screen.getByRole('button', { name: /realizar pedido/i })).toBeEnabled());
    });

    it('still tells the person the order exists when its detail session cannot be opened', async () => {
      const { checkoutId } = await seedCheckout();
      server.use(http.post('/api/v1/store/orders/:id/access-sessions', () => HttpResponse.error()));
      renderWithProviders(<CheckoutPage />, `/checkout/${checkoutId}`, '/checkout/:id');

      fireEvent.change(await screen.findByLabelText(/nombre completo/i), { target: { value: 'María Torres' } });
      fireEvent.change(screen.getByLabelText(/correo electrónico/i), { target: { value: 'maria@correo.com' } });
      fireEvent.change(screen.getByLabelText(/teléfono celular/i), { target: { value: '3001234567' } });
      fireEvent.change(screen.getByLabelText(/^dirección/i, { selector: 'input' }), { target: { value: 'Calle 100 # 15-20' } });
      fireEvent.change(screen.getByLabelText(/departamento/i), { target: { value: 'Bogotá D.C.' } });
      await waitFor(() => expect(screen.getByLabelText(/municipio/i)).not.toBeDisabled());
      fireEvent.change(screen.getByLabelText(/municipio/i), { target: { value: 'Bogotá D.C.' } });
      fireEvent.click(await screen.findByRole('radio', { name: /envío nacional por transportadora/i }));
      fireEvent.click(await screen.findByRole('radio', { name: /pago contra entrega/i }));
      fireEvent.click(screen.getByRole('checkbox', { name: /acepto los términos/i }));
      fireEvent.click(screen.getByRole('checkbox', { name: /autorizo el tratamiento de mis datos/i }));
      await waitFor(() => expect(screen.getByRole('button', { name: /realizar pedido/i })).toBeEnabled());
      fireEvent.click(screen.getByRole('button', { name: /realizar pedido/i }));

      expect(await screen.findByRole('heading', { level: 1, name: /tu pedido quedó registrado/i })).toBeInTheDocument();
      expect(screen.getByText(/pedido #PED-/i)).toBeInTheDocument();
    });

    it('the municipality is chosen from the selected department: disabled before, filtered after', async () => {
      const { checkoutId } = await seedCheckout();
      renderWithProviders(<CheckoutPage />, `/checkout/${checkoutId}`, '/checkout/:id');

      const city = await screen.findByLabelText(/municipio/i);
      expect(city).toBeDisabled();
      expect(within(city).getByRole('option', { name: /primero elige el departamento/i })).toBeInTheDocument();

      fireEvent.change(screen.getByLabelText(/departamento/i), { target: { value: 'Antioquia' } });
      await waitFor(() => expect(screen.getByLabelText(/municipio/i)).not.toBeDisabled());
      const antioquia = screen.getByLabelText(/municipio/i);
      expect(within(antioquia).getByRole('option', { name: 'Medellín' })).toBeInTheDocument();
      expect(within(antioquia).queryByRole('option', { name: 'Santiago de Cali' })).toBeNull();

      fireEvent.change(screen.getByLabelText(/departamento/i), { target: { value: 'Valle del Cauca' } });
      await waitFor(() => expect(within(screen.getByLabelText(/municipio/i)).getByRole('option', { name: 'Santiago de Cali' })).toBeInTheDocument());
      expect(within(screen.getByLabelText(/municipio/i)).queryByRole('option', { name: 'Medellín' })).toBeNull();
    });

    it('changing the department clears the municipality so a mismatched pair cannot be sent', async () => {
      const { checkoutId } = await seedCheckout();
      renderWithProviders(<CheckoutPage />, `/checkout/${checkoutId}`, '/checkout/:id');

      fireEvent.change(await screen.findByLabelText(/departamento/i), { target: { value: 'Antioquia' } });
      await waitFor(() => expect(screen.getByLabelText(/municipio/i)).not.toBeDisabled());
      fireEvent.change(screen.getByLabelText(/municipio/i), { target: { value: 'Medellín' } });
      expect(screen.getByLabelText(/municipio/i)).toHaveValue('Medellín');

      fireEvent.change(screen.getByLabelText(/departamento/i), { target: { value: 'Valle del Cauca' } });
      await waitFor(() => expect(screen.getByLabelText(/municipio/i)).toHaveValue(''));
    });

    it('asks for the municipality when it is missing', async () => {
      const { checkoutId } = await seedCheckout();
      renderWithProviders(<CheckoutPage />, `/checkout/${checkoutId}`, '/checkout/:id');

      await screen.findByLabelText(/municipio/i);
      fireEvent.click(screen.getByRole('button', { name: /realizar pedido/i }));
      expect((await screen.findAllByText(/selecciona el municipio/i)).length).toBeGreaterThan(0);
    });

    it('shows an empty state when the cart has no products', async () => {
      renderWithProviders(<CheckoutPage />, '/checkout/chk_unknown', '/checkout/:id');
      expect(await screen.findByText(/no hay productos para pagar/i)).toBeInTheDocument();
    });
  });

  describe('Pages: OrderConfirmationPage', () => {
    it('shows an error with retry and request id when the order cannot be loaded', async () => {
      server.use(
        http.get('/api/v1/store/orders/:id', () =>
          HttpResponse.json({ code: 'server_error', message: 'fallo', requestId: 'req_order_9' }, { status: 500 }),
        ),
      );
      renderWithProviders(<OrderConfirmationPage />, '/order/ord_missing', '/order/:id');
      expect(await screen.findByText(/no pudimos cargar tu pedido/i, { selector: 'h1' })).toBeInTheDocument();
      expect(screen.getByText(/req_order_9/)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /reintentar/i })).toBeInTheDocument();
    });
  });

  describe('Pages: CheckoutResultPage', () => {
    it('renders waiting state and navigates if orderId present in URL', async () => {
      server.use(
        http.get('/api/v1/store/orders/:id', ({ params }) =>
          HttpResponse.json({
            id: params.id,
            orderNumber: 'PED-000999',
            contactId: 'con_1',
            contactName: 'Ana',
            contactPhone: '3000000000',
            orderStatus: 'confirmed',
            paymentStatus: 'paid',
            items: [],
            subtotalCop: 0,
            taxAmountCop: 0,
            shippingCostCop: 0,
            totalCop: 0,
            shippingAddress: { addressLine: 'Calle 1', city: 'Bogotá', department: 'Cundinamarca' },
            paymentMethodKind: 'hosted_redirect',
            createdAt: '2026-10-27T10:00:00Z',
          }),
        ),
      );
      const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
      render(
        <QueryClientProvider client={queryClient}>
          <MemoryRouter initialEntries={['/checkout/result?orderId=ord_999']}>
            <Routes>
              <Route path="/checkout/result" element={<CheckoutResultPage />} />
              <Route path="/order/:id" element={<OrderConfirmationPage />} />
            </Routes>
          </MemoryRouter>
        </QueryClientProvider>,
      );
      expect(await screen.findByText(/pedido #PED-000999/i)).toBeInTheDocument();
    });
  });

  describe('Legal information', () => {
    it('footer shows the seller data and legal links coming from the store configuration', async () => {
      server.use(
        http.get('/api/v1/store/config', () =>
          HttpResponse.json({
            businessName: 'Tienda Demo',
            currency: 'COP',
            policies: { shipping: 'Envíos en 3 días.', returns: 'r', warranty: 'w', rightOfWithdrawal: 'Retracto en 5 días hábiles.' },
            legalData: { companyName: 'Demo S.A.S.', nit: '900.111.222-3', address: 'Calle 1 # 2-3', phone: '+57 300 111 2233', supportEmail: 'ayuda@demo.co' },
            pqrChannelUrl: 'https://demo.co/pqr',
            termsUrl: 'https://demo.co/terminos',
            privacyUrl: 'javascript:alert(1)',
            assistant: { enabled: false },
          }),
        ),
      );
      const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
      render(
        <QueryClientProvider client={queryClient}>
          <MemoryRouter>
            <StoreFooter />
          </MemoryRouter>
        </QueryClientProvider>,
      );
      expect(await screen.findByText(/NIT 900\.111\.222-3/)).toBeInTheDocument();
      expect(screen.getByRole('link', { name: /centro legal/i })).toHaveAttribute('href', '/politicas');
      expect(screen.getByRole('link', { name: /radicar una pqr/i })).toHaveAttribute('href', 'https://demo.co/pqr');
      // Los demás documentos viven en el Centro legal: el pie no los repite uno por uno.
      const legalColumn = screen.getByRole('navigation', { name: /legal/i });
      expect(within(legalColumn).queryByRole('link', { name: /derecho de retracto|política de envíos|cambios y devoluciones|garantía|reversión del pago|peticiones, quejas y reclamos/i })).toBeNull();
      // Un enlace con esquema peligroso se descarta
      expect(screen.queryByRole('link', { name: /aviso de privacidad/i })).toBeNull();
    });

    it('legal center lists every document with version and direct links', async () => {
      server.use(
        http.get('/api/v1/store/config', () =>
          HttpResponse.json({
            businessName: 'Tienda Demo',
            currency: 'COP',
            policies: {
              terms: 'Términos completos.',
              privacy: 'Privacidad completa.',
              shipping: 'Envíos en 3 días.',
              returns: 'Devoluciones en 30 días.',
              warranty: 'Garantía de 90 días.',
              rightOfWithdrawal: 'Retracto en 5 días hábiles.',
              paymentReversal: 'Reversión del pago.',
              pqr: 'PQR de la tienda.',
            },
            policiesVersion: 3,
            policiesUpdatedAt: '2026-11-05T15:00:00Z',
            legalData: { companyName: 'Demo S.A.S.', nit: '900.111.222-3', address: 'Calle 1 # 2-3', phone: '+57 300 111 2233', supportEmail: 'ayuda@demo.co' },
            pqrChannelUrl: 'https://demo.co/pqr',
            termsUrl: '',
            privacyUrl: '',
            assistant: { enabled: false },
            appearance: DEFAULT_APPEARANCE,
          }),
        ),
      );
      renderWithProviders(<LegalPoliciesPage />, '/politicas', '/politicas');

      expect(await screen.findByRole('heading', { level: 1, name: /centro legal de la tienda/i })).toBeInTheDocument();
      expect(await screen.findByText(/versión: v3/i)).toBeInTheDocument();
      expect(await screen.findAllByRole('link', { name: /leer documento/i })).toHaveLength(8);
      const firstDocument = screen.getAllByRole('listitem')[0];
      expect(firstDocument).toBeTruthy();
      expect(within(firstDocument as HTMLElement).getByRole('link', { name: /leer documento/i })).toHaveAttribute(
        'href',
        '/politicas/terms',
      );
    });

    it('policy page renders the text provided by the business and never invents one', async () => {
      server.use(
        http.get('/api/v1/store/config', () =>
          HttpResponse.json({
            businessName: 'Tienda Demo',
            currency: 'COP',
            policies: { shipping: 'Envíos en 3 días.', returns: '', warranty: '', rightOfWithdrawal: 'Primer párrafo.\n\nSegundo párrafo.' },
            legalData: { companyName: 'Demo', nit: '1', address: 'x', phone: '1', supportEmail: 'a@b.co' },
            pqrChannelUrl: '',
            termsUrl: '',
            privacyUrl: '',
            assistant: { enabled: false },
          }),
        ),
      );
      const withdrawal = renderWithProviders(<LegalPolicyPage />, '/politicas/withdrawal', '/politicas/:key');
      expect(await screen.findByText('Segundo párrafo.')).toBeInTheDocument();
      expect(screen.getByRole('heading', { level: 1, name: /derecho de retracto/i })).toBeInTheDocument();
      withdrawal.unmount();

      renderWithProviders(<LegalPolicyPage />, '/politicas/returns', '/politicas/:key');
      expect(await screen.findByText(/esta política aún no está publicada/i)).toBeInTheDocument();
    });
  });
});
