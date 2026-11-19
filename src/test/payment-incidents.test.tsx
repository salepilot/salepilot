import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { axe } from 'jest-axe';
import { http, HttpResponse } from 'msw';
import { server } from '@/mocks/server';
import { db } from '@/mocks/db';
import { PaymentIncidents } from '@/features/orders/pages/PaymentIncidents';
import { must, renderRoute, stubViewport } from './paymentsFrontHarness';

const session = vi.hoisted(() => ({ role: 'owner' }));

vi.mock('@/shared/session', () => ({
  useSession: () => ({
    user: { id: 'usr_1', email: 'a@b.co', fullName: 'Ana', role: session.role, tenantId: 'tenant_1' },
    isAuthenticated: true,
    can: () => true,
  }),
}));

const INCIDENTS_URL = '/api/v1/payments/incidents';
const open = (path = '/payment-incidents') => renderRoute(path, '/payment-incidents', <PaymentIncidents />);
const search = () => screen.getByTestId('location-search').textContent;
const errorBody = (status: number, code: string, requestId: string) => HttpResponse.json({ code, message: 'texto crudo del servidor', requestId }, { status });

describe('Pantalla: Incidentes de pago', () => {
  beforeEach(() => {
    session.role = 'owner';
    stubViewport(1536);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    Object.defineProperty(navigator, 'onLine', { value: true, configurable: true });
  });

  describe('estados', () => {
    it('al cargar muestra UN esqueleto con «Cargando» y un contador que no inventa cifras', async () => {
      open();
      const status = screen.getByRole('status');
      expect(status).toHaveAttribute('aria-busy', 'true');
      expect(within(status).getByText(/^Cargando/)).toHaveClass('sr-only');
      expect(screen.getAllByRole('status')).toHaveLength(1);
      expect(screen.queryByText(/mostrando/i)).toBeNull();
      expect(await screen.findByText('Mostrando 3 incidentes')).toBeInTheDocument();
      expect(screen.queryByRole('status')).toBeNull();
    });

    it('vacío sin filtro (abiertos): explica y no ofrece una acción inútil', async () => {
      server.use(http.get(INCIDENTS_URL, () => HttpResponse.json({ items: [], nextCursor: null })));
      open();
      expect(await screen.findByRole('heading', { level: 2, name: 'No hay incidentes abiertos' })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Ver todos' })).toBeNull();
      expect(screen.getByText('Mostrando 0 incidentes')).toBeInTheDocument();
    });

    it('vacío con un filtro: ofrece «Ver todos» y la acción cambia la dirección', async () => {
      server.use(http.get(INCIDENTS_URL, ({ request }) => HttpResponse.json(new URL(request.url).searchParams.get('status') === 'resolved' ? { items: [], nextCursor: null } : { items: db.paymentIncidents, nextCursor: null })));
      open('/payment-incidents?status=resolved');
      expect(await screen.findByRole('heading', { level: 2, name: 'No hay incidentes con este estado' })).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Ver todos' }));
      expect(await screen.findByText('Mostrando 5 incidentes')).toBeInTheDocument();
      expect(search()).toBe('?status=all');
    });

    it('403: dice que no hay permiso, muestra el requestId y no deja un contador viejo', async () => {
      server.use(http.get(INCIDENTS_URL, () => errorBody(403, 'forbidden', 'req_403_prueba')));
      open();
      const alert = await screen.findByRole('alert');
      expect(within(alert).getByText('No tienes permiso para ver esto.')).toBeInTheDocument();
      expect(within(alert).getByText(/req_403_prueba/)).toBeInTheDocument();
      expect(within(alert).queryByText('texto crudo del servidor')).toBeNull();
      expect(within(alert).queryByText(/conexión/i)).toBeNull();
      expect(screen.queryByText(/mostrando/i)).toBeNull();
      expect(screen.queryByText('Cargando…')).toBeNull();
    });

    it('500: mensaje del servidor con requestId y «Reintentar» que recupera la lista', async () => {
      server.use(http.get(INCIDENTS_URL, () => errorBody(500, 'internal_server_error', 'req_500_prueba'), { once: true }));
      open();
      const alert = await screen.findByRole('alert');
      expect(within(alert).getByText('No pudimos cargar los incidentes')).toBeInTheDocument();
      expect(within(alert).getByText('Estamos teniendo un problema de nuestro lado. Intenta de nuevo en unos minutos.')).toBeInTheDocument();
      expect(within(alert).getByText(/req_500_prueba/)).toBeInTheDocument();
      expect(screen.queryByText(/mostrando/i)).toBeNull();
      fireEvent.click(within(alert).getByRole('button', { name: 'Reintentar' }));
      expect(await screen.findByText('Mostrando 3 incidentes')).toBeInTheDocument();
      expect(screen.queryByRole('alert')).toBeNull();
    });

    it('sin conexión: lo dice (en lugar de culpar al servidor), no muestra contador y se puede reintentar', async () => {
      Object.defineProperty(navigator, 'onLine', { value: false, configurable: true });
      server.use(http.get(INCIDENTS_URL, () => errorBody(500, 'internal_server_error', 'req_off_prueba')));
      open();
      const alert = await screen.findByRole('alert');
      expect(within(alert).getByText('Sin conexión a Internet. Revisa tu red y vuelve a intentar.')).toBeInTheDocument();
      expect(within(alert).queryByText(/problema de nuestro lado/)).toBeNull();
      expect(screen.queryByText(/mostrando/i)).toBeNull();
      expect(within(alert).getByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
    });

    it('«Cargar más» agrega la siguiente página sin esqueleto y el contador sube', async () => {
      server.use(
        http.get(INCIDENTS_URL, ({ request }) => {
          const cursor = new URL(request.url).searchParams.get('cursor');
          const open = db.paymentIncidents.filter((incident) => incident.status === 'open');
          return HttpResponse.json(cursor ? { items: open.slice(2), nextCursor: null } : { items: open.slice(0, 2), nextCursor: 'cur_2' });
        }),
      );
      open();
      expect(await screen.findByText('Mostrando 2 incidentes')).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Cargar más' }));
      expect(await screen.findByText('Mostrando 3 incidentes')).toBeInTheDocument();
      expect(screen.queryByRole('status')).toBeNull();
      expect(screen.queryByRole('button', { name: 'Cargar más' })).toBeNull();
    });
  });

  describe('filtro en la dirección', () => {
    it('por defecto son «Abiertos» y la dirección queda limpia', async () => {
      open();
      expect(await screen.findByText('Mostrando 3 incidentes')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Abiertos' })).toHaveAttribute('aria-pressed', 'true');
      expect(search()).toBe('');
    });

    it('elegir un estado lo escribe en ?status= y volver a «Abiertos» lo quita', async () => {
      open();
      await screen.findByText('Mostrando 3 incidentes');
      fireEvent.click(screen.getByRole('button', { name: 'En curso' }));
      expect(await screen.findByText('Mostrando 1 incidente')).toBeInTheDocument();
      expect(search()).toBe('?status=refund_requested');
      expect(screen.getByRole('button', { name: 'En curso' })).toHaveAttribute('aria-pressed', 'true');
      fireEvent.click(screen.getByRole('button', { name: 'Abiertos' }));
      expect(await screen.findByText('Mostrando 3 incidentes')).toBeInTheDocument();
      expect(search()).toBe('');
    });

    it('entrar por una URL con ?status= la respeta; un valor desconocido cae en «Abiertos»', async () => {
      open('/payment-incidents?status=resolved');
      expect(await screen.findByText('Mostrando 1 incidente')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Resueltos' })).toHaveAttribute('aria-pressed', 'true');
    });

    it('un valor desconocido cae en «Abiertos»', async () => {
      open('/payment-incidents?status=cualquier-cosa');
      expect(await screen.findByText('Mostrando 3 incidentes')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Abiertos' })).toHaveAttribute('aria-pressed', 'true');
    });
  });

  describe('tabla desde xl y tarjetas por debajo', () => {
    it.each([1280, 1536])('a %i px hay tabla con las seis columnas y la celda principal es un enlace al pedido', async (width) => {
      stubViewport(width);
      open();
      const table = await screen.findByRole('table');
      const headers = within(table).getAllByRole('columnheader').map((header) => header.textContent?.trim());
      expect(headers).toEqual(['Pedido', 'Tipo', 'Estado', 'Referencia', 'Fecha', 'Acciones']);
      const [first] = within(table).getAllByRole('row').slice(1);
      expect(within(must(first)).getAllByRole('link')[0]).toHaveAttribute('href', expect.stringMatching(/^\/orders\/ord_/));
    });

    it.each([360, 640, 768, 1024, 1279])('a %i px no hay tabla: hay tarjetas', async (width) => {
      stubViewport(width);
      open();
      expect(await screen.findByText('Mostrando 3 incidentes')).toBeInTheDocument();
      expect(screen.queryByRole('table')).toBeNull();
      expect(screen.getAllByText('Pagado tras cancelar').length).toBeGreaterThan(0);
    });

    it('las cabeceras ordenables anuncian aria-sort y ordenan lo cargado', async () => {
      open();
      const table = await screen.findByRole('table');
      const dateHeader = within(table).getByRole('columnheader', { name: /fecha/i });
      expect(dateHeader).toHaveAttribute('aria-sort', 'none');
      fireEvent.click(within(dateHeader).getByRole('button'));
      expect(dateHeader).toHaveAttribute('aria-sort', 'ascending');
      fireEvent.click(within(dateHeader).getByRole('button'));
      expect(dateHeader).toHaveAttribute('aria-sort', 'descending');
    });

    it('la tabla no tiene violaciones de accesibilidad', async () => {
      const { container } = open();
      await screen.findByRole('table');
      expect((await axe(container)).violations).toEqual([]);
    });
  });

  describe('acciones por rol', () => {
    it('owner y admin ven reembolsar (solo donde hay dinero por devolver) y marcar como resuelto, con nombre accesible', async () => {
      for (const role of ['owner', 'admin']) {
        session.role = role;
        const { unmount } = open();
        await screen.findByRole('table');
        const refundButtons = screen.getAllByRole('button', { name: /^Reembolsar el incidente de/ });
        // Abiertos: pagado tras cancelar y cobro duplicado reembolsables; monto distinto no.
        expect(refundButtons).toHaveLength(2);
        expect(screen.getAllByRole('button', { name: /^Marcar como resuelto el incidente de/ })).toHaveLength(3);
        unmount();
      }
    });

    it('agent y viewer solo pueden ver el pedido: sin reembolsar ni resolver', async () => {
      for (const role of ['agent', 'viewer']) {
        session.role = role;
        const { unmount } = open();
        await screen.findByRole('table');
        expect(screen.queryByRole('button', { name: /reembolsar el incidente/i })).toBeNull();
        expect(screen.queryByRole('button', { name: /marcar como resuelto/i })).toBeNull();
        expect(screen.getAllByRole('link', { name: /^Ver el pedido/ }).length).toBeGreaterThan(0);
        unmount();
      }
    });
  });

  it('marcar como resuelto actualiza la lista: el incidente sale de «Abiertos»', async () => {
    open();
    await screen.findByText('Mostrando 3 incidentes');
    fireEvent.click(must(screen.getAllByRole('button', { name: /^Marcar como resuelto el incidente de/ })[0]));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Marcar como resuelto' }));
    expect(await screen.findByText('Mostrando 2 incidentes')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });
});
