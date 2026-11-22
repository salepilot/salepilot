import React from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { db } from '@/mocks/db';
import { MOCK_COUPON_CODES } from '@/mocks/fixtures/coupons';
import { apiClient } from '@/shared/api';
import { roundMoney } from '@/shared/commerce/money';
import { STORE_ROUTE, storePath } from '@/shared/navigation';
import { CartPage } from '../pages/CartPage';

const renderCart = () => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[storePath.cart()]}>
        <Routes>
          <Route path={`/${STORE_ROUTE.cart}`} element={<CartPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
};

const seedCart = async (quantity = 2, priceCop?: number) => {
  if (priceCop !== undefined) {
    const target = db.products.find((product) => product.status === 'active');
    db.products = db.products.map((product) => (product.id === target?.id ? { ...product, priceCop } : product));
  }
  const { data: cart } = await apiClient.POST('/store/carts', {});
  const cartId = cart?.id ?? '';
  const productId = db.products.find((product) => product.status === 'active')?.id ?? '';
  const { data } = await apiClient.POST('/store/carts/{id}/items', {
    params: { path: { id: cartId } },
    body: { productId, variantId: null, quantity },
  });
  localStorage.setItem('store_cart_id', JSON.stringify({ id: cartId, expiresAt: Date.now() + 60_000 }));
  return { cartId, gross: data?.totalCop ?? 0 };
};

const formatCop = (amount: number): string =>
  new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: amount % 1 === 0 ? 0 : 2, minimumFractionDigits: amount % 1 === 0 ? 0 : 2 })
    .format(amount)
    .replace(/\s/g, ' ');

const tryCoupon = async (code: string) => {
  fireEvent.click(await screen.findByRole('button', { name: /¿tienes un cupón\?/i }));
  fireEvent.change(await screen.findByLabelText(/código del cupón/i), { target: { value: code } });
  fireEvent.click(screen.getByRole('button', { name: /^aplicar$/i }));
};

describe('Cupón en el carrito de la tienda', () => {
  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
    db.reset();
  });

  it('no muestra ningún cupón premarcado: solo el botón que lo despliega', async () => {
    await seedCart();
    renderCart();
    expect(await screen.findByRole('button', { name: /¿tienes un cupón\?/i })).toBeInTheDocument();
    expect(screen.queryByLabelText(/código del cupón/i)).not.toBeInTheDocument();
  });

  it('aplica un cupón válido, muestra descuento y total descontado, lleva el foco al estado aplicado y permite quitarlo', async () => {
    const { cartId, gross } = await seedCart();
    const discount = roundMoney(gross * 0.1);
    renderCart();
    await tryCoupon(MOCK_COUPON_CODES.activePercent.toLowerCase());

    const applied = await screen.findByText(/cupón BIENVENIDA10 aplicado/i);
    await waitFor(() => expect(applied).toHaveFocus());
    expect(await screen.findByText(/descuento \(cupón BIENVENIDA10\)/i)).toBeInTheDocument();
    await waitFor(() => expect(screen.getAllByTitle(formatCop(gross - discount)).length).toBeGreaterThan(0));
    expect(db.carts.get(cartId)?.couponCode).toBe('BIENVENIDA10');

    fireEvent.click(screen.getByRole('button', { name: /quitar el cupón BIENVENIDA10/i }));
    const toggle = await screen.findByRole('button', { name: /¿tienes un cupón\?/i });
    await waitFor(() => expect(toggle).toHaveFocus());
    expect(db.carts.get(cartId)?.couponCode).toBeNull();
  });

  it('rechaza un código inexistente con un mensaje en español y role="alert"', async () => {
    await seedCart();
    renderCart();
    await tryCoupon('NOEXISTE');
    expect(await screen.findByRole('alert')).toHaveTextContent(/este código no es válido/i);
  });

  it('informa el mínimo cuando la compra no lo alcanza', async () => {
    const { gross } = await seedCart(1);
    db.coupons = db.coupons.map((coupon) =>
      coupon.code === MOCK_COUPON_CODES.activeFixedWithMinimum ? { ...coupon, minSubtotalCop: gross + 1000 } : coupon,
    );
    renderCart();
    await tryCoupon(MOCK_COUPON_CODES.activeFixedWithMinimum);
    expect(await screen.findByRole('alert')).toHaveTextContent(/aplica a compras desde/i);
  });

  it('avisa en una región de estado cuando quitar un producto deja la compra bajo el mínimo y el servidor quita el cupón', async () => {
    const { cartId } = await seedCart(2, 30000);
    db.coupons = db.coupons.map((coupon) => (coupon.code === MOCK_COUPON_CODES.activeFixedWithMinimum ? { ...coupon, minSubtotalCop: 50000 } : coupon));
    // Una segunda línea barata, para que quitar la primera no vacíe el carrito.
    const other = db.products.find((product) => product.status === 'active' && product.variants.length <= 1 && product.id !== db.carts.get(cartId)?.lines[0]?.productId);
    db.products = db.products.map((product) => (product.id === other?.id ? { ...product, priceCop: 1000 } : product));
    await apiClient.POST('/store/carts/{id}/items', { params: { path: { id: cartId } }, body: { productId: other?.id ?? '', variantId: null, quantity: 1 } });
    renderCart();
    await tryCoupon(MOCK_COUPON_CODES.activeFixedWithMinimum);
    await screen.findByText(/descuento \(cupón MENOS5MIL\)/i);

    // Se quita la primera línea (60.000): queda solo la de 1.000, por debajo del mínimo de 50.000.
    fireEvent.click((await screen.findAllByRole('button', { name: /eliminar .* del carrito/i }))[0] ?? document.body);
    const notice = await screen.findByText(/quitamos el cupón porque tu compra ya no alcanza el mínimo/i);
    expect(notice.closest('[role="status"]')).not.toBeNull();
    expect(db.carts.get(cartId)?.couponCode).toBeNull();
    expect(screen.queryByText(/descuento \(cupón/i)).not.toBeInTheDocument();
  });

  it('con un descuento porcentual con decimales muestra el importe con centésimas y el total cuadra', async () => {
    db.coupons = [
      ...db.coupons,
      {
        id: 'cpn_decimal',
        code: 'DOCEYMEDIO',
        name: '12,5 %',
        kind: 'percent',
        value: 12.5,
        minSubtotalCop: null,
        maxRedemptions: null,
        redemptionsCount: 0,
        startsAt: null,
        endsAt: null,
        status: 'active',
        createdAt: '2026-11-01T15:00:00.000Z',
      },
    ];
    await seedCart(1, 33333);
    renderCart();
    await tryCoupon('doceymedio');
    await screen.findByText(/descuento \(cupón DOCEYMEDIO\)/i);
    // 33333 × 12,5 % = 4166,625 → 4166,63; total 29166,37
    await waitFor(() => expect(screen.getAllByTitle(formatCop(29166.37)).length).toBeGreaterThan(0));
    expect(within(screen.getByText(/descuento \(cupón DOCEYMEDIO\)/i).parentElement ?? document.body).getAllByTitle(formatCop(4166.63)).length).toBeGreaterThan(0);
  });
});
