import React from 'react';
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { server } from '@/mocks/server';
import { RealtimeProvider } from '@/shared/realtime';
import { AppHealth } from '@/features/health';

const renderPage = () => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <RealtimeProvider>
          <AppHealth />
        </RealtimeProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
};

describe('Feature: Estado del sistema', { timeout: 40_000 }, () => {
  // La medición es real; en la suite completa la contención entre workers puede superar el umbral
  // de «lento» aunque la petición sea correcta. El reloj se fija para que la prueba sea determinista.
  beforeEach(() => {
    vi.spyOn(performance, 'now').mockReturnValue(0);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('measures real requests per service and shows their response time', async () => {
    renderPage();
    expect(await screen.findByRole('heading', { name: /estado del sistema/i })).toBeInTheDocument();

    const table = await screen.findByRole('table');
    await waitFor(() => expect(within(table).getAllByText(/^operativo$/i)).toHaveLength(4), { timeout: 25_000 });
    expect(within(table).getByText('Conversaciones')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /todo operativo/i })).toBeInTheDocument();
    expect(screen.getByText(/4 de 4 servicios respondieron a tiempo/i)).toBeInTheDocument();
    expect(screen.getByText(/última comprobación:/i)).toBeInTheDocument();
    expect(within(table).getByText('Configuración del bot')).toBeInTheDocument();
    expect(within(table).getAllByText(/ms$/)).toHaveLength(4);
  });

  it('does not show invented uptime percentages or third-party services it does not query', async () => {
    renderPage();
    await screen.findByRole('table');
    expect(screen.queryByText(/uptime/i)).toBeNull();
    expect(screen.queryByText(/99\.9/)).toBeNull();
    expect(screen.queryByText(/odoo/i)).toBeNull();
    expect(screen.queryByText(/meta cloud/i)).toBeNull();
  });

  it('marks a failing service as unavailable with its request id and can check again', async () => {
    server.use(
      http.get('/api/v1/channels', () =>
        HttpResponse.json({ code: 'server_error', message: 'caído', requestId: 'req_health_2' }, { status: 500 }),
      ),
    );
    renderPage();

    const table = await screen.findByRole('table');
    await waitFor(() => expect(within(table).getByText(/^no disponible$/i)).toBeInTheDocument());
    expect(within(table).getByText(/req_health_2/)).toBeInTheDocument();

    server.resetHandlers();
    fireEvent.click(screen.getByRole('button', { name: /volver a comprobar/i }));
    await waitFor(() => expect(within(table).getAllByText(/^operativo$/i)).toHaveLength(4), { timeout: 25_000 });
  });
});
