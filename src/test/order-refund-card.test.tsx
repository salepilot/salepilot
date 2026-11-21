import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { server } from '@/mocks/server';
import { OrderRefundCard } from '@/features/orders/components/OrderRefundCard';
import { hostedPaidOrder, hostedPaidViewModel, renderInProviders, seedRefund } from './paymentsFrontHarness';

const session = vi.hoisted(() => ({ role: 'owner' }));

vi.mock('@/shared/session', () => ({
  useSession: () => ({
    user: { id: 'usr_1', email: 'a@b.co', fullName: 'Ana', role: session.role, tenantId: 'tenant_1' },
    isAuthenticated: true,
    can: () => true,
  }),
}));

const paid = hostedPaidOrder();
const order = hostedPaidViewModel();
const NUMBER = order.orderNumber;
const REFUNDS_URL = `/api/v1/orders/${order.id}/refunds`;

const listCalls = () => {
  const calls: string[] = [];
  server.events.on('request:start', ({ request }) => {
    if (request.url.includes(REFUNDS_URL) && request.method === 'GET') calls.push(request.url);
  });
  return calls;
};

/** El formato de pesos usa un espacio de no separación: se compara con `s`. */
const CONFIRM_NAME = /^Confirmar que se devolvieron \$\s10\.000$/;
const DISCARD_NAME = /^Descartar el reembolso de \$\s10\.000$/;

const showCard = (vm = order) => renderInProviders(<OrderRefundCard order={vm} />);

describe('OrderRefundCard (tarjeta «Reembolsos» del pedido)', () => {
  beforeEach(() => {
    session.role = 'owner';
  });
  afterEach(() => {
    server.events.removeAllListeners();
  });

  describe('permisos por rol', () => {
    it.each(['agent', 'viewer'])('%s no ve la tarjeta ni se pide el historial', async (role) => {
      session.role = role;
      const calls = listCalls();
      showCard();
      await new Promise((resolve) => setTimeout(resolve, 100));
      expect(screen.queryByRole('heading', { name: 'Reembolsos' })).toBeNull();
      expect(screen.queryByText('Reembolsos')).toBeNull();
      expect(calls).toHaveLength(0);
    });

    it('admin ve el saldo y puede pedir reembolsos, pero no confirmar ni descartar', async () => {
      session.role = 'admin';
      seedRefund(paid.id);
      showCard();
      expect(await screen.findByRole('heading', { level: 2, name: 'Reembolsos' })).toBeInTheDocument();
      expect(await screen.findByRole('button', { name: `Reembolsar el pedido ${NUMBER}` })).toBeInTheDocument();
      expect(await screen.findByText('Solo el propietario confirma o descarta un reembolso.')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /confirmar devolución|confirmar que se devolvieron/i })).toBeNull();
      expect(screen.queryByRole('button', { name: /^descartar/i })).toBeNull();
    });

    it('owner ve confirmar y descartar sobre un reembolso en curso', async () => {
      seedRefund(paid.id);
      showCard();
      expect(await screen.findByRole('button', { name: CONFIRM_NAME })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: DISCARD_NAME })).toBeInTheDocument();
      expect(screen.queryByText('Solo el propietario confirma o descarta un reembolso.')).toBeNull();
    });

    it('lo ya confirmado o descartado no ofrece acciones', async () => {
      seedRefund(paid.id, { id: 'rfd_a', status: 'confirmed', resolvedAt: new Date().toISOString() });
      seedRefund(paid.id, { id: 'rfd_b', status: 'rejected', resolvedAt: new Date().toISOString() });
      showCard();
      await screen.findByText('Confirmado');
      expect(screen.getByText('Descartado')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /confirmar que se devolvieron|descartar el reembolso/i })).toBeNull();
    });
  });

  describe('cuándo aparece', () => {
    it('un pedido que no se pagó en línea no tiene tarjeta', async () => {
      const calls = listCalls();
      showCard(hostedPaidViewModel({ paymentMethodKind: 'bank_transfer' }));
      await new Promise((resolve) => setTimeout(resolve, 100));
      expect(screen.queryByRole('heading', { name: 'Reembolsos' })).toBeNull();
      expect(calls).toHaveLength(0);
    });

    it('un pedido sin pagar no tiene tarjeta', async () => {
      showCard(hostedPaidViewModel({ paymentStatus: 'pending' }));
      await new Promise((resolve) => setTimeout(resolve, 100));
      expect(screen.queryByRole('heading', { name: 'Reembolsos' })).toBeNull();
    });
  });

  describe('estados', () => {
    it('carga con UN esqueleto «Cargando» y luego muestra por devolver y devuelto', async () => {
      showCard();
      const status = screen.getByRole('status');
      expect(status).toHaveAttribute('aria-busy', 'true');
      expect(within(status).getByText(/^Cargando/)).toHaveClass('sr-only');
      expect(await screen.findByText('Por devolver')).toBeInTheDocument();
      expect(screen.getByText('Devuelto')).toBeInTheDocument();
      expect(screen.queryByRole('status')).toBeNull();
      expect(screen.getByText('Aún no hay reembolsos en este pedido.')).toBeInTheDocument();
    });

    it('error del servidor: mensaje, requestId y «Reintentar» que recupera', async () => {
      server.use(
        http.get(REFUNDS_URL, () => HttpResponse.json({ code: 'internal_server_error', message: 'crudo', requestId: 'req_500_card' }, { status: 500 }), { once: true }),
      );
      showCard();
      const alert = await screen.findByRole('alert');
      // Un 500 muestra el texto de la causa del servidor, no el mensaje propio de la tarjeta.
      expect(within(alert).getByText('Estamos teniendo un problema de nuestro lado. Intenta de nuevo en unos minutos.')).toBeInTheDocument();
      expect(within(alert).getByText(/req_500_card/)).toBeInTheDocument();
      fireEvent.click(within(alert).getByRole('button', { name: 'Reintentar' }));
      expect(await screen.findByText('Por devolver')).toBeInTheDocument();
    });

    it('sin nada por devolver no ofrece reembolsar', async () => {
      seedRefund(paid.id, { amountCop: paid.totalCop, isTotal: true });
      showCard();
      expect(await screen.findByText('Ya no queda nada por devolver.')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: `Reembolsar el pedido ${NUMBER}` })).toBeNull();
    });

    it('el historial muestra monto, estado, motivo y fecha', async () => {
      seedRefund(paid.id, { reason: 'Llegó roto' });
      showCard();
      expect(await screen.findByText('En curso')).toBeInTheDocument();
      expect(screen.getByText(/Llegó roto/)).toBeInTheDocument();
      expect(screen.getByText(/El dinero sale de tu pasarela de pagos, no de SalePilot/)).toBeInTheDocument();
    });
  });

  describe('confirmar y descartar (solo owner)', () => {
    const resolutionCalls = (reply: () => Response = () => HttpResponse.json({ id: 'rfd_prueba_1', status: 'confirmed' })) => {
      const bodies: unknown[] = [];
      server.use(
        http.post('/api/v1/orders/:id/refunds/:refundId/resolution', async ({ request }) => {
          bodies.push(await request.json());
          return reply();
        }),
      );
      return bodies;
    };

    it('confirmar: el diálogo advierte revisar la pasarela, no se cierra con Escape y envía «confirmed»', async () => {
      seedRefund(paid.id);
      const bodies = resolutionCalls();
      showCard();
      fireEvent.click(await screen.findByRole('button', { name: CONFIRM_NAME }));

      const dialog = await screen.findByRole('dialog', { name: 'Confirmar devolución' });
      expect(within(dialog).getByText(/Confirma solo si en el panel de tu pasarela ya viste que se devolvieron \$\s10\.000/)).toBeInTheDocument();
      expect(within(dialog).getByText(/no se puede deshacer/)).toBeInTheDocument();

      const cancel = new Event('cancel', { cancelable: true });
      dialog.dispatchEvent(cancel);
      expect(cancel.defaultPrevented).toBe(true);
      expect(screen.getByRole('dialog', { name: 'Confirmar devolución' })).toBeInTheDocument();
      expect(bodies).toHaveLength(0);

      fireEvent.click(within(dialog).getByRole('button', { name: 'Confirmar devolución' }));
      expect(await screen.findByText('Reembolso confirmado.')).toBeInTheDocument();
      expect(bodies).toEqual([{ outcome: 'confirmed' }]);
      await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Confirmar devolución' })).toBeNull());
    });

    it('descartar: el diálogo advierte que el monto quedará disponible y envía «rejected»', async () => {
      seedRefund(paid.id);
      const bodies = resolutionCalls(() => HttpResponse.json({ id: 'rfd_prueba_1', status: 'rejected' }));
      showCard();
      fireEvent.click(await screen.findByRole('button', { name: DISCARD_NAME }));

      const dialog = await screen.findByRole('dialog', { name: 'Descartar' });
      expect(within(dialog).getByText(/Descarta solo si en el panel de tu pasarela comprobaste que NO se devolvieron \$\s10\.000/)).toBeInTheDocument();
      expect(within(dialog).getByText(/se podría devolver dos veces/)).toBeInTheDocument();

      fireEvent.click(within(dialog).getByRole('button', { name: 'Descartar' }));
      expect(await screen.findByText('Reembolso descartado. El monto quedó disponible otra vez.')).toBeInTheDocument();
      expect(bodies).toEqual([{ outcome: 'rejected' }]);
    });

    it('«Cancelar» cierra el diálogo sin enviar nada', async () => {
      seedRefund(paid.id);
      const bodies = resolutionCalls();
      showCard();
      fireEvent.click(await screen.findByRole('button', { name: CONFIRM_NAME }));
      const dialog = await screen.findByRole('dialog', { name: 'Confirmar devolución' });
      fireEvent.click(within(dialog).getByRole('button', { name: 'Cancelar' }));
      await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Confirmar devolución' })).toBeNull());
      expect(bodies).toHaveLength(0);
    });

    it('si el servidor lo niega muestra un mensaje fijo con el requestId y cierra el diálogo', async () => {
      seedRefund(paid.id);
      resolutionCalls(() => HttpResponse.json({ code: 'forbidden', message: 'crudo', requestId: 'req_403_res' }, { status: 403 }));
      showCard();
      fireEvent.click(await screen.findByRole('button', { name: CONFIRM_NAME }));
      const dialog = await screen.findByRole('dialog', { name: 'Confirmar devolución' });
      fireEvent.click(within(dialog).getByRole('button', { name: 'Confirmar devolución' }));
      expect(await screen.findByText(/Tu rol no puede hacer este cambio\./)).toBeInTheDocument();
      expect(screen.getByText(/req_403_res/)).toBeInTheDocument();
      expect(screen.queryByText('crudo')).toBeNull();
      await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Confirmar devolución' })).toBeNull());
    });
  });

  describe('pedir un reembolso', () => {
    it('abre el diálogo del pedido y, al cerrarlo, el foco vuelve al botón que lo abrió', async () => {
      showCard();
      const trigger = await screen.findByRole('button', { name: `Reembolsar el pedido ${NUMBER}` });
      trigger.focus();
      fireEvent.click(trigger);
      const dialog = await screen.findByRole('dialog', { name: `Reembolsar el pedido ${NUMBER}` });
      fireEvent.click(within(dialog).getByRole('button', { name: 'Cancelar' }));
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      expect(trigger).toHaveFocus();
    });
  });
});
