/* eslint-disable @typescript-eslint/ban-ts-comment */
// @ts-nocheck
// @vitest-environment jsdom
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import React from 'react';
import { apiClient } from '@/shared/api';
import { useCart } from '@/shared/commerce/hooks';

const EMPTY_CART = {
  id: 'cart_new',
  lines: [],
  subtotalCop: 0,
  taxAmountCop: 0,
  totalCop: 0,
  warnings: [],
};

const FILLED_CART = {
  ...EMPTY_CART,
  lines: [
    {
      itemId: 'item_new',
      productId: 'prod_1',
      variantId: null,
      productName: 'Producto de prueba',
      quantity: 1,
      unitPriceCop: 10000,
      totalPriceCop: 10000,
    },
  ],
  subtotalCop: 8403,
  taxAmountCop: 1597,
  totalCop: 10000,
};

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
};

describe('Primer producto en un carrito nuevo', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('no dispara un GET del carrito vacío mientras se agrega la primera línea', async () => {
    let resolveItems: (value: unknown) => void = () => undefined;
    const itemsPending = new Promise((resolve) => {
      resolveItems = resolve;
    });
    let cartGets = 0;

    vi.spyOn(apiClient, 'GET').mockImplementation(async (path: string) => {
      if (path === '/store/carts/{id}') {
        cartGets += 1;
        return { data: FILLED_CART, error: undefined, response: new Response() };
      }
      return { data: undefined, error: new Error('Not found'), response: new Response() };
    });

    vi.spyOn(apiClient, 'POST').mockImplementation(async (path: string) => {
      if (path === '/store/carts') {
        return { data: EMPTY_CART, error: undefined, response: new Response(null, { status: 201 }) };
      }
      if (path === '/store/carts/{id}/items') {
        await itemsPending;
        return { data: FILLED_CART, error: undefined, response: new Response() };
      }
      return { data: undefined, error: new Error('Not found'), response: new Response() };
    });

    const { result } = renderHook(() => useCart(), { wrapper });

    let addPromise: Promise<unknown> = Promise.resolve();
    act(() => {
      addPromise = result.current.addToCart({ productId: 'prod_1', quantity: 1 });
    });

    await waitFor(() => expect(apiClient.POST).toHaveBeenCalledWith('/store/carts/{id}/items', expect.anything()));
    expect(cartGets).toBe(0);

    resolveItems(undefined);
    await act(async () => {
      await addPromise;
    });
    await waitFor(() => expect(result.current.cart?.lines).toHaveLength(1));
  });
});
