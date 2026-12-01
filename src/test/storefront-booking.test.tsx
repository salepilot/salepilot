import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { components } from '@/shared/api';
import { db } from '@/mocks/db';
import { enableOnlineBookingPayments } from './onlineBookingFixtures';
import { ProductDetailPage } from '@/features/storefront/pages/ProductDetailPage';
import { BookingPage } from '@/features/storefront/pages/BookingPage';
import { WaitlistPage } from '@/features/storefront/pages/WaitlistPage';
import { ProductCard } from '@/shared/ui/commerce/organisms/ProductCard';
import { dateKeyOf, formatDayLong } from '@/shared/commerce/bookingTime';

type Schemas = components['schemas'];
type Json = Record<string, unknown>;

const SLOW = { timeout: 12000 };
const DAY = 86400000;
let keyCounter = 0;

const call = async (method: string, path: string, body?: unknown, headers: Record<string, string> = {}) => {
  const res = await fetch(`/api/v1${path}`, {
    method,
    headers: { 'content-type': 'application/json', ...headers },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  return { status: res.status, body: (await res.json().catch(() => ({}))) as Json };
};

const LocationProbe = () => <output data-testid="location">{useLocation().pathname}</output>;

const renderAt = (path: string) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <LocationProbe />
        <Routes>
          <Route path="/p/:slug" element={<ProductDetailPage />} />
          <Route path="/reservas/:id" element={<BookingPage />} />
          <Route path="/espera/:id" element={<WaitlistPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
};

const productId = (slug: string): string => db.products.find((product) => product.slug === slug)?.id ?? '';
const keyOfDay = (offset: number): string => new Date(Date.now() - 5 * 3600000 + offset * DAY).toISOString().slice(0, 10);

/** Crea y abre una reserva de un servicio contra el simulador, para probar la página de la reserva. */
const seedBooking = async (slug: string, extra: Json = {}) => {
  const availability = await call('GET', `/store/services/${slug}/availability?from=${keyOfDay(4)}&to=${keyOfDay(14)}`);
  const slots = availability.body['slots'] as Schemas['StoreSlot'][];
  const created = await call(
    'POST',
    '/store/bookings',
    { productId: productId(slug), startsAt: slots[0]?.startsAt, participants: 1, customer: { fullName: 'Ana Prueba', phone: '+573009998877' }, acceptedPrivacy: true, ...extra },
    { 'Idempotency-Key': `seed_${++keyCounter}` },
  );
  const booking = created.body['booking'] as Schemas['StoreBooking'];
  return { booking, token: String(created.body['bookingAccessToken']), slots };
};

const open = (id: string, token: string) => call('POST', `/store/bookings/${id}/access-sessions`, { bookingAccessToken: token });

const TIME_BUTTON = /\d{1,2}:\d{2}\s?[ap]\./i;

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
      return free;
    }
    fireEvent.click(screen.getByRole('button', { name: /semana siguiente/i }));
  }
  throw new Error('No se encontró ningún horario con cupo');
};

const fillCustomer = (phone = '+573001234567') => {
  fireEvent.change(screen.getByLabelText(/nombre completo/i), { target: { value: 'María Torres' } });
  fireEvent.change(screen.getByLabelText(/^teléfono/i), { target: { value: phone } });
};

// Restaura el reloj real si una prueba lo fijó.
afterEach(() => {
  vi.useRealTimers();
});

describe('Tienda: reservar un servicio', () => {
  it('la ficha de un servicio ofrece el panel de reserva en lugar de «Agregar», y la tarjeta dice «Reservar»', async () => {
    renderAt('/p/club-juego-semanal');
    expect(await screen.findByRole('heading', { level: 2, name: /reserva tu cita/i }, SLOW)).toBeInTheDocument();
    // Un servicio con cita no tiene cantidad ni «Agregar al carrito»: se reserva.
    expect(screen.queryByText(/^cantidad$/i)).not.toBeInTheDocument();
  });

  it('la tarjeta de un servicio ofrece «Reservar»', () => {
    const { container } = render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <ProductCard product={{ id: 'p', name: 'Club', slug: 'club', priceCop: 18000, price: { amount: 18000, currency: 'COP', formatted: '$18.000' }, isAvailable: true, imageUrl: '', isBookable: true }} />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect(container.querySelector('button')).toHaveTextContent(/reservar/i);
  });

  it('muestra los errores en español antes de enviar nada', async () => {
    renderAt('/p/club-juego-semanal');
    await screen.findByRole('heading', { level: 2, name: /reserva tu cita/i }, SLOW);
    fireEvent.click(screen.getByRole('button', { name: /^reservar$/i }));
    expect(await screen.findByText(/escribe tu nombre completo/i)).toBeInTheDocument();
    expect(screen.getByText(/teléfono válido con indicativo/i)).toBeInTheDocument();
    expect(screen.getByText(/aceptar la política de datos/i)).toBeInTheDocument();
    expect(screen.getByText(/elige fecha y hora/i)).toBeInTheDocument();
    expect(db.bookings.bookings.filter((record) => record.productId === productId('club-juego-semanal'))).toHaveLength(0);
  });

  it('reserva con pago en el lugar: elige horario, deja sus datos y llega a su reserva confirmada', async () => {
    renderAt('/p/club-juego-semanal');
    await pickFirstSlot();
    fillCustomer();
    expect(await screen.findByText(/pagas en el lugar el día de tu cita/i, undefined, SLOW)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('checkbox', { name: /acepto la política/i }));
    fireEvent.click(screen.getByRole('button', { name: /^reservar$/i }));

    expect(await screen.findByRole('heading', { level: 1, name: /tu reserva res-/i }, SLOW)).toBeInTheDocument();
    expect(screen.getByText(/reserva confirmada/i)).toBeInTheDocument();
    expect(screen.getByTestId('location').textContent).toMatch(/^\/reservas\/bk_/);
    expect(db.bookings.bookings.find((record) => record.contactPhone === '+573001234567')).toMatchObject({ status: 'confirmed', source: 'store' });
  });

  it('una ficha abierta desde el asistente conserva la conversación al reservar', async () => {
    renderAt('/p/club-juego-semanal?conversationId=conv_store_ui_test');
    await pickFirstSlot();
    fillCustomer('+573001239999');
    fireEvent.click(await screen.findByRole('checkbox', { name: /acepto la política/i }));
    fireEvent.click(screen.getByRole('button', { name: /^reservar$/i }));

    expect(await screen.findByRole('heading', { level: 1, name: /tu reserva res-/i }, SLOW)).toBeInTheDocument();
    expect(db.bookings.bookings.find((record) => record.contactPhone === '+573001239999')).toMatchObject({
      source: 'assistant',
      conversationId: 'conv_store_ui_test',
    });
  });

  it('un horario lleno ofrece la lista de espera y deja a la persona en la fila', async () => {
    renderAt('/p/taller-manualidades-ninos');
    await screen.findByRole('button', { name: /semana siguiente/i }, SLOW);
    // Ir a la semana y al día del taller lleno de la siembra.
    const seededDay = formatDayLong(dateKeyOf(db.bookings.bookings[0]?.startsAt ?? ''));
    for (let attempt = 0; attempt < 6; attempt += 1) {
      try {
        // El día solo se puede pulsar cuando ya llegaron los horarios de la semana.
        const dayButton = await waitFor(
          () => {
            const found = screen.getByRole('button', { name: new RegExp(seededDay, 'i') });
            if (found.hasAttribute('disabled')) throw new Error('día sin horarios todavía');
            return found;
          },
          { timeout: 3000 },
        );
        fireEvent.click(dayButton);
        break;
      } catch {
        fireEvent.click(screen.getByRole('button', { name: /semana siguiente/i }));
      }
    }
    const full = await waitFor(() => {
      const button = screen.queryAllByRole('button', { name: TIME_BUTTON }).find((candidate) => /lleno/i.test(candidate.textContent ?? ''));
      if (!button) throw new Error('sin horario lleno');
      return button;
    }, SLOW);
    fireEvent.click(full);
    expect(await screen.findByText(/ese horario está lleno/i)).toBeInTheDocument();
    fillCustomer('+573005550000');
    fireEvent.click(screen.getByRole('checkbox', { name: /acepto la política/i }));
    fireEvent.click(screen.getByRole('button', { name: /unirme a la lista de espera/i }));

    expect(await screen.findByRole('heading', { level: 1, name: /lista de espera/i }, SLOW)).toBeInTheDocument();
    expect(screen.getByText(/estás en la lista de espera/i)).toBeInTheDocument();
    expect(screen.getByText(/tu lugar en la fila: 1/i)).toBeInTheDocument();
  });
});

describe('Tienda: página de la reserva', () => {
  it('muestra el detalle, el total exacto y lo que se paga en el lugar', async () => {
    const { booking, token } = await seedBooking('club-juego-semanal', { participants: 2 });
    await open(booking.id, token);
    renderAt(`/reservas/${booking.id}`);
    expect(await screen.findByRole('heading', { level: 1, name: new RegExp(booking.bookingNumber) }, SLOW)).toBeInTheDocument();
    expect(screen.getByText('Club de juego semanal')).toBeInTheDocument();
    expect(screen.getAllByText(/36\.000/).length).toBeGreaterThan(0);
    expect(screen.getByText(/por pagar en el lugar/i)).toBeInTheDocument();
  });

  it('sin la sesión de acceso pide abrir el enlace de confirmación', async () => {
    const { booking } = await seedBooking('club-juego-semanal');
    renderAt(`/reservas/${booking.id}`);
    expect(await screen.findByText(/abre el enlace de confirmación/i, undefined, SLOW)).toBeInTheDocument();
  });

  it('el enlace con token abre la sesión y quita el token de la dirección', async () => {
    const { booking, token } = await seedBooking('club-juego-semanal');
    renderAt(`/reservas/${booking.id}?token=${token}`);
    expect(await screen.findByRole('heading', { level: 1, name: new RegExp(booking.bookingNumber) }, SLOW)).toBeInTheDocument();
    expect(screen.getByTestId('location').textContent).toBe(`/reservas/${booking.id}`);
  });

  it('cancelar pide confirmación, libera el horario y deja la reserva cancelada', async () => {
    const { booking, token } = await seedBooking('club-juego-semanal');
    await open(booking.id, token);
    renderAt(`/reservas/${booking.id}`);
    fireEvent.click(await screen.findByRole('button', { name: /^cancelar reserva$/i }, SLOW));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent(/¿cancelar la reserva\?/i);
    fireEvent.click(Array.from(dialog.querySelectorAll('button')).find((button) => /cancelar reserva/i.test(button.textContent ?? '')) as HTMLButtonElement);
    expect(await screen.findByText(/^reserva cancelada$/i, undefined, SLOW)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^cancelar reserva$/i })).not.toBeInTheDocument();
  });

  it('en una serie pregunta qué citas cancelar', async () => {
    const { booking, token } = await seedBooking('club-juego-semanal', { recurrence: { frequency: 'weekly', occurrences: 3 } });
    await open(booking.id, token);
    renderAt(`/reservas/${booking.id}`);
    expect(await screen.findByText(/cita 1 de 3/i, undefined, SLOW)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^cancelar reserva$/i }));
    expect(await screen.findByRole('radio', { name: /esta y las siguientes/i })).toBeInTheDocument();
  });

  it('reprogramar muestra los horarios y cambia la fecha de la reserva', async () => {
    // Los horarios libres dependen de la hora: por la tarde casi no quedan «hoy». Se fija un martes a las 9:00 (Bogotá);
    // solo se simula Date, así MSW y los temporizadores de la prueba siguen siendo reales.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-17T14:00:00Z'));
    const { booking, token } = await seedBooking('club-juego-semanal');
    await open(booking.id, token);
    renderAt(`/reservas/${booking.id}`);
    fireEvent.click(await screen.findByRole('button', { name: /^reprogramar$/i }, SLOW));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent(/elige un nuevo horario/i);
    const times = await waitFor(() => {
      const found = Array.from(dialog.querySelectorAll('button')).filter((button) => TIME_BUTTON.test(button.textContent ?? ''));
      if (found.length < 2) throw new Error('sin horarios');
      return found;
    }, SLOW);
    fireEvent.click(times[times.length - 1] as HTMLButtonElement);
    fireEvent.click(Array.from(dialog.querySelectorAll('button')).find((button) => /confirmar nuevo horario/i.test(button.textContent ?? '')) as HTMLButtonElement);
    await waitFor(() => expect(db.bookings.bookings.find((record) => record.id === booking.id)?.rescheduleCount).toBe(1), SLOW);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument(), SLOW);
  });

  it('con pago pendiente se consulta sola hasta que el servidor confirma el pago', async () => {
    enableOnlineBookingPayments();
    db.bookings.autoPayAfterMs = null;
    const { booking, token } = await seedBooking('taller-manualidades-ninos');
    expect(booking.status).toBe('pending_payment');
    await open(booking.id, token);
    renderAt(`/reservas/${booking.id}`);
    expect(await screen.findByText(/esperando tu pago/i, undefined, SLOW)).toBeInTheDocument();
    db.bookings.autoPayAfterMs = 0;
    expect(await screen.findByText(/reserva confirmada/i, undefined, { timeout: 9000 })).toBeInTheDocument();
  }, 20000);
});

describe('Tienda: lista de espera', () => {
  const joinFullSlot = async () => {
    const availability = await call('GET', `/store/services/taller-manualidades-ninos/availability?from=${keyOfDay(1)}&to=${keyOfDay(14)}&includeFull=true`);
    const full = (availability.body['slots'] as Schemas['StoreSlot'][]).find((slot) => slot.canJoinWaitlist);
    const joined = await call(
      'POST',
      '/store/services/taller-manualidades-ninos/waitlist',
      { startsAt: full?.startsAt, participants: 1, customer: { fullName: 'Luis Espera', phone: '+573007770000' }, acceptedPrivacy: true },
      { 'Idempotency-Key': `wl_${++keyCounter}` },
    );
    const entry = joined.body['entry'] as Schemas['StoreWaitlistEntry'];
    await call('POST', `/store/waitlist/${entry.id}/access-sessions`, { waitlistAccessToken: String(joined.body['waitlistAccessToken']) });
    return entry;
  };

  it('con una oferta vigente la persona la acepta y llega a su reserva', async () => {
    db.bookings.autoPayAfterMs = null;
    const entry = await joinFullSlot();
    await call('PUT', '/bookings/bk_seed_1/status', { status: 'cancelled', reason: 'Imprevisto' });
    renderAt(`/espera/${entry.id}`);
    expect(await screen.findByText(/se liberó un cupo/i, undefined, SLOW)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /reservar este horario/i }));
    expect(await screen.findByRole('heading', { level: 1, name: /tu reserva res-/i }, SLOW)).toBeInTheDocument();
  });

  it('salir de la lista pide confirmación', async () => {
    const entry = await joinFullSlot();
    renderAt(`/espera/${entry.id}`);
    fireEvent.click(await screen.findByRole('button', { name: /^salir de la lista$/i }, SLOW));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent(/¿salir de la lista de espera\?/i);
    fireEvent.click(Array.from(dialog.querySelectorAll('button')).find((button) => /salir de la lista/i.test(button.textContent ?? '')) as HTMLButtonElement);
    expect(await screen.findByText(/saliste de la lista/i, undefined, SLOW)).toBeInTheDocument();
  });
});
