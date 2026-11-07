import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { server } from '@/mocks/server';
import { db } from '@/mocks/db';
import { ThemeProvider } from '@/shared/theme';
import { ToastProvider } from '@/shared/ui';
import { mapOrderDtoToViewModel, type OrderViewModel } from '@/features/orders/api/mappers';
import { OrderShipmentCard } from '@/features/orders/components/OrderShipmentCard';
import { OrderInvoiceCard } from '@/features/orders/components/OrderInvoiceCard';

let currentRole: 'owner' | 'admin' | 'agent' | 'viewer' = 'owner';

vi.mock('@/shared/session', () => ({
  useSession: () => ({
    user: { id: 'usr_1', email: 'a@b.co', fullName: 'Ana', role: currentRole, tenantId: 'tenant_1' },
    isAuthenticated: true,
    logout: vi.fn(),
  }),
}));

const baseDto = () => {
  const dto = db.orders.find((order) => order.id === 'ord_2001');
  if (!dto) throw new Error('El pedido ord_2001 no existe en el mock');
  return dto;
};

const baseOrder = (overrides: Partial<OrderViewModel> = {}): OrderViewModel => ({
  ...mapOrderDtoToViewModel(baseDto()),
  orderStatus: 'confirmed',
  paymentStatus: 'paid',
  shipment: undefined,
  invoice: undefined,
  ...overrides,
});

const integrationsResponse = (items: { id: string; provider: string; name: string; status?: string }[]) =>
  http.get('/api/v1/integrations', () =>
    HttpResponse.json({
      items: items.map((item) => ({ status: 'connected', lastSyncAt: null, ...item })),
      total: items.length,
      page: 1,
      pageSize: 100,
    }),
  );

const renderCard = (ui: React.ReactElement) => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <ToastProvider>
          <MemoryRouter>{ui}</MemoryRouter>
        </ToastProvider>
      </ThemeProvider>
    </QueryClientProvider>,
  );
};

const servientrega = { id: 'int_ship_1', provider: 'servientrega', name: 'Servientrega' };
const coordinadora = { id: 'int_ship_2', provider: 'coordinadora', name: 'Coordinadora' };
const siigo = { id: 'int_inv_1', provider: 'siigo', name: 'Siigo' };
const alegra = { id: 'int_inv_2', provider: 'alegra', name: 'Alegra' };

describe('Tarjeta Envío del pedido', () => {
  beforeEach(() => {
    currentRole = 'owner';
    vi.clearAllMocks();
  });

  it('shows the carrier, the number, the status and an https tracking link when there is a guide', () => {
    renderCard(
      <OrderShipmentCard
        order={baseOrder({
          shipment: {
            integrationId: 'int_ship_1',
            carrier: 'servientrega',
            trackingNumber: '2284409940',
            trackingUrl: 'https://example.com/rastreo?guia=2284409940',
            status: 'created',
            createdAt: new Date('2026-11-07T10:00:00Z'),
          },
        })}
      />,
    );
    expect(screen.getByText('Servientrega')).toBeInTheDocument();
    expect(screen.getByText('Guía creada')).toBeInTheDocument();
    expect(screen.getByText('2284409940')).toBeInTheDocument();
    const link = screen.getByRole('link', { name: /rastrear el envío/i });
    expect(link).toHaveAttribute('href', 'https://example.com/rastreo?guia=2284409940');
    expect(link).toHaveAttribute('rel', expect.stringContaining('noopener'));
  });

  it('does not render a tracking link that is not https', () => {
    renderCard(
      <OrderShipmentCard
        order={baseOrder({
          shipment: {
            integrationId: 'int_ship_1',
            carrier: 'servientrega',
            trackingNumber: '1',
            trackingUrl: 'javascript:alert(1)',
            status: 'created',
            createdAt: new Date(),
          },
        })}
      />,
    );
    expect(screen.queryByRole('link', { name: /rastrear el envío/i })).toBeNull();
  });

  it('says when the guide becomes available if the order is not confirmed or preparing yet', () => {
    renderCard(<OrderShipmentCard order={baseOrder({ orderStatus: 'pending_confirmation' })} />);
    expect(screen.getByText(/la guía se crea cuando el pedido está confirmado o en preparación/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /crear guía/i })).toBeNull();
  });

  it('says there is no guide yet for roles that cannot create it', () => {
    currentRole = 'viewer';
    renderCard(<OrderShipmentCard order={baseOrder()} />);
    expect(screen.getByText(/este pedido aún no tiene guía de envío/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /crear guía/i })).toBeNull();
  });

  it('offers to connect a carrier when none is connected', async () => {
    server.use(integrationsResponse([]));
    renderCard(<OrderShipmentCard order={baseOrder()} />);
    const link = await screen.findByRole('link', { name: /conectar una transportadora/i });
    expect(link).toHaveAttribute('href', '/channels?tab=integrations');
  });

  it('asks an agent to request the connection from an administrator', async () => {
    currentRole = 'agent';
    server.use(integrationsResponse([]));
    renderCard(<OrderShipmentCard order={baseOrder()} />);
    expect(await screen.findByText(/pídele a un administrador que la conecte/i)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /conectar una transportadora/i })).toBeNull();
  });

  it('creates the guide with one click when there is a single carrier, without asking which', async () => {
    let received: unknown = null;
    server.use(
      integrationsResponse([servientrega]),
      http.post('/api/v1/orders/:id/shipment', async ({ request }) => {
        received = await request.json();
        return HttpResponse.json(
          {
            ...baseDto(),
            shipment: {
              integrationId: 'int_ship_1',
              carrier: 'servientrega',
              trackingNumber: '2200000001',
              trackingUrl: 'https://example.com/rastreo',
              status: 'created',
              createdAt: new Date().toISOString(),
            },
          },
          { status: 201 },
        );
      }),
    );
    renderCard(<OrderShipmentCard order={baseOrder()} />);
    expect(screen.queryByRole('combobox')).toBeNull();
    fireEvent.click(await screen.findByRole('button', { name: /crear guía/i }));
    await waitFor(() => expect(received).toEqual({ integrationId: 'int_ship_1' }));
    expect(await screen.findByText(/guía creada/i)).toBeInTheDocument();
  });

  it('asks which carrier to use when there are several and keeps the button disabled until one is chosen', async () => {
    server.use(integrationsResponse([servientrega, coordinadora]));
    renderCard(<OrderShipmentCard order={baseOrder()} />);
    const button = await screen.findByRole('button', { name: /crear guía/i });
    expect(button).toBeDisabled();
    fireEvent.change(screen.getByRole('combobox', { name: /transportadora/i }), { target: { value: 'int_ship_2' } });
    expect(button).toBeEnabled();
  });

  it('shows a fixed message with the request id, never the provider text, when the carrier rejects the guide', async () => {
    server.use(
      integrationsResponse([servientrega]),
      http.post('/api/v1/orders/:id/shipment', () =>
        HttpResponse.json({ code: 'shipment_rejected', message: 'texto crudo de la transportadora', requestId: 'req_ship_1' }, { status: 422 }),
      ),
    );
    renderCard(<OrderShipmentCard order={baseOrder()} />);
    fireEvent.click(await screen.findByRole('button', { name: /crear guía/i }));
    expect(await screen.findByText(/la transportadora no pudo crear la guía/i)).toBeInTheDocument();
    expect(screen.getByText(/req_ship_1/)).toBeInTheDocument();
    expect(screen.queryByText(/texto crudo de la transportadora/i)).toBeNull();
  });

  it('shows an error with retry when the integrations cannot be loaded', async () => {
    server.use(http.get('/api/v1/integrations', () => HttpResponse.json({ code: 'server_error', message: 'x', requestId: 'req_int_9' }, { status: 500 })));
    renderCard(<OrderShipmentCard order={baseOrder()} />);
    expect(await screen.findByRole('button', { name: /reintentar/i })).toBeInTheDocument();
    expect(screen.getByText(/req_int_9/)).toBeInTheDocument();
  });

  it('reads the integrations again each time the order is opened', async () => {
    let calls = 0;
    server.use(
      http.get('/api/v1/integrations', () => {
        calls += 1;
        return HttpResponse.json({ items: [], total: 0, page: 1, pageSize: 100 });
      }),
    );
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const view = (
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <MemoryRouter>
            <OrderShipmentCard order={baseOrder()} />
          </MemoryRouter>
        </ToastProvider>
      </QueryClientProvider>
    );
    const first = render(view);
    await screen.findByRole('link', { name: /conectar una transportadora/i });
    first.unmount();
    render(view);
    await waitFor(() => expect(calls).toBe(2));
  });
});

describe('Tarjeta Factura electrónica del pedido', () => {
  beforeEach(() => {
    currentRole = 'owner';
    vi.clearAllMocks();
  });

  it('shows provider, number, status and a download link when the invoice is issued', () => {
    renderCard(
      <OrderInvoiceCard
        order={baseOrder({
          invoice: {
            integrationId: 'int_inv_1',
            provider: 'siigo',
            number: 'FE-1000',
            status: 'issued',
            documentUrl: 'https://example.com/facturas/FE-1000.pdf',
            createdAt: new Date(),
          },
        })}
      />,
    );
    expect(screen.getByText('Siigo')).toBeInTheDocument();
    expect(screen.getByText('Emitida')).toBeInTheDocument();
    expect(screen.getByText('FE-1000')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /descargar la factura/i })).toHaveAttribute('href', 'https://example.com/facturas/FE-1000.pdf');
    expect(screen.getByText(/la validez fiscal del documento la da el proveedor/i)).toBeInTheDocument();
  });

  const rejectedOrder = () =>
    baseOrder({
      invoice: { integrationId: 'int_inv_1', provider: 'siigo', status: 'rejected', rejectionReason: 'texto crudo del proveedor', createdAt: new Date() },
    });

  it('shows a rejected invoice as not issued, with a fixed note and without the provider text', async () => {
    server.use(integrationsResponse([siigo]));
    renderCard(<OrderInvoiceCard order={rejectedOrder()} />);
    expect(screen.getByText('Rechazada')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent(/aún no es una factura válida/i);
    expect(screen.queryByText(/texto crudo del proveedor/i)).toBeNull();
    expect(await screen.findByRole('button', { name: /reintentar la factura/i })).toBeEnabled();
    expect(screen.queryByRole('button', { name: /^emitir factura$/i })).toBeNull();
  });

  it('sends a rejected invoice again with one click and shows it issued', async () => {
    let received: unknown = null;
    server.use(
      integrationsResponse([siigo]),
      http.post('/api/v1/orders/:id/invoice', async ({ request }) => {
        received = await request.json();
        return HttpResponse.json(
          {
            ...baseDto(),
            invoice: {
              integrationId: 'int_inv_1',
              provider: 'siigo',
              number: 'FE-1002',
              status: 'issued',
              documentUrl: 'https://example.com/facturas/FE-1002.pdf',
              rejectionReason: null,
              createdAt: new Date().toISOString(),
            },
          },
          { status: 201 },
        );
      }),
    );
    renderCard(<OrderInvoiceCard order={rejectedOrder()} />);
    fireEvent.click(await screen.findByRole('button', { name: /reintentar la factura/i }));
    await waitFor(() => expect(received).toEqual({ integrationId: 'int_inv_1' }));
    expect(await screen.findByText(/factura emitida/i)).toBeInTheDocument();
  });

  it('asks which provider to use when retrying with several connected', async () => {
    server.use(integrationsResponse([siigo, alegra]));
    renderCard(<OrderInvoiceCard order={rejectedOrder()} />);
    const button = await screen.findByRole('button', { name: /reintentar la factura/i });
    expect(button).toBeDisabled();
    fireEvent.change(screen.getByRole('combobox', { name: /proveedor de facturación/i }), { target: { value: 'int_inv_2' } });
    expect(button).toBeEnabled();
  });

  it('shows a rejected invoice without a retry button to roles that cannot issue invoices', () => {
    currentRole = 'agent';
    renderCard(<OrderInvoiceCard order={rejectedOrder()} />);
    expect(screen.getByText('Rechazada')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /reintentar la factura/i })).toBeNull();
  });

  it('keeps an issued invoice without any way to send it again', () => {
    renderCard(
      <OrderInvoiceCard
        order={baseOrder({ invoice: { integrationId: 'int_inv_1', provider: 'siigo', number: 'FE-1000', status: 'issued', createdAt: new Date() } })}
      />,
    );
    expect(screen.queryByRole('button', { name: /reintentar la factura|emitir factura/i })).toBeNull();
  });

  it('says when the invoice becomes available if the payment is not approved', () => {
    renderCard(<OrderInvoiceCard order={baseOrder({ paymentStatus: 'pending' })} />);
    expect(screen.getByText(/la factura se emite cuando el pago del pedido está aprobado/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /emitir factura/i })).toBeNull();
  });

  it('does not let an agent issue invoices: only owner and admin', () => {
    currentRole = 'agent';
    renderCard(<OrderInvoiceCard order={baseOrder()} />);
    expect(screen.getByText(/este pedido aún no tiene factura/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /emitir factura/i })).toBeNull();
  });

  it('offers to connect invoicing when no provider is connected', async () => {
    server.use(integrationsResponse([]));
    renderCard(<OrderInvoiceCard order={baseOrder()} />);
    expect(await screen.findByRole('link', { name: /conectar facturación electrónica/i })).toHaveAttribute('href', '/channels?tab=integrations');
  });

  it('issues the invoice with one click when there is a single provider', async () => {
    let received: unknown = null;
    server.use(
      integrationsResponse([siigo]),
      http.post('/api/v1/orders/:id/invoice', async ({ request }) => {
        received = await request.json();
        return HttpResponse.json(
          {
            ...baseDto(),
            invoice: {
              integrationId: 'int_inv_1',
              provider: 'siigo',
              number: 'FE-1001',
              status: 'issued',
              documentUrl: 'https://example.com/facturas/FE-1001.pdf',
              rejectionReason: null,
              createdAt: new Date().toISOString(),
            },
          },
          { status: 201 },
        );
      }),
    );
    renderCard(<OrderInvoiceCard order={baseOrder()} />);
    expect(screen.queryByRole('combobox')).toBeNull();
    fireEvent.click(await screen.findByRole('button', { name: /emitir factura/i }));
    await waitFor(() => expect(received).toEqual({ integrationId: 'int_inv_1' }));
    expect(await screen.findByText(/factura emitida/i)).toBeInTheDocument();
  });

  it('asks which provider to use when there are several', async () => {
    server.use(integrationsResponse([siigo, alegra]));
    renderCard(<OrderInvoiceCard order={baseOrder()} />);
    const button = await screen.findByRole('button', { name: /emitir factura/i });
    expect(button).toBeDisabled();
    fireEvent.change(screen.getByRole('combobox', { name: /proveedor de facturación/i }), { target: { value: 'int_inv_2' } });
    expect(button).toBeEnabled();
  });

  it('shows a fixed message with the request id, never the provider text, when the invoice is rejected on creation', async () => {
    server.use(
      integrationsResponse([siigo]),
      http.post('/api/v1/orders/:id/invoice', () =>
        HttpResponse.json({ code: 'invoice_rejected', message: 'texto crudo del proveedor', requestId: 'req_inv_1' }, { status: 422 }),
      ),
    );
    renderCard(<OrderInvoiceCard order={baseOrder()} />);
    fireEvent.click(await screen.findByRole('button', { name: /emitir factura/i }));
    expect(await screen.findByText(/el proveedor rechazó el documento/i)).toBeInTheDocument();
    expect(screen.getByText(/req_inv_1/)).toBeInTheDocument();
    expect(screen.queryByText(/texto crudo del proveedor/i)).toBeNull();
  });
});
