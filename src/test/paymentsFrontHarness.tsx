import React from 'react';
import { vi } from 'vitest';
import { render } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { db } from '@/mocks/db';
import type { components } from '@/shared/api';
import { ToastProvider } from '@/shared/ui';
import { mapOrderDtoToViewModel, type OrderViewModel } from '@/features/orders/api/mappers';

/** Ayudas comunes de las pruebas de incidentes y reembolsos del panel (sesión 54). */

type Order = components['schemas']['Order'];
type OrderRefund = components['schemas']['OrderRefund'];

const REM_PX = 16;

/** Simula un ancho de ventana: `matchMedia` resuelve `min-width` en rem contra ese ancho (360, 1024, 1280, 1536…). */
export const stubViewport = (width: number): void => {
  vi.stubGlobal('matchMedia', (query: string) => {
    const match = /min-width:\s*([\d.]+)rem/.exec(query);
    return {
      matches: match?.[1] !== undefined ? width >= Number(match[1]) * REM_PX : false,
      media: query,
      onchange: null,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      addListener: () => undefined,
      removeListener: () => undefined,
      dispatchEvent: () => false,
    };
  });
};

export const LocationProbe: React.FC = () => {
  const location = useLocation();
  return <span data-testid="location-search">{location.search}</span>;
};

export const newQueryClient = (): QueryClient => new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });

/** Pantalla dentro de router, consultas y avisos, con la dirección visible para comprobar `?status=`. */
export const renderRoute = (path: string, routePath: string, element: React.ReactElement) =>
  render(
    <QueryClientProvider client={newQueryClient()}>
      <MemoryRouter initialEntries={[path]}>
        <ToastProvider>
          <LocationProbe />
          <Routes>
            <Route path={routePath} element={element} />
            <Route path="*" element={<span>otra ruta</span>} />
          </Routes>
        </ToastProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );

export const renderInProviders = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={newQueryClient()}>
      <MemoryRouter>
        <ToastProvider>{ui}</ToastProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );

/** Un pedido del mock pagado en línea y sin cancelar (el que admite reembolso). */
export const hostedPaidOrder = (): Order => {
  const found = db.orders.find((order) => order.paymentMethodKind === 'hosted_redirect' && order.paymentStatus === 'paid' && order.orderStatus !== 'cancelled');
  if (!found) throw new Error('El mock no trae un pedido pagado en línea.');
  return found;
};

export const hostedPaidViewModel = (overrides: Partial<Order> = {}): OrderViewModel => mapOrderDtoToViewModel({ ...hostedPaidOrder(), ...overrides });

export const seedRefund = (orderId: string, refund: Partial<OrderRefund> = {}): OrderRefund => {
  const entry: OrderRefund = {
    id: 'rfd_prueba_1',
    amountCop: 10_000,
    reason: 'Producto dañado',
    status: 'requested',
    isTotal: false,
    requestedAt: new Date('2026-11-18T15:00:00.000Z').toISOString(),
    resolvedAt: null,
    ...refund,
  };
  db.orderRefunds[orderId] = [entry, ...(db.orderRefunds[orderId] ?? [])];
  return entry;
};

export const apiError = (status: number, code: string, requestId: string) => ({ code, message: 'texto crudo del servidor', requestId, status });

/** Valor que debe existir: falla con un mensaje claro en lugar de un `undefined` silencioso. */
export const must = <T,>(value: T | undefined | null): T => {
  if (value === undefined || value === null) throw new Error('Se esperaba un valor y no hay.');
  return value;
};
