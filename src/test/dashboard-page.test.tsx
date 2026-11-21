import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { axe } from 'jest-axe';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { server } from '@/mocks/server';
import { db } from '@/mocks/db';
import { DashboardRoute as Dashboard } from '@/app/pages/DashboardRoute';
import { SubscriptionProvider } from '@/shared/entitlements';

const LocationProbe = () => {
  const location = useLocation();
  return <span data-testid="location-search">{location.search}</span>;
};

const renderAt = (path: string) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <SubscriptionProvider>
          <LocationProbe />
          <Dashboard />
        </SubscriptionProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );

const emptyMetrics = {
  kpis: {
    totalConversations: { current: 0, previous: 0, changePercentage: 0 },
    closedSales: { current: 0, previous: 0, changePercentage: 0 },
    totalRevenueCop: { current: 0, previous: 0, changePercentage: 0 },
    avgResponseTimeSeconds: { current: 0, previous: 0, changePercentage: 0 },
  },
  dailySeries: [],
};

describe('Feature: Dashboard', { timeout: 30_000 }, () => {
  beforeEach(() => db.reset());

  it('asks the server for the selected range and shows consistent revenue', async () => {
    let requested = '';
    server.use(
      http.get('/api/v1/metrics/summary', ({ request }) => {
        requested = new URL(request.url).searchParams.get('range') ?? '';
        return HttpResponse.json({
          kpis: {
            totalConversations: { current: 10, previous: 8, changePercentage: 25 },
            closedSales: { current: 2, previous: 2, changePercentage: 0 },
            totalRevenueCop: { current: 260000, previous: 130000, changePercentage: 100 },
            avgResponseTimeSeconds: { current: 30, previous: 60, changePercentage: -50 },
          },
          dailySeries: [{ date: '2026-10-21', conversations: 10, sales: 2, revenueCop: 260000 }],
        });
      }),
    );
    renderAt('/?range=30d');
    expect(await screen.findByRole('heading', { level: 1, name: /panel principal/i })).toBeInTheDocument();
    // La cifra sale en la tarjeta y en el resumen accesible de la gráfica.
    expect((await screen.findAllByText(/260\.000/)).length).toBeGreaterThan(0);
    expect(requested).toBe('30d');
  });

  it('treats an invalid range as the default one', async () => {
    let requested = '';
    server.use(
      http.get('/api/v1/metrics/summary', ({ request }) => {
        requested = new URL(request.url).searchParams.get('range') ?? '';
        return HttpResponse.json(emptyMetrics);
      }),
    );
    renderAt('/?range=999d');
    await waitFor(() => expect(requested).toBe('7d'));
  });

  it('abrevia una cifra de ventas grande y conserva el importe exacto', async () => {
    server.use(
      http.get('/api/v1/metrics/summary', () =>
        HttpResponse.json({
          kpis: {
            totalConversations: { current: 10, previous: 8, changePercentage: 25 },
            closedSales: { current: 2, previous: 2, changePercentage: 0 },
            totalRevenueCop: { current: 4_238_000, previous: 130_000, changePercentage: 100 },
            avgResponseTimeSeconds: { current: 30, previous: 60, changePercentage: -50 },
          },
          dailySeries: [],
        }),
      ),
    );
    renderAt('/');

    const value = await screen.findByTitle('$ 4.238.000');
    expect(value).toHaveTextContent(/4,2\s*M/);
  });

  it('marks the selected range in the period selector', async () => {
    renderAt('/?range=90d');
    expect(await screen.findByRole('combobox', { name: /periodo de las métricas/i })).toHaveValue('90d');
  });

  it('colors a lower response time as good news and says so to screen readers', async () => {
    server.use(
      http.get('/api/v1/metrics/summary', () =>
        HttpResponse.json({
          ...emptyMetrics,
          kpis: { ...emptyMetrics.kpis, totalConversations: { current: 10, previous: 8, changePercentage: 25 }, avgResponseTimeSeconds: { current: 42, previous: 55, changePercentage: -23.6 } },
        }),
      ),
    );
    renderAt('/');
    const text = await screen.findByText(/baja 23[.,]6 % frente al periodo anterior/i);
    expect(text.closest('p')?.className).toContain('success');
  });

  it('shows an empty state with a way to connect a channel when there is no activity', async () => {
    server.use(http.get('/api/v1/metrics/summary', () => HttpResponse.json(emptyMetrics)));
    renderAt('/');
    expect(await screen.findByText(/aún no hay actividad en este periodo/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /conectar un canal/i })).toHaveAttribute('href', '/channels');
    // Sin actividad no se muestra una gráfica vacía debajo del aviso.
    expect(screen.queryByText(/sin datos para este periodo/i)).toBeNull();
  });

  it('keeps the address parameters when the range changes', async () => {
    renderAt('/?chart=table');
    await screen.findByRole('heading', { level: 3, name: /^conversaciones$/i });
    fireEvent.change(screen.getByRole('combobox', { name: /periodo de las métricas/i }), { target: { value: '30d' } });
    await waitFor(() => expect(screen.getByTestId('location-search')).toHaveTextContent('range=30d'));
    expect(screen.getByTestId('location-search')).toHaveTextContent('chart=table');
  });

  it('keeps the chart or table view in the address instead of browser storage', async () => {
    renderAt('/');
    await screen.findByRole('heading', { level: 3, name: /^conversaciones$/i });
    fireEvent.click(screen.getByRole('button', { name: /ver como tabla/i }));
    expect(screen.getByTestId('location-search')).toHaveTextContent('chart=table');
    expect(Object.keys(localStorage).some((key) => key.includes('dashboard.sales-chart'))).toBe(false);
  });

  it('has no detectable accessibility violations', async () => {
    const { container } = renderAt('/');
    await screen.findByRole('heading', { level: 3, name: /^conversaciones$/i });
    const results = await axe(container);
    expect(results.violations).toEqual([]);
  });

  it('shows the error with request id and retries', async () => {
    server.use(
      http.get('/api/v1/metrics/summary', () => HttpResponse.json({ code: 'server_error', message: 'caído', requestId: 'req_dash_1' }, { status: 500 })),
    );
    renderAt('/');
    expect(await screen.findByText(/req_dash_1/)).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 3, name: /^conversaciones$/i })).toBeNull();
    server.resetHandlers();
    fireEvent.click(screen.getByRole('button', { name: /reintentar/i }));
    expect(await screen.findByRole('heading', { level: 3, name: /^conversaciones$/i })).toBeInTheDocument();
  });

  it('does not invent a message limit when entitlements fail', async () => {
    server.use(http.get('/api/v1/billing/entitlements', () => HttpResponse.json({ code: 'server_error', message: 'x', requestId: 'r' }, { status: 500 })));
    renderAt('/');
    expect(await screen.findByText(/no pudimos cargar tu consumo de mensajes/i)).toBeInTheDocument();
    expect(screen.queryByText(/2\.500/)).toBeNull();
  });

  it('links the attention list to routed conversations', async () => {
    renderAt('/');
    const links = await screen.findAllByRole('link', { name: /ver conversación:/i });
    expect(links[0]?.getAttribute('href')).toMatch(/^\/conversations\/conv_/);
  });
});

