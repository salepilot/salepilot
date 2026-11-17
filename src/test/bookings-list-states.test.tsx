import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Route, Routes, useLocation } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { server } from '@/mocks/server';
import { db } from '@/mocks/db';
import { BookingsList } from '@/features/bookings/components/BookingsList';
import { TestDataRouter } from './TestDataRouter';

vi.mock('@/shared/session', () => ({
  useSession: () => ({
    user: { id: 'usr_1', email: 'a@b.co', fullName: 'Ana', role: 'owner', tenantId: 'tenant_1' },
    isAuthenticated: true,
  }),
}));

const SLOW = { timeout: 12000 };

const stubViewport = (desktop: boolean) =>
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: desktop,
    media: query,
    onchange: null,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
    dispatchEvent: () => false,
  }));

const Where = () => {
  const location = useLocation();
  return <output data-testid="where">{location.pathname + location.search}</output>;
};

const renderList = (path: string) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <TestDataRouter initialEntries={[path]}>
        <Routes>
          <Route path="/bookings" element={<BookingsList viewToggle={<span>Selector de vista</span>} />} />
          <Route path="/bookings/:id" element={<p>Detalle de la reserva</p>} />
          <Route path="/catalog" element={<p>Catálogo</p>} />
        </Routes>
        <Where />
      </TestDataRouter>
    </QueryClientProvider>,
  );

const empty = () => server.use(http.get('/api/v1/bookings', () => HttpResponse.json({ items: [], nextCursor: null, total: 0 })));
const where = () => screen.getByTestId('where').textContent ?? '';

describe('Agenda: estados del listado de reservas', { timeout: 40_000 }, () => {
  beforeEach(() => {
    db.reset();
    stubViewport(false);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe('con datos', () => {
    it('shows the loading status, then cards with a count that says what "upcoming" means', async () => {
      renderList('/bookings?scope=all');
      expect(screen.getByRole('status', { busy: true })).toHaveTextContent(/cargando/i);

      expect(await screen.findByText(/mostrando \d+ reservas?/i, undefined, SLOW)).toBeInTheDocument();
      expect(screen.getByText(/incluye reservas pasadas y futuras/i)).toBeInTheDocument();
    });

    it('opens a booking from its card', async () => {
      renderList('/bookings?scope=all');
      fireEvent.click((await screen.findAllByRole('button', { name: /abrir reserva/i }, SLOW))[0]!);
      expect(await screen.findByText('Detalle de la reserva')).toBeInTheDocument();
    });

    it('shows the table on a wide screen and writes the server sort in the address', async () => {
      stubViewport(true);
      renderList('/bookings?scope=all');
      await screen.findByRole('table', undefined, SLOW);

      fireEvent.click(screen.getAllByRole('button', { name: /fecha|inicio|hora/i }).find((button) => button.closest('th'))!);

      await waitFor(() => expect(where()).toMatch(/sort=/));
    });

    it('loads the next page when there are more bookings', async () => {
      server.use(
        http.get('/api/v1/bookings', ({ request }) => {
          const cursor = new URL(request.url).searchParams.get('cursor');
          const items = db.bookings.bookings.slice(cursor ? 1 : 0, cursor ? 2 : 1);
          return HttpResponse.json({ items, nextCursor: cursor ? null : '1', total: 2 });
        }),
      );
      renderList('/bookings?scope=all');

      fireEvent.click(await screen.findByRole('button', { name: /cargar más reservas/i }, SLOW));

      await waitFor(() => expect(screen.queryByRole('button', { name: /cargar más reservas/i })).toBeNull());
    });

    it('shows the error with a retry that recovers', async () => {
      server.use(http.get('/api/v1/bookings', () => HttpResponse.json({ code: 'internal', message: 'x', requestId: 'req_ag_500' }, { status: 500 }), { once: true }));
      renderList('/bookings?scope=all');

      fireEvent.click(await screen.findByRole('button', { name: /reintentar/i }, SLOW));

      expect(await screen.findByText(/mostrando \d+ reservas?/i, undefined, SLOW)).toBeInTheDocument();
    });
  });

  describe('vacíos con su acción', () => {
    it('offers to see the whole history when there is nothing upcoming', async () => {
      empty();
      renderList('/bookings');

      expect(await screen.findByText('No hay próximas reservas', undefined, SLOW)).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Todas' }));
      await waitFor(() => expect(where()).toContain('scope=all'));
    });

    it('offers to browse the catalog when the agenda has never had a booking', async () => {
      empty();
      renderList('/bookings?scope=all');

      expect(await screen.findByText('Aún no hay reservas', undefined, SLOW)).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Ver el catálogo' }));
      expect(await screen.findByText('Catálogo')).toBeInTheDocument();
    });

    it('offers to clear the filters when the filters leave nothing', async () => {
      empty();
      renderList('/bookings?scope=all&status=cancelled&q=zzz');

      expect(await screen.findByText('No hay reservas con esos filtros', undefined, SLOW)).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: /limpiar filtros/i }));
      await waitFor(() => expect(where()).not.toContain('status='));
    });

    it('explains an empty list of a contact, offering the whole history first and then to remove the contact', async () => {
      empty();
      renderList('/bookings?contactId=con_5000');

      expect(await screen.findByText('Este contacto no tiene próximas reservas', undefined, SLOW)).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Todas' }));

      expect(await screen.findByText('Este contacto no tiene reservas')).toBeInTheDocument();
      fireEvent.click(screen.getAllByRole('button', { name: 'Ver todas' }).at(-1)!);
      await waitFor(() => expect(where()).not.toContain('contactId='));
    });
  });

  it('shows who the list belongs to when filtered by contact, and lets the person remove that filter', async () => {
    renderList('/bookings?contactId=con_5000&scope=all');

    await screen.findByText(/mostrando/i, undefined, SLOW);
    expect(screen.getByText(/^Reservas de /)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Ver todas' }));
    await waitFor(() => expect(where()).not.toContain('contactId='));
  });
});
