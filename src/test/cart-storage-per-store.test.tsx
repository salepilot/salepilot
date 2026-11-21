import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { apiClient } from '@/shared/api/client';
import { cartStorageKey, storeSlugFromHost, useCart } from '@/shared/commerce/hooks';

const LEGACY = 'store_cart_id';
const HOUR = 3_600_000;

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
};

const stored = (id: string, expiresAt: number) => JSON.stringify({ id, expiresAt });

describe('R5: carrito por tienda (store_cart_id:<slug>)', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.spyOn(apiClient, 'GET').mockImplementation(
      async () => new Promise(() => undefined),
    );
  });
  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('deriva el slug del host', () => {
    expect(storeSlugFromHost('mi-tienda.salepilot.co')).toBe('mi-tienda');
    expect(storeSlugFromHost('mi-tienda.localhost:5173')).toBe('mi-tienda');
    expect(storeSlugFromHost('tienda.com.co')).toBe('tienda.com.co');
    expect(storeSlugFromHost('localhost:3000')).toBe('localhost');
  });

  it('la clave nueva lleva el slug de la tienda actual', () => {
    expect(cartStorageKey()).toBe('store_cart_id:localhost');
  });

  it('migra la clave antigua conservando su caducidad y la borra', async () => {
    const expiresAt = Date.now() + HOUR;
    localStorage.setItem(LEGACY, stored('cart_viejo', expiresAt));
    const { result } = renderHook(() => useCart(), { wrapper });
    await waitFor(() => expect(result.current.cartId).toBe('cart_viejo'));
    expect(localStorage.getItem(LEGACY)).toBeNull();
    expect(JSON.parse(localStorage.getItem('store_cart_id:localhost') ?? 'null')).toEqual({ id: 'cart_viejo', expiresAt });
  });

  it('si la clave nueva ya existe, manda y no toca la antigua', async () => {
    localStorage.setItem('store_cart_id:localhost', stored('cart_nuevo', Date.now() + HOUR));
    localStorage.setItem(LEGACY, stored('cart_viejo', Date.now() + HOUR));
    const { result } = renderHook(() => useCart(), { wrapper });
    await waitFor(() => expect(result.current.cartId).toBe('cart_nuevo'));
    expect(localStorage.getItem(LEGACY)).not.toBeNull();
  });

  it('un carrito de otra tienda nunca se reutiliza', async () => {
    localStorage.setItem('store_cart_id:otra-tienda', stored('cart_ajeno', Date.now() + HOUR));
    const { result } = renderHook(() => useCart(), { wrapper });
    expect(result.current.cartId).toBeNull();
    expect(localStorage.getItem('store_cart_id:otra-tienda')).not.toBeNull();
    expect(localStorage.getItem('store_cart_id:localhost')).toBeNull();
  });

  it('un carrito antiguo vencido no se migra y se limpia', async () => {
    localStorage.setItem(LEGACY, stored('cart_vencido', Date.now() - 1000));
    const { result } = renderHook(() => useCart(), { wrapper });
    expect(result.current.cartId).toBeNull();
    expect(localStorage.getItem(LEGACY)).toBeNull();
    expect(localStorage.getItem('store_cart_id:localhost')).toBeNull();
  });
});
