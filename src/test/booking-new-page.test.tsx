import React from 'react';
import { describe, it, expect, vi, beforeEach, beforeAll } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Route, Routes, useLocation } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { server } from '@/mocks/server';
import { db } from '@/mocks/db';
import { apiClient } from '@/shared/api';
import { BookingNew } from '@/features/bookings';
import { TestDataRouter } from './TestDataRouter';

vi.mock('@/shared/session', () => ({
  useSession: () => ({
    user: { id: 'usr_1', email: 'a@b.co', fullName: 'Ana', role: 'owner', tenantId: 'tenant_1' },
    isAuthenticated: true,
  }),
}));

const SLOW = { timeout: 12000 };

interface ServiceView {
  productId: string;
  productName: string;
  maxParticipantsPerBooking: number;
  paymentMode: string;
  allowsRecurrence: boolean;
}

let services: ServiceView[] = [];
const serviceWhere = (predicate: (service: ServiceView) => boolean) => services.find(predicate)!;

const Where = () => {
  const location = useLocation();
  return <output data-testid="where">{location.pathname + location.search}</output>;
};

const renderNew = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <TestDataRouter initialEntries={['/bookings/new']}>
        <Routes>
          <Route path="/bookings/new" element={<BookingNew />} />
          <Route path="/bookings/:id" element={<p>Detalle de la reserva</p>} />
          <Route path="/bookings" element={<p>Agenda</p>} />
        </Routes>
        <Where />
      </TestDataRouter>
    </QueryClientProvider>,
  );

const choose = async (service: ServiceView) => {
  const select = await screen.findByRole('combobox', { name: /^servicio/i }, SLOW);
  await waitFor(() => expect(select.querySelector(`option[value="${service.productId}"]`)).not.toBeNull(), SLOW);
  fireEvent.change(select, { target: { value: service.productId } });
};

const pickFirstSlot = async () => {
  const slot = await waitFor(() => {
    const found = Array.from(document.querySelectorAll('button')).find(
      (button) => /\d{1,2}:\d{2}\s?[ap]\./i.test(button.textContent ?? '') && button.getAttribute('aria-pressed') === 'false',
    );
    if (!found) throw new Error('sin horarios');
    return found;
  }, SLOW);
  fireEvent.click(slot);
};

const fillCustomer = () => {
  fireEvent.change(screen.getByLabelText(/nombre completo/i), { target: { value: 'Laura Gómez' } });
  fireEvent.change(screen.getByLabelText(/^teléfono/i), { target: { value: '+573001234567' } });
};

const submit = () => fireEvent.click(screen.getByRole('button', { name: /^crear reserva$/i }));
const rejectWith = (status: number, code: string, details?: Record<string, unknown>) =>
  server.use(http.post('/api/v1/bookings', () => HttpResponse.json({ code, message: 'x', requestId: 'req_reserva', ...(details ? { details } : {}) }, { status })));

describe('Agenda: crear una reserva a mano', { timeout: 40_000 }, () => {
  beforeAll(async () => {
    db.reset();
    const response = await apiClient.GET('/bookings/services', { params: { query: { isEnabled: true } } });
    services = (response.data?.items ?? []) as unknown as ServiceView[];
  });
  beforeEach(() => {
    db.reset();
  });

  describe('estados de la pantalla', () => {
    it('shows one loading status and then the form with the focus on the title', async () => {
      renderNew();
      expect(screen.getByRole('status', { busy: true })).toHaveTextContent(/cargando/i);
      const heading = await screen.findByRole('heading', { level: 1 }, SLOW);
      await waitFor(() => expect(heading).toHaveFocus());
    });

    it('shows the error with a retry that recovers when the services cannot be loaded', async () => {
      server.use(http.get('/api/v1/bookings/services', () => HttpResponse.json({ code: 'internal', message: 'x', requestId: 'req_srv_500' }, { status: 500 }), { once: true }));
      renderNew();

      fireEvent.click(await screen.findByRole('button', { name: /reintentar/i }, SLOW));

      expect(await screen.findByRole('combobox', { name: /^servicio/i }, SLOW)).toBeInTheDocument();
    });

    it('invites to configure services when none is enabled, and goes to that tab', async () => {
      server.use(http.get('/api/v1/bookings/services', () => HttpResponse.json({ items: [], nextCursor: null, total: 0 })));
      renderNew();

      fireEvent.click(await screen.findByRole('button', { name: /configurar servicios/i }, SLOW));

      expect(screen.getByTestId('where')).toHaveTextContent('/bookings?tab=services');
    });
  });

  describe('el servicio elegido', () => {
    it('asks to choose a service before showing times', async () => {
      renderNew();
      expect(await screen.findByText(/elige un servicio para ver los horarios/i, undefined, SLOW)).toBeInTheDocument();
    });

    it('shows duration, payment mode and total, and warns that payment stays pending for online payment', async () => {
      renderNew();
      await choose(serviceWhere((service) => service.paymentMode === 'online'));

      expect(await screen.findByText(/total estimado/i)).toBeInTheDocument();
      expect(screen.getByText(/duración/i)).toBeInTheDocument();
      expect(screen.getByText(/pago pendiente|queda pendiente|pendiente/i, { selector: '[role="alert"] *, h3, p, div' })).toBeInTheDocument();
    });

    it('explains there is no charge when the service is paid on site', async () => {
      renderNew();
      await choose(serviceWhere((service) => service.paymentMode === 'none'));
      expect((await screen.findAllByText(/no se cobra|sin cobro|no genera cobro|en el lugar/i)).length).toBeGreaterThan(0);
    });

    it('lets the person change the number of people and updates the estimated total', async () => {
      renderNew();
      const group = serviceWhere((service) => service.maxParticipantsPerBooking > 1);
      await choose(group);
      const before = document.body.textContent;

      fireEvent.click(await screen.findByRole('button', { name: /aumentar|más|\+/i }));

      await waitFor(() => expect(document.body.textContent).not.toBe(before));
    });

    it('offers to repeat the booking only for services that allow it, with the number of occurrences', async () => {
      renderNew();
      await choose(serviceWhere((service) => !service.allowsRecurrence));
      expect(screen.queryByRole('radio', { name: /cada semana/i })).toBeNull();

      await choose(serviceWhere((service) => service.allowsRecurrence));
      fireEvent.click(await screen.findByRole('radio', { name: /cada semana/i }));

      expect(await screen.findByText(/citas|repeticiones|veces/i, { selector: 'span' })).toBeInTheDocument();
      expect(screen.getByText(/precio por cita|por cada cita|por ocurrencia/i)).toBeInTheDocument();
    });
  });

  describe('validar antes de enviar', () => {
    it('asks for name and phone first when sent empty, and sends nothing', async () => {
      renderNew();
      await screen.findByRole('combobox', { name: /^servicio/i }, SLOW);

      submit();

      expect(await screen.findByText('Escribe el nombre completo.')).toBeInTheDocument();
      expect(screen.getByText(/escribe un teléfono válido/i)).toBeInTheDocument();
      expect(screen.getByTestId('where')).toHaveTextContent('/bookings/new');
    });

    it('asks for a service when the customer is filled but no service was chosen', async () => {
      renderNew();
      await screen.findByRole('combobox', { name: /^servicio/i }, SLOW);
      fillCustomer();

      submit();

      expect(await screen.findByText('Elige un servicio.')).toBeInTheDocument();
    });

    it('asks for a date and time when the service and the customer are filled but no time is chosen', async () => {
      renderNew();
      await choose(serviceWhere((service) => service.paymentMode === 'none'));
      fillCustomer();

      submit();

      expect(await screen.findByText('Elige fecha y hora.')).toBeInTheDocument();
    });

    it('rejects a badly formed email', async () => {
      renderNew();
      await screen.findByRole('combobox', { name: /^servicio/i }, SLOW);
      fireEvent.change(screen.getByLabelText(/^correo/i), { target: { value: 'no-es-correo' } });

      submit();

      expect(await screen.findByText(/correo válido|correo electrónico válido|escribe un correo/i)).toBeInTheDocument();
    });
  });

  describe('crear', () => {
    it('creates the booking and opens its detail page', async () => {
      renderNew();
      await choose(serviceWhere((service) => service.paymentMode === 'none'));
      await pickFirstSlot();
      fillCustomer();

      submit();

      expect(await screen.findByText('Detalle de la reserva', undefined, SLOW)).toBeInTheDocument();
    });

    it.each([
      ['slot_unavailable', /ese horario se acaba de ocupar/i],
      ['outside_booking_window', /ese horario ya no admite reservas/i],
      ['recurrence_not_allowed', /no admite citas repetidas/i],
      ['recurrence_outside_horizon', /fuera de la ventana de reserva/i],
      ['recurrence_requires_on_site_payment', /solo se pueden cobrar en el lugar/i],
      ['service_not_bookable', /ya no se puede reservar/i],
    ])('explains the server answer %s with a clear message', async (code, message) => {
      rejectWith(409, code);
      renderNew();
      await choose(serviceWhere((service) => service.paymentMode === 'none'));
      await pickFirstSlot();
      fillCustomer();

      submit();

      expect(await screen.findByText(message, undefined, SLOW)).toBeInTheDocument();
    });

    it('lists the dates without room when part of a series cannot be booked', async () => {
      rejectWith(409, 'series_slot_unavailable', { unavailable: ['2026-12-01T15:00:00.000Z', 7, '2026-12-08T15:00:00.000Z'] });
      renderNew();
      await choose(serviceWhere((service) => service.paymentMode === 'none'));
      await pickFirstSlot();
      fillCustomer();

      submit();

      expect(await screen.findByText(/alguna de las citas ya no tiene cupo/i, undefined, SLOW)).toBeInTheDocument();
    });

    it('ignores the unavailable entries that are not valid dates instead of breaking the screen', async () => {
      rejectWith(409, 'series_slot_unavailable', { unavailable: ['no-es-fecha', '2026-12-01T15:00:00.000Z'] });
      renderNew();
      await choose(serviceWhere((service) => service.paymentMode === 'none'));
      await pickFirstSlot();
      fillCustomer();

      submit();

      expect(await screen.findByText(/alguna de las citas ya no tiene cupo/i, undefined, SLOW)).toBeInTheDocument();
      expect(screen.queryByText(/no-es-fecha/)).not.toBeInTheDocument();
    });

    it('shows the generic error with the request id for any other failure', async () => {
      rejectWith(500, 'internal');
      renderNew();
      await choose(serviceWhere((service) => service.paymentMode === 'none'));
      await pickFirstSlot();
      fillCustomer();

      submit();

      expect(await screen.findByText('No pudimos crear la reserva', undefined, SLOW)).toBeInTheDocument();
      expect(screen.getByText(/req_reserva/)).toBeInTheDocument();
    });
  });
});

describe('Alta de reserva: salida con cambios sin guardar (R10-CO-05)', { timeout: 30_000 }, () => {
  beforeEach(() => db.reset());

  it('pide confirmación al volver atrás con datos escritos y deja seguir editando', async () => {
    renderNew();
    await choose(services[0]!);
    fireEvent.click(await screen.findByRole('button', { name: /volver a la agenda/i }));

    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /seguir editando/i }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByTestId('where')).toHaveTextContent('/bookings/new');
  });
});
