import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '@/mocks/db';
import { Bookings, BookingDetail, BookingNew } from '@/features/bookings';
import { dateKeyOf, startOfWeekKey } from '@/shared/commerce/bookingTime';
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
          <Route path="/bookings/new" element={<BookingNew />} />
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
    renderAgenda('/bookings?q=camila');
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

const call = async (method: string, path: string, body?: unknown, headers: Record<string, string> = {}) => {
  const res = await fetch(`/api/v1${path}`, {
    method,
    headers: { 'content-type': 'application/json', ...headers },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  return { status: res.status, body: (await res.json().catch(() => ({}))) as Record<string, unknown> };
};

describe('Panel: calendario y lista de espera', () => {
  beforeEach(() => {
    currentRole = 'owner';
    stubDesktop(false);
  });

  it('el calendario muestra la semana de la reserva, enlaza a su ficha y cambia de semana', async () => {
    const seed = db.bookings.bookings.find((record) => record.id === SEED_ID);
    const week = startOfWeekKey(dateKeyOf(seed?.startsAt ?? ''));
    renderAgenda(`/bookings?view=calendar&week=${week}&day=${dateKeyOf(seed?.startsAt ?? '')}`);
    const link = await screen.findByRole('link', { name: /laura gómez/i }, SLOW);
    expect(link).toHaveAttribute('href', `/bookings/${SEED_ID}`);
    // Vista compacta: siete días seleccionables y el detalle del día elegido.
    expect(screen.getAllByRole('button', { name: /reserva(s)?$/i })).toHaveLength(7);
    expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(1);

    const range = screen.getByText(/ al /i, { selector: 'p' }).textContent;
    fireEvent.click(screen.getByRole('button', { name: /semana siguiente/i }));
    await waitFor(() => expect(screen.getByText(/ al /i, { selector: 'p' }).textContent).not.toBe(range));
    expect(screen.queryByRole('link', { name: /laura gómez/i })).not.toBeInTheDocument();
  });

  it('en pantalla ancha monta solo la rejilla semanal', async () => {
    stubDesktop(true);
    const seed = db.bookings.bookings.find((record) => record.id === SEED_ID);
    const week = startOfWeekKey(dateKeyOf(seed?.startsAt ?? ''));
    renderAgenda(`/bookings?view=calendar&week=${week}`);
    expect(await screen.findAllByRole('heading', { level: 3 }, SLOW)).toHaveLength(7);
    expect(screen.getAllByRole('link', { name: /laura gómez/i })).toHaveLength(1);
  });

  it('el calendario respeta el filtro de estado y permite quitarlo', async () => {
    const seed = db.bookings.bookings.find((record) => record.id === SEED_ID);
    const day = dateKeyOf(seed?.startsAt ?? '');
    const week = startOfWeekKey(day);
    renderAgenda(`/bookings?view=calendar&status=cancelled&week=${week}&day=${day}`);

    expect(await screen.findByRole('button', { name: /quitar filtros/i }, SLOW)).toBeInTheDocument();
    expect(screen.getByText(/estado «cancelada»/i)).toBeInTheDocument();
    expect(await screen.findByText(/no hay reservas este día/i, undefined, SLOW)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /quitar filtros/i }));
    await waitFor(() => expect(screen.queryByRole('button', { name: /quitar filtros/i })).not.toBeInTheDocument());
    expect(await screen.findByRole('link', { name: /laura gómez/i }, SLOW)).toBeInTheDocument();
  });

  it('ofrece agendar desde el día seleccionado con la fecha preseleccionada', async () => {
    const seed = db.bookings.bookings.find((record) => record.id === SEED_ID);
    const day = dateKeyOf(seed?.startsAt ?? '');
    const week = startOfWeekKey(day);
    renderAgenda(`/bookings?view=calendar&week=${week}&day=${day}`);

    const addLink = await screen.findByRole('link', { name: /agendar para el/i }, SLOW);
    expect(addLink).toHaveAttribute('href', `/bookings/new?day=${day}`);
  });

  it('en pantalla ancha, un hueco vacío enlaza a crear con la fecha y la hora', async () => {
    stubDesktop(true);
    const seed = db.bookings.bookings.find((record) => record.id === SEED_ID);
    const week = startOfWeekKey(dateKeyOf(seed?.startsAt ?? ''));
    renderAgenda(`/bookings?view=calendar&week=${week}`);

    const addLinks = await screen.findAllByRole('link', { name: /agendar el/i }, SLOW);
    expect(addLinks.length).toBeGreaterThan(0);
    for (const link of addLinks) expect(link.getAttribute('href')).toMatch(/^\/bookings\/new\?day=/);
  });

  it('un vacío en el calendario lo dice y la vista de lista sigue disponible', async () => {
    renderAgenda('/bookings?view=calendar&week=2030-01-07');
    expect(await screen.findAllByText(/no hay reservas este día/i, undefined, SLOW)).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: /^lista$/i }));
    expect(await screen.findByText('RES-000001', undefined, SLOW)).toBeInTheDocument();
  });

  it('la lista de espera vacía lo explica', async () => {
    renderAgenda('/bookings?tab=waitlist');
    expect(await screen.findByText(/nadie está en la lista de espera/i, undefined, SLOW)).toBeInTheDocument();
  });

  const joinFullSlot = async (phone: string, name: string, key: string) => {
    const days = (offset: number) => new Date(Date.now() - 5 * 3600000 + offset * 86400000).toISOString().slice(0, 10);
    const availability = await call('GET', `/store/services/taller-manualidades-ninos/availability?from=${days(1)}&to=${days(14)}&includeFull=true`);
    const full = (availability.body['slots'] as { startsAt: string; canJoinWaitlist: boolean }[]).find((slot) => slot.canJoinWaitlist);
    await call(
      'POST',
      '/store/services/taller-manualidades-ninos/waitlist',
      { startsAt: full?.startsAt, participants: 1, customer: { fullName: name, phone }, acceptedPrivacy: true },
      { 'Idempotency-Key': key },
    );
  };

  it('muestra a quien espera y permite sacarlo con confirmación', async () => {
    await joinFullSlot('+573007770000', 'Luis Espera', 'wl_panel_1');

    renderAgenda('/bookings?tab=waitlist');
    expect(await screen.findByText('Luis Espera', undefined, SLOW)).toBeInTheDocument();
    expect(screen.getAllByText('En espera').length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('button', { name: /sacar a luis espera de la lista/i }));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent(/¿sacar a esta persona de la lista\?/i);
    fireEvent.click(within(dialog).getByRole('button', { name: /^sacar de la lista$/i }));
    expect(await screen.findByText(/persona retirada de la lista/i, undefined, SLOW)).toBeInTheDocument();
    expect(db.bookings.waitlist[0]?.status).toBe('cancelled');
  });

  it('con rol de solo lectura no ofrece sacar a nadie de la lista de espera', async () => {
    await joinFullSlot('+573007770001', 'Luis Solo Lee', 'wl_panel_2');
    currentRole = 'viewer';
    renderAgenda('/bookings?tab=waitlist');
    expect(await screen.findByText('Luis Solo Lee', undefined, SLOW)).toBeInTheDocument();
    expect(screen.getByText(/tu rol puede ver esta sección/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /sacar a luis solo lee/i })).not.toBeInTheDocument();
  });
});

describe('Panel: nueva reserva', () => {
  beforeEach(() => {
    currentRole = 'owner';
    stubDesktop(false);
  });

  it('el botón «Nueva reserva» aparece a quien puede crear', async () => {
    renderAgenda('/bookings');
    expect(await screen.findByRole('link', { name: /nueva reserva/i })).toHaveAttribute('href', '/bookings/new');
  });

  it('con el rol de solo lectura no se ofrece crear', async () => {
    currentRole = 'viewer';
    renderAgenda('/bookings');
    await screen.findByRole('heading', { level: 1, name: /agenda/i });
    expect(screen.queryByRole('link', { name: /nueva reserva/i })).not.toBeInTheDocument();
  });

  it('muestra los errores en español antes de enviar nada', async () => {
    renderAgenda('/bookings/new');
    await screen.findByLabelText(/^servicio/i, undefined, SLOW);
    fireEvent.click(screen.getByRole('button', { name: /^crear reserva$/i }));
    expect(await screen.findByText(/escribe el nombre completo/i)).toBeInTheDocument();
    expect(screen.getByText(/teléfono válido con indicativo/i)).toBeInTheDocument();
    expect(db.bookings.bookings.filter((record) => record.source === 'panel')).toHaveLength(0);
  });

  it('crea la reserva eligiendo servicio, horario y datos, y abre su ficha', async () => {
    renderAgenda('/bookings/new');
    const service = await screen.findByLabelText(/^servicio/i, undefined, SLOW);
    fireEvent.change(service, { target: { value: db.products.find((product) => product.slug === 'club-juego-semanal')?.id } });

    const time = await waitFor(() => {
      const found = screen.queryAllByRole('button', { name: /\d{1,2}:\d{2}\s?[ap]\./i }).find((button) => !/lleno/i.test(button.textContent ?? ''));
      if (!found) throw new Error('sin horarios');
      return found;
    }, SLOW);
    fireEvent.click(time);
    fireEvent.change(screen.getByLabelText(/nombre completo/i), { target: { value: 'Camilo Mostrador' } });
    fireEvent.change(screen.getByLabelText(/^teléfono/i), { target: { value: '+573004445577' } });
    fireEvent.click(screen.getByRole('button', { name: /^crear reserva$/i }));

    expect(await screen.findByRole('heading', { level: 1, name: /reserva res-/i }, SLOW)).toBeInTheDocument();
    expect(db.bookings.bookings.find((record) => record.contactPhone === '+573004445577')).toMatchObject({ source: 'panel', status: 'confirmed' });
  });
});

const baseMessage: MessageViewModel = {
  id: 'msg_1',
  conversationId: 'conv_1',
  author: 'system',
  type: 'booking_event',
  text: '',
  mediaUrl: null,
  sources: [],
  confidence: null,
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
