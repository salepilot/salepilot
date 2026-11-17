import React from 'react';
import { describe, it, expect, vi, beforeEach, beforeAll } from 'vitest';
import { render, screen, within, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { server } from '@/mocks/server';
import { db } from '@/mocks/db';
import { apiClient } from '@/shared/api';
import { BookingActions } from '@/features/bookings/components/BookingActions';
import type { Booking } from '@/features/bookings/api/bookings.constants';

const SEED_ID = 'bk_seed_1';
const HOUR_MS = 3_600_000;
const SLOW = { timeout: 12000 };

let seed: Booking;

const apiError = (status: number, code: string, requestId = 'req_booking') =>
  HttpResponse.json({ code, message: 'x', requestId }, { status });

const renderActions = (overrides: Partial<Booking> = {}, canEdit = true) => {
  const onNotice = vi.fn();
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <BookingActions booking={{ ...seed, ...overrides }} onNotice={onNotice} canEdit={canEdit} />
    </QueryClientProvider>,
  );
  return { onNotice };
};

const startedAgo = () => new Date(Date.now() - 2 * HOUR_MS).toISOString();
const startsIn = () => new Date(Date.now() + 48 * HOUR_MS).toISOString();

describe('Reserva: acciones del panel (BookingActions)', { timeout: 30_000 }, () => {
  beforeAll(async () => {
    db.reset();
    const response = await apiClient.GET('/bookings/{id}', { params: { path: { id: SEED_ID } } });
    if (!response.data) throw new Error('La reserva semilla no está disponible');
    seed = response.data;
  });
  beforeEach(() => {
    db.reset();
  });

  describe('qué acciones aparecen', () => {
    it('renders nothing for a role that cannot edit', () => {
      renderActions({ status: 'confirmed' }, false);
      expect(screen.queryByRole('heading', { name: /acciones/i })).toBeNull();
    });

    it('renders nothing once the booking is closed', () => {
      renderActions({ status: 'cancelled' });
      expect(screen.queryByRole('heading', { name: /acciones/i })).toBeNull();
    });

    it('offers to confirm a pending booking, then reschedule and cancel', () => {
      renderActions({ status: 'pending_confirmation', startsAt: startsIn() });
      expect(screen.getByRole('button', { name: /^confirmar/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /^reprogramar$/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /^cancelar reserva$/i })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /marcar completada/i })).toBeNull();
    });

    it('keeps complete and no-show disabled, with a hint, until the booking has started', () => {
      renderActions({ status: 'confirmed', startsAt: startsIn() });
      expect(screen.getByRole('button', { name: /marcar completada/i })).toBeDisabled();
      expect(screen.getByRole('button', { name: /marcar inasistencia/i })).toBeDisabled();
      expect(screen.getByText(/disponible después de la hora de inicio/i)).toBeInTheDocument();
    });

    it('offers to cancel the whole series only when the booking belongs to one', () => {
      renderActions({ status: 'confirmed', startsAt: startsIn(), seriesId: null });
      expect(screen.queryByRole('button', { name: /cancelar esta y las siguientes/i })).toBeNull();
    });
  });

  describe('cambios de estado de un clic', () => {
    it('confirms a pending booking and tells the person', async () => {
      let sent = '';
      server.use(http.put('/api/v1/bookings/:id/status', async ({ request }) => {
        sent = ((await request.json()) as { status: string }).status;
        return HttpResponse.json({ ...seed, status: sent });
      }));
      const { onNotice } = renderActions({ status: 'pending_confirmation', startsAt: startsIn() });
      fireEvent.click(screen.getByRole('button', { name: /^confirmar/i }));
      await waitFor(() => expect(onNotice).toHaveBeenCalledTimes(1));
      expect(sent).toBe('confirmed');
    });

    it('marks a started booking as completed', async () => {
      server.use(http.put('/api/v1/bookings/:id/status', async ({ request }) => {
        const body = (await request.json()) as { status: string };
        return HttpResponse.json({ ...seed, status: body.status });
      }));
      const { onNotice } = renderActions({ status: 'confirmed', startsAt: startedAgo() });
      fireEvent.click(screen.getByRole('button', { name: /marcar completada/i }));
      await waitFor(() => expect(onNotice).toHaveBeenCalledTimes(1));
    });

    it('marks a started booking as no-show', async () => {
      let sent = '';
      server.use(http.put('/api/v1/bookings/:id/status', async ({ request }) => {
        sent = ((await request.json()) as { status: string }).status;
        return HttpResponse.json({ ...seed, status: sent });
      }));
      const { onNotice } = renderActions({ status: 'confirmed', startsAt: startedAgo() });
      fireEvent.click(screen.getByRole('button', { name: /marcar inasistencia/i }));
      await waitFor(() => expect(onNotice).toHaveBeenCalledTimes(1));
      expect(sent).toBe('no_show');
    });

    it('explains an invalid transition with a clear warning and no technical detail', async () => {
      server.use(http.put('/api/v1/bookings/:id/status', () => apiError(409, 'invalid_transition')));
      const { onNotice } = renderActions({ status: 'pending_confirmation', startsAt: startsIn() });
      fireEvent.click(screen.getByRole('button', { name: /^confirmar/i }));
      expect(await screen.findByText(/ese cambio de estado ya no es posible/i)).toBeInTheDocument();
      expect(onNotice).not.toHaveBeenCalled();
    });

    it('shows the generic error with the request id for any other failure', async () => {
      server.use(http.put('/api/v1/bookings/:id/status', () => apiError(500, 'internal', 'req_estado_500')));
      renderActions({ status: 'pending_confirmation', startsAt: startsIn() });
      fireEvent.click(screen.getByRole('button', { name: /^confirmar/i }));
      expect(await screen.findByText(/req_estado_500/)).toBeInTheDocument();
    });
  });

  describe('cancelar la reserva', () => {
    it('requires a reason, sends it and closes the dialog with a notice', async () => {
      let reason = '';
      server.use(http.put('/api/v1/bookings/:id/status', async ({ request }) => {
        const body = (await request.json()) as { status: string; reason: string };
        reason = body.reason;
        return HttpResponse.json({ ...seed, status: 'cancelled' });
      }));
      const { onNotice } = renderActions({ status: 'confirmed', startsAt: startsIn() });

      fireEvent.click(screen.getByRole('button', { name: /^cancelar reserva$/i }));
      const dialog = await screen.findByRole('dialog');
      fireEvent.click(within(dialog).getByRole('button', { name: /^cancelar reserva$/i }));
      expect(await within(dialog).findByText(/escribe el motivo/i)).toBeInTheDocument();

      fireEvent.change(within(dialog).getByLabelText(/motivo/i), { target: { value: '  Cliente avisó  ' } });
      fireEvent.click(within(dialog).getByRole('button', { name: /^cancelar reserva$/i }));

      await waitFor(() => expect(onNotice).toHaveBeenCalledTimes(1));
      expect(reason).toBe('Cliente avisó');
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    });

    it('lets the person keep the booking without sending anything', async () => {
      const { onNotice } = renderActions({ status: 'confirmed', startsAt: startsIn() });
      fireEvent.click(screen.getByRole('button', { name: /^cancelar reserva$/i }));
      const dialog = await screen.findByRole('dialog');

      fireEvent.click(within(dialog).getByRole('button', { name: /conservar reserva/i }));

      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      expect(onNotice).not.toHaveBeenCalled();
    });

    it('keeps the dialog open and shows the error when the server refuses the cancellation', async () => {
      server.use(http.put('/api/v1/bookings/:id/status', () => apiError(500, 'internal', 'req_cancel_500')));
      const { onNotice } = renderActions({ status: 'confirmed', startsAt: startsIn() });
      fireEvent.click(screen.getByRole('button', { name: /^cancelar reserva$/i }));
      const dialog = await screen.findByRole('dialog');

      fireEvent.change(within(dialog).getByLabelText(/motivo/i), { target: { value: 'Motivo' } });
      fireEvent.click(within(dialog).getByRole('button', { name: /^cancelar reserva$/i }));

      expect((await screen.findAllByText(/req_cancel_500/)).length).toBeGreaterThan(0);
      expect(screen.getByRole('dialog')).toBeInTheDocument();
      expect(onNotice).not.toHaveBeenCalled();
    });
  });

  describe('cancelar la serie', () => {
    const inSeries = { status: 'confirmed' as const, startsAt: startsIn(), seriesId: 'ser_1' };

    it('cancels this and the following bookings of the series with the reason', async () => {
      let body: { fromBookingId?: string; reason?: string } = {};
      server.use(http.post('/api/v1/bookings/series/:seriesId/cancel', async ({ request }) => {
        body = (await request.json()) as typeof body;
        return HttpResponse.json({ items: [] });
      }));
      const { onNotice } = renderActions(inSeries);

      fireEvent.click(screen.getByRole('button', { name: /cancelar esta y las siguientes/i }));
      const dialog = await screen.findByRole('dialog');
      fireEvent.change(within(dialog).getByLabelText(/motivo/i), { target: { value: 'Se acabó el programa' } });
      fireEvent.click(within(dialog).getByRole('button', { name: /cancelar esta y las siguientes/i }));

      await waitFor(() => expect(onNotice).toHaveBeenCalledTimes(1));
      expect(body).toMatchObject({ fromBookingId: seed.id, reason: 'Se acabó el programa' });
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    });

    it('shows the error and keeps the dialog when the series cannot be cancelled', async () => {
      server.use(http.post('/api/v1/bookings/series/:seriesId/cancel', () => apiError(409, 'invalid_transition')));
      const { onNotice } = renderActions(inSeries);

      fireEvent.click(screen.getByRole('button', { name: /cancelar esta y las siguientes/i }));
      const dialog = await screen.findByRole('dialog');
      fireEvent.change(within(dialog).getByLabelText(/motivo/i), { target: { value: 'Motivo' } });
      fireEvent.click(within(dialog).getByRole('button', { name: /cancelar esta y las siguientes/i }));

      await waitFor(() => expect(within(screen.getByRole('dialog')).getByText(/ese cambio de estado ya no es posible/i)).toBeInTheDocument());
      expect(onNotice).not.toHaveBeenCalled();
    });
  });

  describe('reprogramar', () => {
    const pickFirstSlot = async (dialog: HTMLElement) => {
      const slot = await waitFor(() => {
        const found = Array.from(dialog.querySelectorAll('button')).find(
          (button) => /\d{1,2}:\d{2}\s?[ap]\./i.test(button.textContent ?? '') && button.getAttribute('aria-pressed') === 'false',
        );
        if (!found) throw new Error('sin horarios');
        return found;
      }, SLOW);
      fireEvent.click(slot);
    };

    it('keeps the confirm button disabled until a time is chosen, then moves the booking', async () => {
      const { onNotice } = renderActions({ status: 'confirmed', startsAt: startsIn() });
      fireEvent.click(screen.getByRole('button', { name: /^reprogramar$/i }));
      const dialog = await screen.findByRole('dialog');
      expect(within(dialog).getByRole('button', { name: /confirmar nuevo horario/i })).toBeDisabled();

      await pickFirstSlot(dialog);
      fireEvent.click(within(dialog).getByRole('button', { name: /confirmar nuevo horario/i }));

      await waitFor(() => expect(onNotice).toHaveBeenCalledTimes(1), SLOW);
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    });

    it('tells the person when the chosen time was taken and clears the choice', async () => {
      server.use(http.post('/api/v1/bookings/:id/reschedule', () => apiError(409, 'slot_unavailable')));
      const { onNotice } = renderActions({ status: 'confirmed', startsAt: startsIn() });
      fireEvent.click(screen.getByRole('button', { name: /^reprogramar$/i }));
      const dialog = await screen.findByRole('dialog');

      await pickFirstSlot(dialog);
      fireEvent.click(within(dialog).getByRole('button', { name: /confirmar nuevo horario/i }));

      expect(await within(dialog).findByText(/ese horario ya no está disponible/i, undefined, SLOW)).toBeInTheDocument();
      expect(within(dialog).getByRole('button', { name: /confirmar nuevo horario/i })).toBeDisabled();
      expect(onNotice).not.toHaveBeenCalled();
    });

    it('shows an error with retry when the agenda availability cannot be loaded', async () => {
      server.use(http.get('/api/v1/bookings/availability', () => apiError(500, 'internal', 'req_disp_500')));
      renderActions({ status: 'confirmed', startsAt: startsIn() });
      fireEvent.click(screen.getByRole('button', { name: /^reprogramar$/i }));
      const dialog = await screen.findByRole('dialog');

      expect(await within(dialog).findByText(/req_disp_500/, undefined, SLOW)).toBeInTheDocument();
      expect(within(dialog).getByRole('button', { name: /reintentar/i })).toBeInTheDocument();
    });

    it('closes the dialog without changing anything', async () => {
      const { onNotice } = renderActions({ status: 'confirmed', startsAt: startsIn() });
      fireEvent.click(screen.getByRole('button', { name: /^reprogramar$/i }));
      const dialog = await screen.findByRole('dialog');

      fireEvent.click(within(dialog).getByRole('button', { name: /^cerrar$/i }));

      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      expect(onNotice).not.toHaveBeenCalled();
    });

    it('moves to the next week of availability and back', async () => {
      renderActions({ status: 'confirmed', startsAt: startsIn() });
      fireEvent.click(screen.getByRole('button', { name: /^reprogramar$/i }));
      const dialog = await screen.findByRole('dialog');

      const next = await within(dialog).findByRole('button', { name: /siguiente|próxima|adelante/i }, SLOW);
      fireEvent.click(next);
      const back = await within(dialog).findByRole('button', { name: /anterior|atrás|volver/i }, SLOW);
      expect(back).toBeEnabled();
      fireEvent.click(back);
    });
  });
});
