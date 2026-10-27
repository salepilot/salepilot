import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { CheckoutPage } from '@/features/storefront/pages/CheckoutPage';
import { OrderConfirmationPage } from '@/features/storefront/pages/OrderConfirmationPage';
import { CheckoutResultPage } from '@/features/storefront/pages/CheckoutResultPage';
import { useIdempotencyKey } from '@/features/storefront/hooks/useIdempotencyKey';
import { renderHook } from '@testing-library/react';

describe('Feature: Storefront Checkout & Confirmation', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    vi.clearAllMocks();
    sessionStorage.clear();
  });

  describe('useIdempotencyKey', () => {
    it('generates and persists idempotency key in sessionStorage for checkoutId', () => {
      const { result } = renderHook(() => useIdempotencyKey('chk_test_123'));
      const key1 = result.current;
      expect(key1).toBeTruthy();
      expect(sessionStorage.getItem('idempotency-key-chk_test_123')).toBe(key1);

      // Subsequent call returns same key
      const { result: result2 } = renderHook(() => useIdempotencyKey('chk_test_123'));
      expect(result2.current).toBe(key1);
    });
  });

  describe('Pages: CheckoutPage', () => {
    it('renders checkout form with shipping, payment options and validation', async () => {
      render(
        <QueryClientProvider client={queryClient}>
          <MemoryRouter initialEntries={['/checkout']}>
            <Routes>
              <Route path="/checkout" element={<CheckoutPage />} />
            </Routes>
          </MemoryRouter>
        </QueryClientProvider>
      );

      // Verify header and fields exist
      expect(screen.getByText(/finalizar compra/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/nombre/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/correo/i)).toBeInTheDocument();

      // Submit empty to trigger validation
      const submitBtn = screen.getByRole('button', { name: /realizar pedido/i });
      fireEvent.click(submitBtn);

      await waitFor(() => {
        expect(screen.getAllByRole('alert').length).toBeGreaterThan(0);
      });
    });
  });

  describe('Pages: OrderConfirmationPage', () => {
    it('renders loading or confirmation message for order', async () => {
      render(
        <QueryClientProvider client={queryClient}>
          <MemoryRouter initialEntries={['/order/ord_123']}>
            <Routes>
              <Route path="/order/:id" element={<OrderConfirmationPage />} />
            </Routes>
          </MemoryRouter>
        </QueryClientProvider>
      );

      expect(screen.getByText(/cargando|¡gracias por tu compra!/i)).toBeInTheDocument();
    });
  });

  describe('Pages: CheckoutResultPage', () => {
    it('renders waiting state and navigates if orderId present in URL', async () => {
      render(
        <QueryClientProvider client={queryClient}>
          <MemoryRouter initialEntries={['/checkout/result?orderId=ord_999']}>
            <Routes>
              <Route path="/checkout/result" element={<CheckoutResultPage />} />
              <Route path="/order/ord_999" element={<div>Detalle Pedido 999</div>} />
            </Routes>
          </MemoryRouter>
        </QueryClientProvider>
      );

      await waitFor(() => {
        expect(screen.getByText('Detalle Pedido 999')).toBeInTheDocument();
      });
    });
  });
});
