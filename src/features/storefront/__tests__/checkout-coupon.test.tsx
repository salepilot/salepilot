import React from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { db } from '@/mocks/db';
import { MOCK_COUPON_CODES } from '@/mocks/fixtures/coupons';
import { apiClient } from '@/shared/api';
import { roundMoney } from '@/shared/commerce/money';
import { STORE_ROUTE, storePath } from '@/shared/navigation';
import { CheckoutPage } from '../pages/CheckoutPage';
import { OrderConfirmationPage } from '../pages/OrderConfirmationPage';

const renderAt = (path: string) => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path={`/${STORE_ROUTE.checkout}`} element={<CheckoutPage />} />
          <Route path={`/${STORE_ROUTE.order}`} element={<OrderConfirmationPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
};

/** Carrito con cupón aplicado (el cupón vive en el carrito) y checkout creado a partir de él. */
const seedCheckout = async (code: string | null) => {
  const { data: cart } = await apiClient.POST('/store/carts', {});
  const cartId = cart?.id ?? '';
  const productId = db.products.find((product) => product.status === 'active')?.id ?? '';
  const { data: filled } = await apiClient.POST('/store/carts/{id}/items', { params: { path: { id: cartId } }, body: { productId, variantId: null, quantity: 2 } });
  if (code) await apiClient.PUT('/store/carts/{id}/coupon', { params: { path: { id: cartId } }, body: { code } });
  const { data: draft } = await apiClient.POST('/store/checkouts', { body: { cartId } });
  localStorage.setItem('store_cart_id', JSON.stringify({ id: cartId, expiresAt: Date.now() + 60_000 }));
  return { cartId, checkoutId: draft?.id ?? '', gross: filled?.totalCop ?? 0 };
};

const formatCop = (amount: number): string =>
  new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(amount).replace(/\s/g, ' ');

describe('Cupón heredado en el checkout y en el pedido', () => {
  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
    db.reset();
  });

  it('muestra el cupón del carrito como solo lectura, con el descuento, el total y el enlace «Cambiar en el carrito»', async () => {
    const { checkoutId, gross } = await seedCheckout(MOCK_COUPON_CODES.activePercent);
    const discount = roundMoney(gross * 0.1);
    renderAt(storePath.checkout(checkoutId));

    const summary = await screen.findByRole('complementary');
    expect(await within(summary).findByText(/descuento \(cupón BIENVENIDA10\)/i)).toBeInTheDocument();
    expect(within(summary).getByText(/^cupón BIENVENIDA10$/i)).toBeInTheDocument();
    const change = within(summary).getByRole('link', { name: /cambiar en el carrito/i });
    expect(change).toHaveAttribute('href', storePath.cart());
    // Sin campo ni botón para aplicar otro cupón: eso se hace en el carrito.
    expect(screen.queryByRole('button', { name: /¿tienes un cupón\?/i })).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/código del cupón/i)).not.toBeInTheDocument();
    expect(within(summary).getAllByTitle(formatCop(gross - discount)).length).toBeGreaterThan(0);
  });

  it('sin cupón en el carrito no muestra línea de descuento ni enlace', async () => {
    const { checkoutId } = await seedCheckout(null);
    renderAt(storePath.checkout(checkoutId));
    const summary = await screen.findByRole('complementary');
    expect(within(summary).queryByText(/descuento/i)).not.toBeInTheDocument();
    expect(within(summary).queryByRole('link', { name: /cambiar en el carrito/i })).not.toBeInTheDocument();
  });

  it('el pedido confirmado muestra el descuento y el código del cupón heredado', async () => {
    const { cartId, checkoutId, gross } = await seedCheckout(MOCK_COUPON_CODES.activePercent);
    await apiClient.PATCH('/store/checkouts/{id}', {
      params: { path: { id: checkoutId } },
      body: {
        contact: { fullName: 'María Torres', email: 'maria@correo.com', phone: '3001234567' },
        shippingAddress: { addressLine: 'Calle 100 # 15-20', city: 'Bogotá D.C.', department: 'Bogotá D.C.' },
        deliveryOptionId: 'del_standard',
        paymentMethodKind: 'cash_on_delivery',
        acceptTerms: true,
        acceptDataProcessing: true,
      },
    });
    const { data } = await apiClient.POST('/store/checkouts/{id}/complete', {
      params: { path: { id: checkoutId }, header: { 'Idempotency-Key': 'idem-coupon-ui-1' } },
    });
    const discount = roundMoney(gross * 0.1);
    expect(data?.order.discountCop).toBe(discount);
    expect(db.carts.get(cartId)?.couponCode ?? null).toBeNull();
    renderAt(storePath.order(data?.order.id ?? ''));
    expect(await screen.findByText(/descuento \(cupón BIENVENIDA10\)/i)).toBeInTheDocument();
  });
});
