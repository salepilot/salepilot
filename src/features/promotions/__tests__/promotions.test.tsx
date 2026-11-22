import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { server } from '@/mocks/server';
import { ToastProvider } from '@/shared/ui';
import { PANEL_ROUTE, panelPath } from '@/shared/navigation/panelPaths';
import { evaluatePermission } from '@/shared/entitlements/entitlementsContext';
import { CouponDetail, CouponNew, Coupons } from '@/features/promotions';
import { formatCouponDiscount } from '../api/useCouponFormat';

const auth = vi.hoisted(() => ({ role: 'owner' as 'owner' | 'admin' | 'agent' | 'viewer' }));

vi.mock('@/shared/entitlements', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/entitlements')>()),
  useRBAC: () => ({
    checkPermission: (action: string) => ({ allowed: action === 'manage_promotions' ? auth.role === 'owner' || auth.role === 'admin' : true }),
  }),
}));

const makeCoupon = (overrides: Record<string, unknown> = {}) => ({
  id: 'cpn_1',
  code: 'BIENVENIDA10',
  name: 'Bienvenida 10 %',
  kind: 'percent',
  value: 10,
  minSubtotalCop: null,
  maxRedemptions: 100,
  redemptionsCount: 12,
  startsAt: null,
  endsAt: null,
  status: 'active',
  createdAt: '2026-11-01T10:00:00.000Z',
  ...overrides,
});

const stubDesktop = (matches: boolean) =>
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches,
    media: query,
    onchange: null,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
    dispatchEvent: () => false,
  }));

const renderAt = (path: string) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <ToastProvider>
        <RouterProvider
          router={createMemoryRouter(
            [
              { path: panelPath.promotions(), element: <Coupons /> },
              { path: panelPath.promotionNew(), element: <CouponNew /> },
              { path: PANEL_ROUTE.promotion.replace(/^/, '/'), element: <CouponDetail /> },
            ],
            { initialEntries: [path] },
          )}
        />
      </ToastProvider>
    </QueryClientProvider>,
  );

describe('Cupones', { timeout: 30_000 }, () => {
  beforeEach(() => {
    auth.role = 'owner';
    stubDesktop(false);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('lists coupons with an honest count and sends the status filter from the URL', async () => {
    const seen: string[] = [];
    server.use(
      http.get('/api/v1/promotions/coupons', ({ request }) => {
        seen.push(new URL(request.url).searchParams.getAll('status').join(','));
        return HttpResponse.json({ items: [makeCoupon(), makeCoupon({ id: 'cpn_2', code: 'PAUSA5', status: 'paused' })], nextCursor: null });
      }),
    );
    renderAt('/promotions?status=paused');

    expect(screen.getByRole('status', { busy: true })).toHaveTextContent(/cargando/i);
    expect(await screen.findByText(/mostrando 2 cupones/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'BIENVENIDA10' })).toHaveAttribute('href', '/promotions/cpn_1');
    expect(seen[0]).toBe('paused');
  });

  it('shows an empty state with a create action and an error with retry', async () => {
    server.use(http.get('/api/v1/promotions/coupons', () => HttpResponse.json({ items: [], nextCursor: null })));
    renderAt('/promotions');
    expect(await screen.findByText(/aún no tienes cupones/i)).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /crear cupón/i }).length).toBeGreaterThan(0);
  });

  it('shows an error with retry when the list fails', async () => {
    server.use(
      http.get('/api/v1/promotions/coupons', () =>
        HttpResponse.json({ code: 'internal', message: 'x', requestId: 'req_coupons' }, { status: 500 }),
      ),
    );
    renderAt('/promotions');
    expect(await screen.findByText(/no pudimos cargar los cupones/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /reintentar/i })).toBeInTheDocument();
  });

  it('pauses an active coupon from the list', async () => {
    const patched: unknown[] = [];
    server.use(
      http.get('/api/v1/promotions/coupons', () => HttpResponse.json({ items: [makeCoupon()], nextCursor: null })),
      http.patch('/api/v1/promotions/coupons/cpn_1', async ({ request }) => {
        patched.push(await request.json());
        return HttpResponse.json(makeCoupon({ status: 'paused' }));
      }),
    );
    renderAt('/promotions');

    fireEvent.click(await screen.findByRole('button', { name: /pausar cupón bienvenida10/i }));
    expect(await screen.findByText(/cupón bienvenida10 pausado/i)).toBeInTheDocument();
    expect(patched[0]).toEqual({ status: 'paused' });
  });

  it('hides write actions for a read-only role', async () => {
    auth.role = 'viewer';
    server.use(http.get('/api/v1/promotions/coupons', () => HttpResponse.json({ items: [makeCoupon()], nextCursor: null })));
    renderAt('/promotions');

    expect(await screen.findByText(/mostrando 1 cupón/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /pausar cupón/i })).toBeNull();
    expect(screen.queryByRole('link', { name: /crear cupón/i })).toBeNull();
  });

  it('validates the create form before sending and maps coupon_code_taken to the code field', async () => {
    let posts = 0;
    server.use(
      http.post('/api/v1/promotions/coupons', () => {
        posts += 1;
        return HttpResponse.json({ code: 'coupon_code_taken', message: 'dup', requestId: 'req_dup' }, { status: 409 });
      }),
    );
    renderAt('/promotions/new');

    expect(await screen.findByRole('heading', { level: 1, name: /nuevo cupón/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /crear cupón/i }));
    expect(await screen.findByText(/el código debe tener entre 3 y 24 caracteres/i)).toBeInTheDocument();
    expect(posts).toBe(0);

    fireEvent.change(screen.getByLabelText(/^código/i), { target: { value: 'BIENVENIDA10' } });
    fireEvent.change(screen.getByLabelText(/^nombre interno/i), { target: { value: 'Bienvenida' } });
    fireEvent.change(screen.getByLabelText(/porcentaje de descuento/i), { target: { value: '95' } });
    fireEvent.click(screen.getByRole('button', { name: /crear cupón/i }));
    expect(await screen.findByText(/entre 0,01 y 90/i, { selector: '[role="alert"], p' })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/porcentaje de descuento/i), { target: { value: '10' } });
    fireEvent.click(screen.getByRole('button', { name: /crear cupón/i }));
    expect(await screen.findByText(/ya existe un cupón con ese código/i)).toBeInTheDocument();
    expect(posts).toBe(1);
  });

  it('creates a coupon and opens its detail', async () => {
    const bodies: Record<string, unknown>[] = [];
    server.use(
      http.post('/api/v1/promotions/coupons', async ({ request }) => {
        const body = await request.json();
        if (typeof body === 'object' && body) bodies.push({ ...body });
        return HttpResponse.json(makeCoupon({ id: 'cpn_new', code: 'NUEVO10', name: 'Nuevo' }), { status: 201 });
      }),
    );
    renderAt('/promotions/new');

    fireEvent.change(await screen.findByLabelText(/^código/i), { target: { value: 'NUEVO10' } });
    fireEvent.change(screen.getByLabelText(/^nombre interno/i), { target: { value: 'Nuevo' } });
    fireEvent.change(screen.getByLabelText(/porcentaje de descuento/i), { target: { value: '10' } });
    fireEvent.click(screen.getByRole('button', { name: /crear cupón/i }));

    expect(await screen.findByRole('heading', { level: 1, name: 'NUEVO10' })).toBeInTheDocument();
    expect(bodies[0]).toMatchObject({ code: 'NUEVO10', kind: 'percent', value: 10, minSubtotalCop: null, maxRedemptions: null });
  });

  it('accepts decimals with comma or dot in the value and the minimum, and sends them as numbers', async () => {
    const bodies: Record<string, unknown>[] = [];
    server.use(
      http.post('/api/v1/promotions/coupons', async ({ request }) => {
        const body = await request.json();
        if (typeof body === 'object' && body) bodies.push({ ...body });
        return HttpResponse.json(makeCoupon({ id: 'cpn_dec', code: 'DEC125', name: 'Decimal', value: 12.5 }), { status: 201 });
      }),
    );
    renderAt('/promotions/new');

    fireEvent.change(await screen.findByLabelText(/^código/i), { target: { value: 'DEC125' } });
    fireEvent.change(screen.getByLabelText(/^nombre interno/i), { target: { value: 'Decimal' } });
    fireEvent.change(screen.getByLabelText(/porcentaje de descuento/i), { target: { value: '12,5' } });
    fireEvent.change(screen.getByLabelText(/^compra mínima/i), { target: { value: '28900.50' } });
    fireEvent.click(screen.getByRole('button', { name: /crear cupón/i }));

    expect(await screen.findByRole('heading', { level: 1, name: 'DEC125' })).toBeInTheDocument();
    expect(bodies[0]).toMatchObject({ kind: 'percent', value: 12.5, minSubtotalCop: 28900.5 });
  });

  it('rejects more than two decimals and a percentage below 0,01', async () => {
    renderAt('/promotions/new');

    fireEvent.change(await screen.findByLabelText(/^código/i), { target: { value: 'DEC125' } });
    fireEvent.change(screen.getByLabelText(/^nombre interno/i), { target: { value: 'Decimal' } });
    fireEvent.change(screen.getByLabelText(/porcentaje de descuento/i), { target: { value: '10,255' } });
    fireEvent.click(screen.getByRole('button', { name: /crear cupón/i }));
    expect(await screen.findByText(/hasta 2 decimales \(coma o punto\), sin separador de miles/i, { selector: '[role="alert"], p' })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/porcentaje de descuento/i), { target: { value: '0,001' } });
    fireEvent.click(screen.getByRole('button', { name: /crear cupón/i }));
    expect(await screen.findByText(/hasta 2 decimales \(coma o punto\), sin separador de miles/i, { selector: '[role="alert"], p' })).toBeInTheDocument();
  });

  it('formats the discount with the new money rule', () => {
    expect(formatCouponDiscount({ kind: 'percent', value: 12.5 })).toMatch(/12,5\s?%/);
    expect(formatCouponDiscount({ kind: 'fixed', value: 5000 }).replace(/\s/g, ' ')).toMatch(/\$ ?5\.000$/);
    expect(formatCouponDiscount({ kind: 'fixed', value: 5000.5 }).replace(/\s/g, ' ')).toMatch(/\$ ?5\.000,50$/);
  });

  it('blocks the create screen for a role without write access', async () => {
    auth.role = 'viewer';
    renderAt('/promotions/new');
    expect(await screen.findByRole('heading', { level: 1, name: /no tienes permiso para crear cupones/i })).toBeInTheDocument();
  });

  it('shows the detail with usage and tells 404 apart from a network error', async () => {
    server.use(
      http.get('/api/v1/promotions/coupons/cpn_1', () => HttpResponse.json(makeCoupon())),
      http.get('/api/v1/promotions/coupons/nope', () => HttpResponse.json({ code: 'not_found', message: 'x', requestId: 'r' }, { status: 404 })),
    );
    const view = renderAt('/promotions/cpn_1');
    expect(await screen.findByRole('heading', { level: 1, name: 'BIENVENIDA10' })).toBeInTheDocument();
    expect(screen.getByText('12 de 100')).toBeInTheDocument();
    view.unmount();

    renderAt('/promotions/nope');
    expect(await screen.findByRole('heading', { level: 1, name: /no encontramos este cupón/i })).toBeInTheDocument();
  });

  it('only owner and admin can manage promotions', () => {
    const allowed = (role: 'owner' | 'admin' | 'manager' | 'agent' | 'viewer') =>
      evaluatePermission(role, false, () => true, 'manage_promotions').allowed;
    expect([allowed('owner'), allowed('admin'), allowed('manager'), allowed('agent'), allowed('viewer')]).toEqual([true, true, false, false, false]);
  });
});

