import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useLocation } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { server } from '@/mocks/server';
import { db } from '@/mocks/db';
import { WaitlistPanel } from '@/features/bookings/components/WaitlistPanel';
import { TestDataRouter } from './TestDataRouter';

vi.mock('@/shared/session', () => ({
  useSession: () => ({
    user: { id: 'usr_1', email: 'a@b.co', fullName: 'Ana', role: 'owner', tenantId: 'tenant_1' },
    isAuthenticated: true,
  }),
}));

const IN_TWO_DAYS = new Date(Date.now() + 2 * 86_400_000).toISOString();

const entry = (id: string, patch: Record<string, unknown>) => ({
  id,
  contactName: `Persona ${id}`,
  serviceName: 'Clase de cerámica',
  professionalName: null,
  productId: 'prd_301',
  startsAt: IN_TWO_DAYS,
  endsAt: IN_TWO_DAYS,
  participants: 1,
  contactId: 'con_5000',
  contactPhone: '+573001234567',
  conversationId: null,
  createdAt: IN_TWO_DAYS,
  updatedAt: IN_TWO_DAYS,
  status: 'waiting',
  position: null,
  offerExpiresAt: null,
  bookingId: null,
  ...patch,
});

const ENTRIES = [
  entry('w1', { status: 'waiting', position: 2, professionalName: 'Marta Ríos' }),
  entry('w2', { status: 'offered', offerExpiresAt: IN_TWO_DAYS, bookingId: 'bk_seed_1' }),
  entry('w3', { status: 'booked', bookingId: 'bk_seed_1' }),
  entry('w4', { status: 'cancelled' }),
];

const serve = (items: unknown[], extra: { nextCursor?: string | null } = {}) =>
  server.use(http.get('/api/v1/bookings/waitlist', () => HttpResponse.json({ items, nextCursor: extra.nextCursor ?? null, total: items.length })));

const Where = () => {
  const location = useLocation();
  return <output data-testid="where">{location.pathname + location.search}</output>;
};

const renderPanel = (canEdit = true, path = '/bookings?tab=waitlist') =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <TestDataRouter initialEntries={[path]}>
        <WaitlistPanel canEdit={canEdit} />
        <Where />
      </TestDataRouter>
    </QueryClientProvider>,
  );

const apiError = (status: number, code: string, requestId = 'req_espera') =>
  HttpResponse.json({ code, message: 'x', requestId }, { status });

describe('Agenda: lista de espera', { timeout: 30_000 }, () => {
  beforeEach(() => {
    db.reset();
    serve(ENTRIES);
  });

  describe('qué se ve', () => {
    it('shows the loading status and then each person with their state, position and offer', async () => {
      renderPanel();
      expect(screen.getByRole('status', { busy: true })).toHaveTextContent(/cargando/i);

      expect(await screen.findByText('Persona w1')).toBeInTheDocument();
      expect(screen.getByText('Marta Ríos')).toBeInTheDocument();
      expect(screen.getByText(/lugar: 2/i)).toBeInTheDocument();
      expect(screen.getByText(/oferta hasta las/i)).toBeInTheDocument();
      expect(screen.getAllByRole('link', { name: 'Ver reserva' })).toHaveLength(2);
    });

    it('offers to remove only the people who are still waiting or have an offer', async () => {
      renderPanel();
      await screen.findByText('Persona w1');

      expect(screen.getByRole('button', { name: 'Sacar a Persona w1 de la lista' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Sacar a Persona w2 de la lista' })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Sacar a Persona w3 de la lista' })).toBeNull();
      expect(screen.queryByRole('button', { name: 'Sacar a Persona w4 de la lista' })).toBeNull();
    });

    it('is read-only for a role that cannot edit', async () => {
      renderPanel(false);
      await screen.findByText('Persona w1');

      expect(screen.queryByRole('button', { name: /sacar a/i })).toBeNull();
      expect(screen.getAllByText(/solo lectura|no puede modificar|puede ver/i).length).toBeGreaterThan(0);
    });

    it('warns that the waitlist is off when the business turned it off', async () => {
      server.use(http.get('/api/v1/bookings/settings', () => HttpResponse.json({ ...db.bookings.settings, waitlistEnabled: false })));
      renderPanel();

      expect(await screen.findByText('La lista de espera está desactivada')).toBeInTheDocument();
    });

    it('shows the error with a retry that recovers', async () => {
      server.use(http.get('/api/v1/bookings/waitlist', () => apiError(500, 'internal'), { once: true }));
      renderPanel();

      fireEvent.click(await screen.findByRole('button', { name: /reintentar/i }));

      expect(await screen.findByText('Persona w1')).toBeInTheDocument();
    });

    it('loads the next page', async () => {
      server.use(
        http.get('/api/v1/bookings/waitlist', ({ request }) => {
          const cursor = new URL(request.url).searchParams.get('cursor');
          return HttpResponse.json({ items: [cursor ? ENTRIES[1] : ENTRIES[0]], nextCursor: cursor ? null : 'c1', total: 2 });
        }),
      );
      renderPanel();

      fireEvent.click(await screen.findByRole('button', { name: 'Cargar más' }));

      expect(await screen.findByText('Persona w2')).toBeInTheDocument();
    });
  });

  describe('filtro y vacíos', () => {
    it('writes the chosen state in the address', async () => {
      renderPanel();
      await screen.findByText('Persona w1');

      fireEvent.change(screen.getByRole('combobox', { name: 'Estado de la espera' }), { target: { value: 'offered' } });
      await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent('waitStatus=offered'));

      fireEvent.change(screen.getByRole('combobox', { name: 'Estado de la espera' }), { target: { value: '' } });
      await waitFor(() => expect(screen.getByTestId('where')).not.toHaveTextContent('waitStatus='));
    });

    it('says nobody is waiting when the list is empty', async () => {
      serve([]);
      renderPanel();
      expect(await screen.findByText('Nadie está en la lista de espera')).toBeInTheDocument();
    });

    it('offers to clear the state filter when nothing has that state', async () => {
      serve([]);
      renderPanel(true, '/bookings?tab=waitlist&waitStatus=offered');

      expect(await screen.findByText('No hay entradas con ese estado')).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: /limpiar filtros|ver todas|quitar/i }));
      await waitFor(() => expect(screen.getByTestId('where')).not.toHaveTextContent('waitStatus='));
    });
  });

  describe('sacar a alguien de la lista', () => {
    it('asks first, can be cancelled, and then removes the person with a notice', async () => {
      renderPanel();
      fireEvent.click(await screen.findByRole('button', { name: 'Sacar a Persona w1 de la lista' }));
      const dialog = await screen.findByRole('dialog');
      fireEvent.click(within(dialog).getByRole('button', { name: 'Mantener' }));
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

      server.use(http.put('/api/v1/bookings/waitlist/:id/status', () => HttpResponse.json({ ...ENTRIES[0], status: 'cancelled' })));
      fireEvent.click(screen.getByRole('button', { name: 'Sacar a Persona w1 de la lista' }));
      fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Sacar de la lista' }));

      expect(await screen.findByText('Persona retirada de la lista.')).toBeInTheDocument();
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    });

    it('explains an entry that can no longer be cancelled', async () => {
      server.use(http.put('/api/v1/bookings/waitlist/:id/status', () => apiError(409, 'invalid_transition')));
      renderPanel();
      fireEvent.click(await screen.findByRole('button', { name: 'Sacar a Persona w1 de la lista' }));
      fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Sacar de la lista' }));

      expect(await screen.findByText('Esa entrada ya no se puede cancelar. Recarga la lista.')).toBeInTheDocument();
    });

    it('shows a generic error and keeps the dialog for any other failure', async () => {
      server.use(http.put('/api/v1/bookings/waitlist/:id/status', () => apiError(500, 'internal')));
      renderPanel();
      fireEvent.click(await screen.findByRole('button', { name: 'Sacar a Persona w1 de la lista' }));
      fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Sacar de la lista' }));

      expect(await screen.findByText('No pudimos sacar a la persona de la lista')).toBeInTheDocument();
      expect(screen.getByRole('dialog')).toBeInTheDocument();
    });
  });
});
