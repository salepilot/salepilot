import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '@/mocks/db';
import { Bookings, BookingDetail } from '@/features/bookings';
import { BookingEventNotice, WaitlistEventNotice } from '@/features/conversations/components/BookingEventNotice';
import type { MessageViewModel } from '@/features/conversations/api/mappers';
import { TestDataRouter } from './TestDataRouter';

let currentRole: 'owner' | 'viewer' = 'owner';
const SLOW = { timeout: 12000 };

vi.mock('@/shared/session', () => ({
  useSession: () => ({
    user: { id: 'usr_1', email: 'a@b.co', fullName: 'Ana', role: currentRole, tenantId: 'tenant_1' },
    isAuthenticated: true,
  }),
}));

const stubDesktop = (matches: boolean) => {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
    onchange: null,
  }));
};

const renderAgenda = (path: string) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <TestDataRouter initialEntries={[path]}>
        <Routes>
          <Route path="/bookings" element={<Bookings />} />
          <Route path="/bookings/:id" element={<BookingDetail />} />
        </Routes>
      </TestDataRouter>
    </QueryClientProvider>,
  );
};

const SEED_ID = 'bk_seed_1';

describe('Panel: agenda', () => {
  beforeEach(() => {
    currentRole = 'owner';
    stubDesktop(false);
  });
  afterEach(() => vi.restoreAllMocks());

  it('lista las reservas con su estado y el total, y se abre desde la tarjeta', async () => {
    renderAgenda('/bookings');
    expect(await screen.findByRole('heading', { level: 1, name: /agenda/i })).toBeInTheDocument();
    expect(await screen.findByText('RES-000001', undefined, SLOW)).toBeInTheDocument();
    expect(screen.getByText('Laura Gómez')).toBeInTheDocument();
    expect(screen.getAllByText(/confirmada/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/mostrando 2 reservas/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /abrir reserva res-000001/i }));
    expect(await screen.findByRole('heading', { level: 1, name: /reserva res-000001/i }, SLOW)).toBeInTheDocument();
  });

  it('desde 1024 px muestra la tabla con columnas ordenables y el nombre enlaza a la ficha', async () => {
    stubDesktop(true);
    renderAgenda('/bookings');
    expect(await screen.findByRole('columnheader', { name: /fecha y hora/i }, SLOW)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'RES-000001' })).toHaveAttribute('href', `/bookings/${SEED_ID}`);
  });

  it('filtra por búsqueda y por estado desde la dirección y permite limpiar', async () => {
    renderAgenda('/bookings?q=esteban');
    expect(await screen.findByText('RES-000002', undefined, SLOW)).toBeInTheDocument();
    expect(screen.queryByText('RES-000001')).not.toBeInTheDocument();

    renderAgenda('/bookings?status=cancelled');
    expect(await screen.findByText(/no hay reservas con esos filtros/i, undefined, SLOW)).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: /limpiar filtros/i })[0] as HTMLElement);
    expect(await screen.findAllByText('RES-000001', undefined, SLOW)).not.toHaveLength(0);
  });

  it('un error de red muestra el mensaje con reintento', async () => {
    const { server } = await import('@/mocks/server');
    const { http, HttpResponse } = await import('msw');
    server.use(http.get('/api/v1/bookings', () => HttpResponse.json({ code: 'server_error', message: 'Caído', requestId: 'req_x' }, { status: 500 })));
    renderAgenda('/bookings');
    expect(await screen.findByText(/no pudimos cargar la agenda/i, undefined, SLOW)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /reintentar/i })).toBeInTheDocument();
  });
});

describe('Panel: detalle de la reserva', () => {
  beforeEach(() => {
    currentRole = 'owner';
    stubDesktop(false);
  });

  it('muestra cliente, cita, cobro y origen', async () => {
    renderAgenda(`/bookings/${SEED_ID}`);
    expect(await screen.findByRole('heading', { level: 1, name: /reserva res-000001/i }, SLOW)).toBeInTheDocument();
    expect(screen.getByText('Taller de manualidades para niños')).toBeInTheDocument();
    expect(screen.getByText('Laura Gómez')).toBeInTheDocument();
    expect(screen.getAllByText(/180\.000/).length).toBeGreaterThan(0);
    expect(screen.getByText('Pagada')).toBeInTheDocument();
    expect(screen.getByText('Tienda')).toBeInTheDocument();
  });

  it('una reserva que no existe dice que no se encontró', async () => {
    renderAgenda('/bookings/bk_no_existe');
    expect(await screen.findByRole('heading', { level: 1, name: /no encontramos esta reserva/i }, SLOW)).toBeInTheDocument();
  });

  it('cancelar exige el motivo, pide confirmación y deja la reserva cancelada por el negocio', async () => {
    renderAgenda(`/bookings/${SEED_ID}`);
    fireEvent.click(await screen.findByRole('button', { name: /^cancelar reserva$/i }, SLOW));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent(/¿cancelar la reserva\?/i);

    fireEvent.click(within(dialog).getByRole('button', { name: /^cancelar reserva$/i }));
    expect(await within(dialog).findByText(/escribe el motivo/i)).toBeInTheDocument();
    expect(db.bookings.bookings.find((record) => record.id === SEED_ID)?.status).toBe('confirmed');

    fireEvent.change(within(dialog).getByLabelText(/motivo/i), { target: { value: 'El grupo se canceló' } });
    fireEvent.click(within(dialog).getByRole('button', { name: /^cancelar reserva$/i }));
    expect(await screen.findByText(/^reserva cancelada\.$/i, undefined, SLOW)).toBeInTheDocument();
    expect(db.bookings.bookings.find((record) => record.id === SEED_ID)).toMatchObject({ status: 'cancelled', cancelledBy: 'business', cancelReason: 'El grupo se canceló' });
    await waitFor(() => expect(screen.queryByRole('button', { name: /^cancelar reserva$/i })).not.toBeInTheDocument());
  });

  it('reprogramar muestra los horarios de la agenda y mueve la reserva', async () => {
    renderAgenda(`/bookings/${SEED_ID}`);
    fireEvent.click(await screen.findByRole('button', { name: /^reprogramar$/i }, SLOW));
    const dialog = await screen.findByRole('dialog');
    const before = db.bookings.bookings.find((record) => record.id === SEED_ID)?.startsAt;

    const firstTime = await waitFor(() => {
      const found = Array.from(dialog.querySelectorAll('button')).find((button) => /\d{1,2}:\d{2}\s?[ap]\./i.test(button.textContent ?? '') && button.getAttribute('aria-pressed') === 'false');
      if (!found) throw new Error('sin horarios');
      return found;
    }, SLOW);
    fireEvent.click(firstTime);
    fireEvent.click(within(dialog).getByRole('button', { name: /confirmar nuevo horario/i }));
    expect(await screen.findByText(/reserva reprogramada\./i, undefined, SLOW)).toBeInTheDocument();
    expect(db.bookings.bookings.find((record) => record.id === SEED_ID)?.startsAt).not.toBe(before);
  });

  it('con el rol de solo lectura no hay acciones', async () => {
    currentRole = 'viewer';
    renderAgenda(`/bookings/${SEED_ID}`);
    await screen.findByRole('heading', { level: 1, name: /reserva res-000001/i }, SLOW);
    expect(screen.queryByRole('button', { name: /^cancelar reserva$/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^reprogramar$/i })).not.toBeInTheDocument();
  });
});

const baseMessage: MessageViewModel = {
  id: 'msg_1',
  conversationId: 'conv_1',
  author: 'system',
  type: 'booking_event',
  text: '',
  mediaUrl: null,
  status: null,
  createdAt: new Date('2026-11-03T15:00:00Z'),
};

describe('Chat: avisos de reservas y lista de espera', () => {
  it('el aviso de una reserva creada dice qué servicio y cuándo, y enlaza a la reserva', () => {
    render(
      <MemoryRouter>
        <BookingEventNotice
          message={{ ...baseMessage, bookingEvent: { bookingId: 'bk_9', bookingNumber: 'RES-000009', kind: 'created', status: 'confirmed', previousStatus: null, serviceName: 'Club de juego semanal', startsAt: '2026-11-05T10:00:00-05:00' } }}
        />
      </MemoryRouter>,
    );
    expect(screen.getByText(/se creó la reserva res-000009: club de juego semanal/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /ver reserva/i })).toHaveAttribute('href', '/bookings/bk_9');
  });

  it('un cambio de estado cuenta de qué estado a cuál', () => {
    render(
      <MemoryRouter>
        <BookingEventNotice
          message={{ ...baseMessage, bookingEvent: { bookingId: 'bk_9', bookingNumber: 'RES-000009', kind: 'status_changed', status: 'cancelled', previousStatus: 'confirmed', serviceName: 'Club', startsAt: '2026-11-05T10:00:00-05:00' } }}
        />
      </MemoryRouter>,
    );
    expect(screen.getByText(/pasó de confirmada a cancelada/i)).toBeInTheDocument();
  });

  it('los avisos de la lista de espera cubren el ofrecimiento y el cierre; solo «reservado» enlaza a la reserva', () => {
    const event = { waitlistId: 'wl_1', serviceName: 'Taller', startsAt: '2026-11-05T10:00:00-05:00', offerExpiresAt: '2026-11-04T11:00:00-05:00', bookingId: null } as const;
    const { rerender } = render(
      <MemoryRouter>
        <WaitlistEventNotice message={{ ...baseMessage, type: 'waitlist_event', waitlistEvent: { ...event, kind: 'offered', status: 'offered' } }} />
      </MemoryRouter>,
    );
    expect(screen.getByText(/se le ofreció el cupo de taller/i)).toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();

    rerender(
      <MemoryRouter>
        <WaitlistEventNotice message={{ ...baseMessage, type: 'waitlist_event', waitlistEvent: { ...event, kind: 'booked', status: 'booked', bookingId: 'bk_9' } }} />
      </MemoryRouter>,
    );
    expect(screen.getByText(/aceptó el cupo de taller/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /ver reserva/i })).toHaveAttribute('href', '/bookings/bk_9');
  });
});
