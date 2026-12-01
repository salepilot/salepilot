import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { delay, http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { server } from '@/mocks/server';
import { enableOnlineBookingPayments } from './onlineBookingFixtures';
import { ProductDetailPage } from '@/features/storefront/pages/ProductDetailPage';

const SLOW = { timeout: 12000 };
const TIME_BUTTON = /\d{1,2}:\d{2}\s?[ap]\./i;
const PREFIX = '/api/v1/store';

const renderAt = (path: string) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/p/:slug" element={<ProductDetailPage />} />
          <Route path="/reservas/:id" element={<h1>Pantalla de la reserva</h1>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

const failWith = (status: number, code = 'forced') => HttpResponse.json({ code, message: 'forzado', requestId: `req_${status}` }, { status });

const waitForPanel = () => screen.findByRole('heading', { level: 2, name: /reserva tu cita/i }, SLOW);

/** Elige el primer horario con cupo; si esta semana ya no quedan, pasa a la siguiente. */
const pickFirstSlot = async () => {
  await screen.findByRole('button', { name: /semana siguiente/i }, SLOW);
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const found = await waitFor(
      () => {
        const buttons = screen.queryAllByRole('button', { name: TIME_BUTTON });
        if (buttons.length === 0 && screen.queryByRole('status', { name: /cargando horarios/i })) throw new Error('cargando');
        return buttons;
      },
      { timeout: 6000 },
    ).catch(() => []);
    const free = found.find((button) => !/lleno/i.test(button.textContent ?? ''));
    if (free) {
      fireEvent.click(free);
      return;
    }
    fireEvent.click(screen.getByRole('button', { name: /semana siguiente/i }));
  }
  throw new Error('No se encontró ningún horario con cupo');
};

const fillAndAccept = () => {
  fireEvent.change(screen.getByLabelText(/nombre completo/i), { target: { value: 'María Torres' } });
  fireEvent.change(screen.getByLabelText(/^teléfono/i), { target: { value: '+573001234567' } });
  fireEvent.click(screen.getByRole('checkbox', { name: /acepto la política/i }));
};

describe('Panel de reserva de la tienda: opciones, errores y avisos', { timeout: 60_000 }, () => {
  it('cambiar el número de personas devuelve a elegir horario', async () => {
    renderAt('/p/club-juego-semanal');
    await pickFirstSlot();
    expect(await screen.findByText(/horario elegido/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /aumentar|más|\+/i }));

    await waitFor(() => expect(screen.queryByText(/horario elegido/i)).not.toBeInTheDocument());
  });

  it('con profesionales, cambiar de profesional devuelve a elegir horario', async () => {
    renderAt('/p/asesoria-personalizada-regalos');
    await pickFirstSlot();
    expect(await screen.findByText(/horario elegido/i)).toBeInTheDocument();

    const select = screen.getByLabelText(/^profesional/i);
    const options = within(select).getAllByRole('option');
    expect(options[0]).toHaveTextContent(/cualquiera disponible/i);
    fireEvent.change(select, { target: { value: options[1]?.getAttribute('value') ?? '' } });

    await waitFor(() => expect(screen.queryByText(/horario elegido/i)).not.toBeInTheDocument());
  });

  it('un servicio que admite repetir muestra la cantidad de citas y aclara que el total es por cita', async () => {
    renderAt('/p/asesoria-personalizada-regalos');
    await waitForPanel();

    expect(screen.queryByText(/cantidad de citas/i)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: /cada semana/i }));

    expect(await screen.findByText(/cantidad de citas/i)).toBeInTheDocument();
    expect(await screen.findByText(/el total mostrado es por cada cita de la serie/i, undefined, SLOW)).toBeInTheDocument();
  });

  it('el botón de enviar dice si se paga todo o solo el depósito', async () => {
    enableOnlineBookingPayments();
    const online = renderAt('/p/taller-manualidades-ninos');
    expect(await screen.findByRole('button', { name: /^reservar y pagar$/i }, SLOW)).toBeInTheDocument();
    online.unmount();

    renderAt('/p/sala-fiestas-infantiles');
    expect(await screen.findByRole('button', { name: /reservar y pagar el depósito/i }, SLOW)).toBeInTheDocument();
  });

  it('si no cargan los horarios muestra el error con reintento', async () => {
    server.use(http.get(`${PREFIX}/services/:slug/availability`, () => failWith(500)));
    renderAt('/p/club-juego-semanal');

    expect(await screen.findByText('No pudimos cargar los horarios', undefined, SLOW)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /reintentar/i })).toBeInTheDocument();
  });

  it('si no se puede calcular el total ofrece reintentar y no deja enviar', async () => {
    server.use(http.get(`${PREFIX}/services/:slug/quote`, () => failWith(500)));
    renderAt('/p/club-juego-semanal');
    await pickFirstSlot();
    fillAndAccept();

    expect(await screen.findByText('No pudimos calcular el total', undefined, SLOW)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /reintentar/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^reservar$/i })).toBeDisabled();
  });

  it('si se envía mientras el total aún se calcula, pide esperar un momento', async () => {
    server.use(
      http.get(`${PREFIX}/services/:slug/quote`, async () => {
        await delay(4000);
        return failWith(500);
      }),
    );
    renderAt('/p/club-juego-semanal');
    await pickFirstSlot();
    fillAndAccept();

    fireEvent.click(screen.getByRole('button', { name: /^reservar$/i }));

    expect(await screen.findByText(/estamos calculando el total/i)).toBeInTheDocument();
  });

  it('un horario ocupado al enviar avisa y obliga a elegir otro', async () => {
    server.use(http.post(`${PREFIX}/bookings`, () => failWith(409, 'slot_unavailable')));
    renderAt('/p/club-juego-semanal');
    await pickFirstSlot();
    fillAndAccept();
    await screen.findByText(/pagas en el lugar el día de tu cita/i, undefined, SLOW);

    fireEvent.click(screen.getByRole('button', { name: /^reservar$/i }));

    expect(await screen.findByText(/ese horario se acaba de ocupar/i, undefined, SLOW)).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText(/horario elegido/i)).not.toBeInTheDocument());
  });

  it('un fallo inesperado al reservar muestra el error general y conserva el horario', async () => {
    server.use(http.post(`${PREFIX}/bookings`, () => failWith(500)));
    renderAt('/p/club-juego-semanal');
    await pickFirstSlot();
    fillAndAccept();
    await screen.findByText(/pagas en el lugar el día de tu cita/i, undefined, SLOW);

    fireEvent.click(screen.getByRole('button', { name: /^reservar$/i }));

    expect(await screen.findByText('No pudimos completar la solicitud', undefined, SLOW)).toBeInTheDocument();
    expect(screen.getByText(/horario elegido/i)).toBeInTheDocument();
  });
});
