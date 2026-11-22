import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { delay, http, HttpResponse } from 'msw';
import { server } from '@/mocks/server';
import { RefundOrderDialog } from '@/features/orders/components/RefundOrderDialog';
import { hostedPaidViewModel, must, renderInProviders } from './paymentsFrontHarness';

interface SentRefund {
  key: string | null;
  body: { amountCop?: number; reason?: string };
}

type Reply = () => Response | Promise<Response>;

const apiFail = (status: number, code: string, requestId: string): Reply => () =>
  HttpResponse.json({ code, message: 'texto crudo de la pasarela', requestId }, { status });
const accepted = (amountCop = 100_000): Reply => () =>
  HttpResponse.json({ refundId: 'rfd_x', status: 'requested', amountCop, refundableCop: 0, requestedAt: new Date().toISOString() }, { status: 202 });

/** Intercepta POST /orders/{id}/refund: responde en orden y registra la clave y el cuerpo de cada envío. */
const interceptRefund = (...replies: Reply[]) => {
  const sent: SentRefund[] = [];
  let index = 0;
  server.use(
    http.post('/api/v1/orders/:id/refund', async ({ request }) => {
      const raw: unknown = await request.json();
      const body: SentRefund['body'] = typeof raw === 'object' && raw !== null ? { ...('amountCop' in raw && typeof raw.amountCop === 'number' ? { amountCop: raw.amountCop } : {}), ...('reason' in raw && typeof raw.reason === 'string' ? { reason: raw.reason } : {}) } : {};
      sent.push({ key: request.headers.get('idempotency-key'), body });
      const reply = replies[Math.min(index, replies.length - 1)] ?? accepted();
      index += 1;
      return reply();
    }),
  );
  return sent;
};

const order = hostedPaidViewModel();
const REFUNDABLE = 100_000;

const open = (refundableCop = REFUNDABLE, onClose: () => void = () => undefined) => {
  const view = renderInProviders(<RefundOrderDialog isOpen onClose={onClose} order={order} refundableCop={refundableCop} />);
  return { ...view, dialog: screen.getByRole('dialog') };
};

const reasonField = () => screen.getByLabelText(/^Motivo/);
const confirmField = () => screen.getByLabelText(new RegExp(`^Escribe ${order.orderNumber} para confirmar`));
const submitButton = () => screen.getByRole('button', { name: 'Reembolsar' });
const fillValid = (reason = 'Producto dañado') => {
  fireEvent.change(reasonField(), { target: { value: reason } });
  fireEvent.change(confirmField(), { target: { value: order.orderNumber } });
};
const choosePartial = () => fireEvent.click(screen.getByRole('radio', { name: 'Una parte' }));
const amountField = () => screen.getByLabelText(/^Monto a devolver/);

describe('RefundOrderDialog (reembolso total o parcial)', () => {
  describe('validación antes de enviar', () => {
    it('exige el motivo (mínimo 3 caracteres) y no envía nada', async () => {
      const sent = interceptRefund(accepted());
      open();
      fireEvent.change(confirmField(), { target: { value: order.orderNumber } });
      fireEvent.click(submitButton());
      expect(await screen.findByText('Escribe el motivo (mínimo 3 caracteres).')).toBeInTheDocument();
      fireEvent.change(reasonField(), { target: { value: 'ab' } });
      fireEvent.click(submitButton());
      expect(await screen.findByText('Escribe el motivo (mínimo 3 caracteres).')).toBeInTheDocument();
      expect(sent).toHaveLength(0);
    });

    it('exige escribir el número del pedido (sin distinguir mayúsculas) y no envía con otro texto', async () => {
      const sent = interceptRefund(accepted());
      open();
      fireEvent.change(reasonField(), { target: { value: 'Producto dañado' } });
      fireEvent.change(confirmField(), { target: { value: 'PED-000000' } });
      fireEvent.click(submitButton());
      expect(await screen.findByText(`Escribe exactamente ${order.orderNumber}.`)).toBeInTheDocument();
      expect(sent).toHaveLength(0);

      fireEvent.change(confirmField(), { target: { value: `  ${order.orderNumber.toLowerCase()} ` } });
      fireEvent.click(submitButton());
      await waitFor(() => expect(sent).toHaveLength(1));
    });

    it('el motivo no puede pasar de 200 caracteres', async () => {
      interceptRefund(accepted());
      open();
      // El campo corta en 200; lo comprobamos por el atributo que lo impone.
      expect(reasonField()).toHaveAttribute('maxlength', '200');
    });

    it('parcial: pide el monto, solo admite dígitos y bloquea lo que supera el tope', async () => {
      const sent = interceptRefund(accepted());
      open();
      fillValid();
      choosePartial();
      expect(screen.getByText('Máximo $ 100.000.')).toBeInTheDocument();

      fireEvent.click(submitButton());
      expect(await screen.findByText('Escribe el monto a devolver.')).toBeInTheDocument();

      fireEvent.change(amountField(), { target: { value: 'a1b2,5-' } });
      expect(amountField()).toHaveValue('12,5');

      fireEvent.change(amountField(), { target: { value: '100001' } });
      fireEvent.click(submitButton());
      expect(await screen.findByText('El monto no puede superar $ 100.000.')).toBeInTheDocument();

      fireEvent.change(amountField(), { target: { value: '0' } });
      fireEvent.click(submitButton());
      expect(await screen.findByText('Escribe un monto en pesos mayor que cero, con hasta 2 decimales.')).toBeInTheDocument();
      expect(sent).toHaveLength(0);
    });

    it('un monto justo en el tope se envía', async () => {
      const sent = interceptRefund(accepted());
      open();
      fillValid();
      choosePartial();
      fireEvent.change(amountField(), { target: { value: '100000' } });
      fireEvent.click(submitButton());
      await waitFor(() => expect(sent).toHaveLength(1));
      expect(sent[0]?.body.amountCop).toBe(100_000);
    });

    it('el resumen dice cuánto se devolverá según el tipo elegido', async () => {
      open();
      expect(screen.getByText('Se devolverán $ 100.000 al comprador.')).toBeInTheDocument();
      choosePartial();
      fireEvent.change(amountField(), { target: { value: '20000' } });
      expect(await screen.findByText('Se devolverán $ 20.000 al comprador.')).toBeInTheDocument();
    });

    it('sin nada por devolver, «Reembolsar» está deshabilitado', () => {
      open(0);
      expect(submitButton()).toBeDisabled();
    });
  });

  describe('envío', () => {
    it('total: envía motivo y clave de idempotencia válida, sin monto, avisa y cierra', async () => {
      const sent = interceptRefund(accepted());
      const onClose = vi.fn();
      open(REFUNDABLE, onClose);
      fillValid('  Producto dañado  ');
      fireEvent.click(submitButton());
      await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
      expect(sent).toHaveLength(1);
      expect(sent[0]?.key).toMatch(/^[\w.:-]{8,200}$/);
      expect(sent[0]?.body).toEqual({ reason: 'Producto dañado' });
      expect(await screen.findByText(/El pedido pasará a «Reembolsado» cuando la pasarela lo confirme/)).toBeInTheDocument();
    });

    it('parcial: envía el monto en pesos enteros', async () => {
      const sent = interceptRefund(accepted(20_000));
      const onClose = vi.fn();
      open(REFUNDABLE, onClose);
      fillValid();
      choosePartial();
      fireEvent.change(amountField(), { target: { value: '20000' } });
      fireEvent.click(submitButton());
      await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
      expect(sent[0]?.body).toEqual({ reason: 'Producto dañado', amountCop: 20_000 });
      expect(await screen.findByText(/Queda «En curso» hasta que se confirme/)).toBeInTheDocument();
    });

    it('envía una sola vez aunque se vuelva a pulsar mientras espera: el botón queda bloqueado', async () => {
      const sent = interceptRefund(async () => {
        await delay(150);
        return accepted()();
      });
      const onClose = vi.fn();
      open(REFUNDABLE, onClose);
      fillValid();
      fireEvent.click(submitButton());
      await waitFor(() => expect(submitButton()).toBeDisabled());
      fireEvent.click(submitButton());
      fireEvent.click(submitButton());
      expect(screen.getByRole('button', { name: 'Cancelar' })).toBeDisabled();
      await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
      expect(sent).toHaveLength(1);
    });
  });

  describe('clave de idempotencia tras un fallo', () => {
    it('tras 422 (la pasarela rechazó) genera una clave NUEVA y muestra el mensaje fijo con el requestId', async () => {
      const sent = interceptRefund(apiFail(422, 'refund_rejected', 'req_422_prueba'), accepted());
      const onClose = vi.fn();
      const { dialog } = open(REFUNDABLE, onClose);
      fillValid();
      fireEvent.click(submitButton());
      const alert = await within(dialog).findByRole('alert');
      expect(alert).toHaveTextContent('La pasarela no aceptó este reembolso (algunos medios de pago no lo permiten). Hazlo desde el panel de la pasarela.');
      expect(alert).toHaveTextContent('req_422_prueba');
      expect(alert).not.toHaveTextContent('texto crudo de la pasarela');
      expect(onClose).not.toHaveBeenCalled();

      fireEvent.click(submitButton());
      await waitFor(() => expect(sent).toHaveLength(2));
      expect(must(sent[1]).key).not.toBe(must(sent[0]).key);
      await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    });

    it('tras 409 (monto sobre el saldo) también genera una clave nueva', async () => {
      const sent = interceptRefund(apiFail(409, 'refund_exceeds_balance', 'req_409_prueba'), accepted());
      const { dialog } = open();
      fillValid();
      fireEvent.click(submitButton());
      expect(await within(dialog).findByRole('alert')).toHaveTextContent('El monto supera lo que queda por devolver. Actualizamos el saldo.');
      fireEvent.click(submitButton());
      await waitFor(() => expect(sent).toHaveLength(2));
      expect(must(sent[1]).key).not.toBe(must(sent[0]).key);
    });

    it('tras 502 (no se sabe si llegó) CONSERVA la misma clave y manda a revisar el historial', async () => {
      const sent = interceptRefund(apiFail(502, 'payment_provider_error', 'req_502_prueba'), accepted());
      const onClose = vi.fn();
      const { dialog } = open(REFUNDABLE, onClose);
      fillValid();
      fireEvent.click(submitButton());
      const alert = await within(dialog).findByRole('alert');
      expect(alert).toHaveTextContent('No sabemos si la pasarela recibió el reembolso.');
      expect(alert).toHaveTextContent('revisa el historial y el panel de la pasarela');
      expect(onClose).not.toHaveBeenCalled();

      fireEvent.click(submitButton());
      await waitFor(() => expect(sent).toHaveLength(2));
      expect(must(sent[1]).key).toBe(must(sent[0]).key);
      expect(must(sent[1]).body).toEqual(must(sent[0]).body);
      await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    });

    it('cualquier 5xx también conserva la clave', async () => {
      const sent = interceptRefund(apiFail(500, 'internal_server_error', 'req_500_prueba'), accepted());
      const { dialog } = open();
      fillValid();
      fireEvent.click(submitButton());
      await within(dialog).findByRole('alert');
      fireEvent.click(submitButton());
      await waitFor(() => expect(sent).toHaveLength(2));
      expect(must(sent[1]).key).toBe(must(sent[0]).key);
    });

    it('un mensaje de error se limpia al volver a enviar', async () => {
      interceptRefund(apiFail(422, 'refund_rejected', 'req_422_prueba'), async () => {
        await delay(100);
        return accepted()();
      });
      const { dialog } = open();
      fillValid();
      fireEvent.click(submitButton());
      await within(dialog).findByRole('alert');
      fireEvent.click(submitButton());
      await waitFor(() => expect(within(dialog).queryByRole('alert')).toBeNull());
    });
  });

  describe('cierre', () => {
    it('Escape y el clic en el fondo no cierran (flujo destructivo con datos escritos)', () => {
      const onClose = vi.fn();
      const { dialog } = open(REFUNDABLE, onClose);
      fillValid();
      const cancel = new Event('cancel', { cancelable: true });
      dialog.dispatchEvent(cancel);
      expect(cancel.defaultPrevented).toBe(true);
      fireEvent.click(dialog);
      expect(onClose).not.toHaveBeenCalled();
      expect(reasonField()).toHaveValue('Producto dañado');
    });

    it('«Cancelar» y la X sí cierran', () => {
      const onClose = vi.fn();
      open(REFUNDABLE, onClose);
      fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
      fireEvent.click(screen.getByRole('button', { name: 'Cerrar ventana' }));
      expect(onClose).toHaveBeenCalledTimes(2);
    });

    it('el diálogo se nombra con el pedido', () => {
      open();
      expect(screen.getByRole('dialog', { name: `Reembolsar el pedido ${order.orderNumber}` })).toBeInTheDocument();
    });
  });
});
