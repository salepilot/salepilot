import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { db } from '@/mocks/db';
import { ProductDetailPage } from '@/features/storefront/pages/ProductDetailPage';
import { BookingPage } from '@/features/storefront/pages/BookingPage';
import { ServicesPanel } from '@/features/bookings/components/setup/ServicesPanel';

const SLOW = { timeout: 12000 };
const TIME_BUTTON = /\d{1,2}:\d{2}\s?[ap]\./i;
const NIGHT = [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ weekday, intervals: [{ start: '19:00', end: '23:00' }] }));

const productId = (slug: string): string => db.products.find((product) => product.slug === slug)?.id ?? '';

const makeEvent = (slug: string) => {
  const id = productId(slug);
  const current = db.bookings.services[id];
  if (!current) throw new Error('Servicio de prueba ausente');
  db.bookings.services[id] = { ...current, kind: 'event', ownHours: NIGHT, durationMinutes: 120, bufferMinutes: 60, capacityPerSlot: 1, maxParticipantsPerBooking: 1, paymentMode: 'on_site', depositPercent: null, professionalIds: [], allowsRecurrence: false };
};

const renderStore = (path: string) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/p/:slug" element={<ProductDetailPage />} />
          <Route path="/reservas/:id" element={<BookingPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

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

afterEach(() => db.reset());

describe('Eventos (shows, hora loca)', () => {
  it('la tienda pide el lugar, presenta el precio como «desde» y deja la solicitud por confirmar', async () => {
    makeEvent('club-juego-semanal');
    renderStore('/p/club-juego-semanal');
    expect(await screen.findByRole('heading', { level: 2, name: /solicita tu evento/i }, SLOW)).toBeInTheDocument();
    await pickFirstSlot();
    fireEvent.change(screen.getByLabelText(/nombre completo/i), { target: { value: 'María Torres' } });
    fireEvent.change(screen.getByLabelText(/^teléfono/i), { target: { value: '+573001234567' } });
    fireEvent.click(screen.getByRole('checkbox', { name: /acepto la política/i }));
    expect(await screen.findByText(/precio «desde»/i, undefined, SLOW)).toBeInTheDocument();

    // Sin lugar no se envía nada.
    fireEvent.click(screen.getByRole('button', { name: /solicitar evento/i }));
    expect(await screen.findByText(/escribe la dirección del evento/i)).toBeInTheDocument();
    expect(screen.getByText(/escribe la ciudad del evento/i)).toBeInTheDocument();
    expect(db.bookings.bookings.filter((record) => record.productId === productId('club-juego-semanal'))).toHaveLength(0);

    fireEvent.change(screen.getByLabelText(/dirección del evento/i), { target: { value: 'Calle 10 # 20-30, salón comunal' } });
    fireEvent.change(screen.getByLabelText(/^ciudad/i), { target: { value: 'Medellín' } });
    fireEvent.click(screen.getByRole('button', { name: /solicitar evento/i }));

    expect(await screen.findByRole('heading', { level: 1, name: /tu reserva res-/i }, SLOW)).toBeInTheDocument();
    expect(screen.getByText(/calle 10 # 20-30, salón comunal, medellín/i)).toBeInTheDocument();
    expect(screen.queryByText(/reserva confirmada/i)).not.toBeInTheDocument();
    const saved = db.bookings.bookings.find((record) => record.productId === productId('club-juego-semanal') && record.venue);
    expect(saved?.status).toBe('pending_confirmation');
  });

  it('desde el panel se activan varios productos del catálogo como evento de una vez', async () => {
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <ServicesPanel canEdit />
      </QueryClientProvider>,
    );
    const ids = ['taller-manualidades-ninos', 'asesoria-personalizada-regalos'].map(productId);
    fireEvent.click(await screen.findByRole('checkbox', { name: /elegir taller de manualidades/i }, SLOW));
    fireEvent.click(screen.getByRole('checkbox', { name: /elegir asesoría personalizada/i }));
    fireEvent.click(screen.getByRole('button', { name: /activar como evento \(2\)/i }));

    expect(await screen.findByText(/2 de 2 servicios activados como evento/i, undefined, SLOW)).toBeInTheDocument();
    for (const id of ids) {
      expect(db.bookings.services[id]).toMatchObject({ kind: 'event', isEnabled: true, durationMinutes: 120, bufferMinutes: 60, paymentMode: 'on_site' });
    }
  });
});
