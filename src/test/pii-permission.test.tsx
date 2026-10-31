import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { db } from '@/mocks/db';
import { OrderDetail } from '@/features/orders';
import { BookingDetail } from '@/features/bookings';
import { ContactDetail } from '@/features/contacts';
import { can, type UserRole } from '@/shared/permissions';

const auth = vi.hoisted(() => ({ role: 'owner' as UserRole }));

vi.mock('@/shared/session', () => ({
  useSession: () => ({
    user: { id: 'usr_1', email: 'a@b.co', fullName: 'Ana', role: auth.role, tenantId: 'tenant_1' },
    isAuthenticated: true,
    can: (action: Parameters<typeof can>[1]) => can(auth.role, action),
  }),
}));

// Ocultar el dato es experiencia; la regla del permiso es la de `useRBAC` (el visor no ve datos completos).
vi.mock('@/shared/entitlements', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/entitlements')>()),
  useRBAC: () => ({
    checkPermission: (permission: string) => ({ allowed: permission === 'see_full_pii' ? auth.role !== 'viewer' : true }),
  }),
}));

const SLOW = { timeout: 10_000 };

const renderAt = (path: string) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/orders/:id" element={<OrderDetail />} />
          <Route path="/bookings/:id" element={<BookingDetail />} />
          <Route path="/contacts/:id" element={<ContactDetail />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

const orderWithPhone = () => db.orders.find((order) => order.contactPhone);
const REVEAL = /mostrar (dato|valor|el teléfono|el correo)/i;
const COPY = /copiar/i;

describe('Datos personales: ocultar según el permiso see_full_pii', { timeout: 20_000 }, () => {
  beforeEach(() => {
    db.reset();
    auth.role = 'owner';
  });

  it('el detalle de pedido permite revelar el teléfono a quien tiene permiso', async () => {
    const order = orderWithPhone();
    expect(order).toBeDefined();
    renderAt(`/orders/${order?.id}`);
    expect(await screen.findByRole('heading', { level: 1 }, SLOW)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: REVEAL })).toBeInTheDocument();
  });

  it('el detalle de pedido deja el teléfono enmascarado y sin botón de revelar para el visor', async () => {
    auth.role = 'viewer';
    const order = orderWithPhone();
    renderAt(`/orders/${order?.id}`);
    expect(await screen.findByRole('heading', { level: 1 }, SLOW)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: REVEAL })).toBeNull();
    expect(screen.queryByText(order?.contactPhone ?? 'sin-telefono')).toBeNull();
  });

  it('el detalle de reserva oculta el teléfono al visor y lo deja revelar al propietario', async () => {
    const booking = db.bookings.bookings[0];
    expect(booking).toBeDefined();
    const { unmount } = renderAt(`/bookings/${booking?.id}`);
    expect(await screen.findByRole('heading', { level: 1 }, SLOW)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: REVEAL })).toBeInTheDocument();
    unmount();

    auth.role = 'viewer';
    renderAt(`/bookings/${booking?.id}`);
    expect(await screen.findByRole('heading', { level: 1 }, SLOW)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: REVEAL })).toBeNull();
  });

  it('el detalle de contacto no ofrece revelar ni copiar teléfono y correo al visor', async () => {
    auth.role = 'viewer';
    const contact = { id: 'con_5000' };
    renderAt(`/contacts/${contact?.id}`);
    expect(await screen.findByRole('heading', { level: 1 }, SLOW)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: REVEAL })).toBeNull();
    expect(screen.queryByRole('button', { name: COPY })).toBeNull();
  });

  it('el detalle de contacto ofrece revelar y copiar a quien tiene permiso', async () => {
    const contact = { id: 'con_5000' };
    renderAt(`/contacts/${contact?.id}`);
    expect(await screen.findByRole('heading', { level: 1 }, SLOW)).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: REVEAL }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('button', { name: COPY }).length).toBeGreaterThan(0);
  });
});
