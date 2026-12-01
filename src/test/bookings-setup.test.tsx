import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Route, Routes } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '@/mocks/db';
import { enableOnlineBookingPayments } from './onlineBookingFixtures';
import { server } from '@/mocks/server';
import { Bookings } from '@/features/bookings';
import { validateClosures, validateWeeklyHours } from '@/features/bookings/model/agendaForms';
import { TestDataRouter } from './TestDataRouter';

let currentRole: 'owner' | 'viewer' = 'owner';
const SLOW = { timeout: 12000 };

vi.mock('@/shared/session', () => ({
  useSession: () => ({
    user: { id: 'usr_1', email: 'a@b.co', fullName: 'Ana', role: currentRole, tenantId: 'tenant_1' },
    isAuthenticated: true,
  }),
}));

const renderTab = (tab: string) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <TestDataRouter initialEntries={[`/bookings?tab=${tab}`]}>
        <Routes>
          <Route path="/bookings" element={<Bookings />} />
        </Routes>
      </TestDataRouter>
    </QueryClientProvider>,
  );
};

const SERVICE_NAME = 'Taller de manualidades para niños';

describe('Agenda: ajustes', () => {
  beforeEach(() => {
    currentRole = 'owner';
  });

  it('muestra las reglas vigentes y guarda un cambio con la versión nueva', async () => {
    const before = db.bookings.settings.version;
    renderTab('settings');
    const lead = await screen.findByLabelText(/antelación mínima/i, undefined, SLOW);
    fireEvent.change(lead, { target: { value: '90' } });
    fireEvent.click(screen.getByRole('button', { name: /guardar cambios/i }));
    expect(await screen.findByText(/cambios guardados/i, undefined, SLOW)).toBeInTheDocument();
    expect(db.bookings.settings.leadTimeMinutes).toBe(90);
    expect(db.bookings.settings.version).toBe(before + 1);
  });

  it('un número fuera de rango se corrige antes de enviar', async () => {
    renderTab('settings');
    const horizon = await screen.findByLabelText(/hasta cuántos días/i, undefined, SLOW);
    const version = db.bookings.settings.version;
    fireEvent.change(horizon, { target: { value: '0' } });
    fireEvent.click(screen.getByRole('button', { name: /guardar cambios/i }));
    expect((await screen.findAllByText(/número dentro del rango/i, undefined, SLOW)).length).toBeGreaterThan(0);
    expect(db.bookings.settings.version).toBe(version);
  });

  it('un horario con el fin antes del inicio se rechaza sin llamar al servidor', async () => {
    renderTab('settings');
    const start = await screen.findByLabelText(/lunes: inicio del intervalo 1/i, undefined, SLOW);
    const version = db.bookings.settings.version;
    fireEvent.change(start, { target: { value: '23:00' } });
    fireEvent.click(screen.getByRole('button', { name: /guardar cambios/i }));
    expect(await screen.findByText(/en lunes, cada intervalo debe terminar después de empezar/i, undefined, SLOW)).toBeInTheDocument();
    expect(db.bookings.settings.version).toBe(version);
  });

  it('si otra persona cambió la agenda ofrece recargar', async () => {
    server.use(http.put('/api/v1/bookings/settings', () => HttpResponse.json({ code: 'version_conflict', message: 'x', requestId: 'req_1' }, { status: 409 })));
    renderTab('settings');
    fireEvent.click(await screen.findByRole('button', { name: /guardar cambios/i }, SLOW));
    expect(await screen.findByText(/otra persona cambió esto/i, undefined, SLOW)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /recargar/i })).toBeInTheDocument();
  });

  it('si hay reservas fuera del nuevo horario las lista', async () => {
    server.use(
      http.put('/api/v1/bookings/settings', () =>
        HttpResponse.json({ code: 'bookings_outside_new_hours', message: 'x', requestId: 'req_2', details: { bookingIds: ['bk_seed_1', 'bk_seed_2'] } }, { status: 409 }),
      ),
    );
    renderTab('settings');
    fireEvent.click(await screen.findByRole('button', { name: /guardar cambios/i }, SLOW));
    expect(await screen.findByText(/reservas que quedarían fuera de este horario/i, undefined, SLOW)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'bk_seed_1' })).toHaveAttribute('href', '/bookings/bk_seed_1');
    expect(screen.getByRole('link', { name: 'bk_seed_2' })).toHaveAttribute('href', '/bookings/bk_seed_2');
  });

  it('cada reserva afectada muestra cliente, servicio y fecha para decidir sin abrirla', async () => {
    server.use(
      http.put('/api/v1/bookings/settings', () =>
        HttpResponse.json({ code: 'bookings_outside_new_hours', message: 'x', requestId: 'req_2', details: { bookingIds: ['bk_seed_1'] } }, { status: 409 }),
      ),
      http.get('/api/v1/bookings/bk_seed_1', () =>
        HttpResponse.json({ id: 'bk_seed_1', contactName: 'Laura Gómez', serviceName: 'Corte de cabello', startsAt: '2026-11-10T15:00:00-05:00' }),
      ),
    );
    renderTab('settings');
    fireEvent.click(await screen.findByRole('button', { name: /guardar cambios/i }, SLOW));
    const link = await screen.findByRole('link', { name: /laura gómez · corte de cabello/i }, SLOW);
    expect(link).toHaveAttribute('href', '/bookings/bk_seed_1');
  });

  it('sin permiso de edición todo queda en solo lectura', async () => {
    currentRole = 'viewer';
    renderTab('settings');
    expect(await screen.findByText(/tu rol puede ver esta sección/i, undefined, SLOW)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /guardar cambios/i })).not.toBeInTheDocument();
    expect(await screen.findByLabelText(/antelación mínima/i, undefined, SLOW)).toBeDisabled();
  });

  it('un error de red muestra el mensaje con reintento', async () => {
    server.use(http.get('/api/v1/bookings/settings', () => HttpResponse.json({ code: 'server_error', message: 'x', requestId: 'req_3' }, { status: 500 })));
    renderTab('settings');
    expect(await screen.findByText(/no pudimos cargar esta sección/i, undefined, SLOW)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /reintentar/i })).toBeInTheDocument();
  });
});

describe('Agenda: profesionales', () => {
  beforeEach(() => {
    currentRole = 'owner';
  });

  it('lista a los profesionales con su horario y permite crear uno nuevo', async () => {
    renderTab('professionals');
    const firstName = db.bookings.professionals[0]?.name ?? '';
    expect(await screen.findByText(firstName, undefined, SLOW)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /nuevo profesional/i }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: /guardar cambios/i }));
    expect(await within(dialog).findByText(/escribe el nombre/i)).toBeInTheDocument();

    fireEvent.change(within(dialog).getByLabelText(/nombre/i), { target: { value: 'Valeria Pardo' } });
    fireEvent.click(within(dialog).getByRole('button', { name: /guardar cambios/i }));
    expect(await screen.findByText(/profesional creado/i, undefined, SLOW)).toBeInTheDocument();
    expect(await screen.findByText('Valeria Pardo')).toBeInTheDocument();
    expect(db.bookings.professionals.some((professional) => professional.name === 'Valeria Pardo')).toBe(true);
  });

  it('desactivar a un profesional lo marca como inactivo', async () => {
    renderTab('professionals');
    const target = db.bookings.professionals[0];
    expect(target).toBeDefined();
    fireEvent.click(await screen.findByRole('button', { name: new RegExp(`editar a ${target?.name ?? ''}`, 'i') }, SLOW));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('switch', { name: /^activo/i }));
    fireEvent.click(within(dialog).getByRole('button', { name: /guardar cambios/i }));
    await waitFor(() => expect(db.bookings.professionals[0]?.isActive).toBe(false), SLOW);
  });

  it('sin permiso no hay botón para crear ni editar', async () => {
    currentRole = 'viewer';
    renderTab('professionals');
    expect(await screen.findByText(/tu rol puede ver esta sección/i, undefined, SLOW)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /nuevo profesional/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^editar a/i })).not.toBeInTheDocument();
  });
});

describe('Agenda: servicios reservables', () => {
  beforeEach(() => {
    currentRole = 'owner';
  });

  it('lista los productos con su estado y guarda los cambios de un servicio', async () => {
    renderTab('services');
    expect(await screen.findByText(SERVICE_NAME, undefined, SLOW)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: new RegExp(`configurar ${SERVICE_NAME}`, 'i') }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText(/duración/i), { target: { value: '75' } });
    fireEvent.click(within(dialog).getByRole('button', { name: /guardar cambios/i }));
    expect(await screen.findByText(/servicio guardado/i, undefined, SLOW)).toBeInTheDocument();
    const stored = Object.values(db.bookings.services).some((config) => config.durationMinutes === 75);
    expect(stored).toBe(true);
  });

  it('las personas por reserva no pueden superar el cupo', async () => {
    renderTab('services');
    fireEvent.click(await screen.findByRole('button', { name: new RegExp(`configurar ${SERVICE_NAME}`, 'i') }, SLOW));
    const dialog = await screen.findByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText(/personas que se atienden a la vez/i), { target: { value: '2' } });
    fireEvent.change(within(dialog).getByLabelText(/máximo de personas por reserva/i), { target: { value: '5' } });
    fireEvent.click(within(dialog).getByRole('button', { name: /guardar cambios/i }));
    expect(await within(dialog).findByText(/no puede superar las personas que se atienden a la vez/i)).toBeInTheDocument();
  });

  it('el cobro en línea y el depósito no se pueden elegir y el aviso lo explica', async () => {
    renderTab('services');
    fireEvent.click(await screen.findByRole('button', { name: new RegExp(`configurar ${SERVICE_NAME}`, 'i') }, SLOW));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/cobro en línea no disponible/i)).toBeInTheDocument();
    expect(within(dialog).getByRole('option', { name: /pago en línea.*próximamente/i })).toBeDisabled();
    expect(within(dialog).getByRole('option', { name: /depósito.*próximamente/i })).toBeDisabled();
    expect(within(dialog).getByRole('option', { name: /pago en el lugar/i })).toBeEnabled();
  });

  it('un servicio activo que quedó con cobro en línea no se guarda activo y se corrige', async () => {
    enableOnlineBookingPayments();
    renderTab('services');
    fireEvent.click(await screen.findByRole('button', { name: new RegExp(`configurar ${SERVICE_NAME}`, 'i') }, SLOW));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('button', { name: /guardar cambios/i })).toBeDisabled();
    expect(within(dialog).getByText(/elige «sin cobro» o «pago en el lugar»/i)).toBeInTheDocument();
    fireEvent.change(within(dialog).getByLabelText(/^cobro/i), { target: { value: 'on_site' } });
    fireEvent.click(within(dialog).getByRole('button', { name: /guardar cambios/i }));
    expect(await screen.findByText(/servicio guardado/i, undefined, SLOW)).toBeInTheDocument();
  });

  it('sin permiso solo se consulta', async () => {
    currentRole = 'viewer';
    renderTab('services');
    expect(await screen.findByText(SERVICE_NAME, undefined, SLOW)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^configurar/i })).not.toBeInTheDocument();
  });
});

describe('Agenda: validación de horarios y cierres', () => {
  it('detecta intervalos invertidos y solapados', () => {
    expect(validateWeeklyHours([{ weekday: 2, intervals: [{ start: '10:00', end: '09:00' }] }])).toEqual({ kind: 'order', weekday: 2 });
    expect(
      validateWeeklyHours([
        {
          weekday: 3,
          intervals: [
            { start: '08:00', end: '12:00' },
            { start: '11:00', end: '14:00' },
          ],
        },
      ]),
    ).toEqual({ kind: 'overlap', weekday: 3 });
    expect(validateWeeklyHours([{ weekday: 4, intervals: [] }])).toBeNull();
  });

  it('exige las dos fechas del cierre y en orden', () => {
    expect(validateClosures([{ startDate: '', endDate: '2026-12-25', reason: null }])).toEqual({ kind: 'dates', index: 1 });
    expect(validateClosures([{ startDate: '2026-12-26', endDate: '2026-12-25', reason: null }])).toEqual({ kind: 'order', index: 1 });
    expect(validateClosures([{ startDate: '2026-12-24', endDate: '2026-12-25', reason: 'Navidad' }])).toBeNull();
  });
});
