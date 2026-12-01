// @vitest-environment jsdom
import React from 'react';
import { beforeEach, describe, expect, it } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { db } from '@/mocks/db';
import { useCart } from '@/shared/commerce';

const KEY = 'store_cart_id';
const storedId = (): unknown => JSON.parse(localStorage.getItem(KEY) ?? 'null')?.id ?? null;

const renderCart = () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: React.ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  return renderHook(() => useCart(), { wrapper });
};

describe('Carrito vencido o inexistente', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem(KEY, JSON.stringify({ id: 'cart_vencido', expiresAt: Date.now() + 60_000 }));
  });

  it('se descarta al leerlo y no deja la tienda en error', async () => {
    const { result } = renderCart();

    await waitFor(() => expect(storedId()).toBeNull());
    expect(result.current.error).toBeNull();
    expect(result.current.cart ?? null).toBeNull();
  });

  it('al agregar un producto entra en un carrito nuevo', async () => {
    const { result } = renderCart();
    const productId = db.products.find((product) => product.status === 'active' && product.variants.length <= 1)?.id ?? '';
    const addToCart = result.current.addToCart;

    await act(async () => {
      await addToCart({ productId, quantity: 1 });
    });

    await waitFor(() => expect(result.current.cart?.lines).toHaveLength(1));
    expect(storedId()).not.toBe('cart_vencido');
    expect(storedId()).toBe(result.current.cart?.id);
  });
});
