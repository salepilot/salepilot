// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import * as matchers from '@testing-library/jest-dom/matchers';
import { render, screen } from './test-utils';
import { OrderStatusAction } from '@/features/orders/components/OrderStatusAction';
import type { OrderViewModel } from '@/features/orders/api/mappers';
import { createMoney } from '@/shared/api/money';

expect.extend(matchers);

const { restriction } = vi.hoisted(() => ({ restriction: { expired: true } }));

const { auth } = vi.hoisted(() => ({
  auth: { user: { id: 'u1', role: 'admin', email: 'a@ejemplo.com', name: 'Admin' }, isAuthenticated: true, isLoadingSession: false, can: () => true },
}));

vi.mock('@/shared/session', () => ({ useSession: () => auth, SessionProvider: ({ children }: { children: React.ReactNode }) => children }));
vi.mock('@/features/auth/model/AuthContext', () => ({ useAuth: () => auth, AuthProvider: ({ children }: { children: React.ReactNode }) => children }));
vi.mock('@/features/auth', () => ({ useAuth: () => auth, AuthProvider: ({ children }: { children: React.ReactNode }) => children }));
vi.mock('@/features/orders/api/useOrderMutations', () => ({
  useUpdateOrderStatus: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));
vi.mock('@/shared/entitlements', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/entitlements')>()),
  useSubscriptionRestriction: () => restriction.expired,
}));

const order: OrderViewModel = {
  id: 'ord_1',
  orderNumber: 'PED-1',
  customerName: 'María',
  customerPhone: '+573001234567',
  shippingAddress: { address: 'Calle 1', city: 'Bogotá D.C.', department: 'Cundinamarca' },
  orderStatus: 'pending_confirmation',
  paymentStatus: 'pending',
  paymentMethod: 'cash_on_delivery',
  total: createMoney(150000, 'COP'),
  subtotal: createMoney(126050, 'COP'),
  shipping: createMoney(0, 'COP'),
  tax: createMoney(23950, 'COP'),
  items: [],
  createdAt: new Date(),
};

describe('pedidos con el plan vencido', () => {
  it('solo ofrece cancelar y explica por qué no confirmar', () => {
    restriction.expired = true;
    render(<OrderStatusAction order={order} />);
    expect(screen.getByText(/Tu plan está vencido/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /confirmar pedido/i })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /cancelar pedido/i })).toBeInTheDocument();
  });

  it('con el plan vigente ofrece confirmar y no muestra el aviso', () => {
    restriction.expired = false;
    render(<OrderStatusAction order={order} />);
    expect(screen.queryByText(/Tu plan está vencido/i)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /confirmar pedido/i })).toBeInTheDocument();
  });
});
