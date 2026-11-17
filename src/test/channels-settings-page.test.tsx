import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { server } from '@/mocks/server';
import { db } from '@/mocks/db';
import { Settings } from '@/features/channels/pages/Settings';
import { ThemeProvider } from '@/shared/theme';
import { SubscriptionProvider } from '@/shared/entitlements/SubscriptionContext';
import { ToastProvider } from '@/shared/ui';

const session = vi.hoisted(() => ({ role: 'owner' as 'owner' | 'viewer' }));

vi.mock('@/shared/session', () => ({
  useSession: () => ({
    user: { id: 'usr_1', email: 'a@b.co', fullName: 'Ana', role: session.role, tenantId: 'tenant_1' },
    isAuthenticated: true,
    logout: vi.fn(),
  }),
}));

const failure = (status: number, requestId = 'req_canales') => HttpResponse.json({ code: 'x', message: 'x', requestId }, { status });

const Where = () => {
  const location = useLocation();
  return <output data-testid="where">{location.pathname + location.search}</output>;
};

const renderSettings = (path = '/channels') => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ThemeProvider>
        <ToastProvider>
          <MemoryRouter initialEntries={[path]}>
            <SubscriptionProvider>
              <Settings />
            </SubscriptionProvider>
            <Where />
          </MemoryRouter>
        </ToastProvider>
      </ThemeProvider>
    </QueryClientProvider>,
  );
};

const withQuota = (connectors: number, channels: number) => {
  db.billingEntitlements = { ...db.billingEntitlements, limits: { ...db.billingEntitlements.limits, connectors, channels } };
};

describe('Canales e integraciones: pantalla', { timeout: 30_000 }, () => {
  beforeEach(() => {
    db.reset();
    session.role = 'owner';
    withQuota(50, 50);
  });

  describe('canales', () => {
    it('lists the channels with an honest counter', async () => {
      renderSettings();
      expect(await screen.findByText(`Mostrando ${db.channels.length} canales`)).toBeInTheDocument();
      expect(screen.getByText(db.channels[0]!.name)).toBeInTheDocument();
    });

    it('invites the owner to connect the first channel when there are none, and goes to the connect screen', async () => {
      db.channels = [];
      renderSettings();

      fireEvent.click(await screen.findByRole('button', { name: 'Conectar el primer canal' }));

      expect(screen.getByTestId('where')).toHaveTextContent('/channels/connect');
    });

    it('does not offer to connect anything to a read-only role', async () => {
      session.role = 'viewer';
      db.channels = [];
      renderSettings();

      expect(await screen.findByText('No hay canales conectados')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Conectar el primer canal' })).toBeNull();
    });

    it('shows the error with a retry that recovers', async () => {
      server.use(http.get('/api/v1/channels', () => failure(500, 'req_lista_500'), { once: true }));
      renderSettings();

      expect(await screen.findByText('No se pudieron cargar los canales e integraciones')).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: /reintentar/i }));

      expect(await screen.findByText(db.channels[0]!.name)).toBeInTheDocument();
    });

    it('pauses a channel after confirming and tells the owner', async () => {
      renderSettings();
      fireEvent.click(await screen.findByRole('switch', { name: `Activar o desactivar el canal ${db.channels[0]!.name}` }));

      fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Desactivar' }));

      expect(await screen.findByText(/canal inactivo con éxito/i)).toBeInTheDocument();
    });

    it('explains a refused change with the request id, and a role without permission apart', async () => {
      server.use(http.patch('/api/v1/channels/:id', () => failure(500, 'req_toggle_500')));
      renderSettings();
      fireEvent.click(await screen.findByRole('switch', { name: `Activar o desactivar el canal ${db.channels[0]!.name}` }));
      fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Desactivar' }));
      expect(await screen.findByText(/error al actualizar el canal/i)).toBeInTheDocument();
      expect(screen.getByText(/req_toggle_500/)).toBeInTheDocument();
    });

    it('says the role has no permission when the server answers 403', async () => {
      server.use(http.delete('/api/v1/channels/:id', () => failure(403, 'req_403')));
      renderSettings();
      fireEvent.click(await screen.findByRole('button', { name: `Eliminar el canal ${db.channels[0]!.name}` }));
      fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Eliminar' }));

      expect(await screen.findByText(/tu rol no puede hacer este cambio/i)).toBeInTheDocument();
    });

    it('deletes a channel after confirming', async () => {
      renderSettings();
      const total = db.channels.length;
      fireEvent.click(await screen.findByRole('button', { name: `Eliminar el canal ${db.channels[0]!.name}` }));
      fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Eliminar' }));

      expect(await screen.findByText('Canal eliminado')).toBeInTheDocument();
      await waitFor(() => expect(db.channels.length).toBeLessThan(total));
    });

    it('shows the error when the channel cannot be deleted', async () => {
      server.use(http.delete('/api/v1/channels/:id', () => failure(500, 'req_del_500')));
      renderSettings();
      fireEvent.click(await screen.findByRole('button', { name: `Eliminar el canal ${db.channels[0]!.name}` }));
      fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Eliminar' }));

      expect(await screen.findByText(/no se pudo eliminar el canal/i)).toBeInTheDocument();
    });

    it('shows the error when reconnecting a channel fails', async () => {
      db.channels = db.channels.map((channel, index) => (index === 0 ? { ...channel, status: 'needs_attention' } : channel));
      server.use(http.post('/api/v1/channels/connect-sessions', () => failure(500, 'req_rec_500')));
      renderSettings();
      fireEvent.click(await screen.findByRole('button', { name: `Reconectar el canal ${db.channels[0]!.name}` }));

      expect(await screen.findByText(/req_rec_500/)).toBeInTheDocument();
    });
  });

  describe('integraciones', () => {
    const integrationName = () => db.integrations.find((item) => item.status === 'connected')!.name;

    it('syncs an integration and tells the owner', async () => {
      renderSettings('/channels?tab=integrations');
      fireEvent.click((await screen.findAllByRole('button', { name: 'Sincronizar ahora' }))[0]!);
      expect(await screen.findByText('Sincronización completada')).toBeInTheDocument();
    });

    it('shows the error when the sync fails', async () => {
      server.use(http.patch('/api/v1/integrations/:id', () => failure(500, 'req_sync_500')));
      renderSettings('/channels?tab=integrations');
      fireEvent.click((await screen.findAllByRole('button', { name: 'Sincronizar ahora' }))[0]!);
      expect(await screen.findByText(/error durante la sincronización/i)).toBeInTheDocument();
    });

    it('disconnects an integration after confirming', async () => {
      renderSettings('/channels?tab=integrations');
      fireEvent.click(await screen.findByRole('button', { name: `Desconectar ${integrationName()}` }));
      fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Desconectar' }));
      expect(await screen.findByText('Integración desconectada')).toBeInTheDocument();
    });

    it('shows the error when the disconnection fails', async () => {
      server.use(http.patch('/api/v1/integrations/:id', () => failure(500, 'req_disc_500')));
      renderSettings('/channels?tab=integrations');
      fireEvent.click(await screen.findByRole('button', { name: `Desconectar ${integrationName()}` }));
      fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Desconectar' }));
      expect(await screen.findByText(/error al desconectar integración/i)).toBeInTheDocument();
    });
  });

  describe('cupo del plan y regreso del proveedor', () => {
    it('invites to improve the plan instead of opening a connection that would fail', async () => {
      const used = db.channels.length;
      withQuota(50, used);
      renderSettings();
      await screen.findByText(`${used} de ${used} canales`);

      fireEvent.click(screen.getByRole('button', { name: 'Conectar canal' }));

      expect(await screen.findByRole('dialog')).toBeInTheDocument();
      expect(screen.getByTestId('where')).not.toHaveTextContent('/channels/connect');
    });

    it('confirms a successful connection and cleans the address', async () => {
      renderSettings('/channels?connected=ch_nuevo');
      expect(await screen.findByText('Canal conectado correctamente.')).toBeInTheDocument();
      await waitFor(() => expect(screen.getByTestId('where')).not.toHaveTextContent('connected='));
    });

    it('confirms a successful integration connection', async () => {
      renderSettings('/channels?tab=integrations&connected=int_nuevo');
      expect(await screen.findByText('Integración conectada correctamente.')).toBeInTheDocument();
    });

    it('explains a failed connection with a generic message when the code is unknown', async () => {
      renderSettings('/channels?error=codigo_raro');
      expect(await screen.findByText(/no se pudo completar la conexión/i)).toBeInTheDocument();
      await waitFor(() => expect(screen.getByTestId('where')).not.toHaveTextContent('error='));
    });
  });
});
