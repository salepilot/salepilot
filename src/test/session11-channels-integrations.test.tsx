import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within, cleanup } from '@testing-library/react';
import { axe } from 'jest-axe';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { server } from '@/mocks/server';
import { db } from '@/mocks/db';
import { ChannelCard } from '@/features/channels/components/ChannelCard';
import { ConnectChannelDialog } from '@/features/channels/components/ConnectChannelDialog';
import { IntegrationCard } from '@/features/channels/components/IntegrationCard';
import { Settings } from '@/features/channels/pages/Settings';
import { ChannelsConnectPage } from '@/features/channels/pages/ChannelsConnectPage';
import { ThemeProvider } from '@/shared/theme';
import { ToastProvider } from '@/shared/ui';
import { SubscriptionProvider } from '@/shared/entitlements';
import { ConnectIntegrationDialog } from '@/features/channels/components/ConnectIntegrationDialog';
import { redirectToProvider } from '@/features/channels/channels.constants';
import type { ChannelViewModel, IntegrationViewModel } from '@/features/channels/api/mappers';

let currentRole: 'owner' | 'viewer' = 'owner';

vi.mock('@/shared/session', () => ({
  useSession: () => ({
    user: { id: 'usr_1', email: 'a@b.co', fullName: 'Ana', role: currentRole, tenantId: 'tenant_1' },
    isAuthenticated: true,
    logout: vi.fn(),
  }),
}));

const mockChannel: ChannelViewModel = {
  id: 'chan_wa_01',
  type: 'whatsapp',
  name: 'WhatsApp Oficial Ventas',
  status: 'active',
  connectionStatus: 'connected',
  phoneNumber: '+57 300 234 5678',
  lastSyncAt: new Date('2026-10-22T10:00:00Z'),
};

const mockIntegration: IntegrationViewModel = {
  id: 'integ_shopify_01',
  provider: 'shopify',
  name: 'Tienda Shopify Principal',
  status: 'connected',
};

const renderWithProviders = (ui: React.ReactElement, path = '/channels', withPlan = false) => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const content = withPlan ? <SubscriptionProvider>{ui}</SubscriptionProvider> : ui;
  return render(
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <ToastProvider>
          <MemoryRouter initialEntries={[path]}>{content}</MemoryRouter>
        </ToastProvider>
      </ThemeProvider>
    </QueryClientProvider>,
  );
};

const renderChannelsRoute = (path = '/channels') => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <ToastProvider>
          <MemoryRouter initialEntries={[path]}>
            <Routes>
              <Route path="/channels" element={<Settings />} />
              <Route path="/channels/connect" element={<ChannelsConnectPage />} />
            </Routes>
          </MemoryRouter>
        </ToastProvider>
      </ThemeProvider>
    </QueryClientProvider>,
  );
};

const confirmDialog = async (name: RegExp) => {
  const dialog = await screen.findByRole('dialog');
  fireEvent.click(within(dialog).getByRole('button', { name }));
};

describe('Sesión 11 - Canales e Integraciones', () => {
  beforeEach(() => {
    currentRole = 'owner';
    vi.clearAllMocks();
  });

  describe('Tarjetas', () => {
    it('ChannelCard displays the masked phone number and never invents an account handle', () => {
      render(<ChannelCard channel={mockChannel} onToggleStatus={vi.fn()} />);
      expect(screen.getByText('WhatsApp Oficial Ventas')).toBeInTheDocument();
      expect(screen.getByText('•••• •••• 5678')).toBeInTheDocument();
      expect(screen.getByText('Conectado')).toBeInTheDocument();

      const withoutPhone = { ...mockChannel, phoneNumber: undefined };
      render(<ChannelCard channel={withoutPhone} onToggleStatus={vi.fn()} />);
      expect(screen.queryByText(/_oficial/)).toBeNull();
      expect(screen.getByText(/cuenta no informada/i)).toBeInTheDocument();
    });

    it('ChannelCard asks for confirmation before turning a channel off, and turns it on directly', async () => {
      const onToggle = vi.fn();
      const { rerender } = render(<ChannelCard channel={mockChannel} onToggleStatus={onToggle} />);
      fireEvent.click(screen.getByRole('switch', { name: /whatsapp oficial ventas/i }));
      expect(onToggle).not.toHaveBeenCalled();
      await confirmDialog(/desactivar/i);
      expect(onToggle).toHaveBeenCalledWith('chan_wa_01', 'inactive');

      onToggle.mockClear();
      rerender(<ChannelCard channel={{ ...mockChannel, status: 'inactive', connectionStatus: 'disconnected' }} onToggleStatus={onToggle} />);
      fireEvent.click(screen.getByRole('switch', { name: /whatsapp oficial ventas/i }));
      expect(onToggle).toHaveBeenCalledWith('chan_wa_01', 'active');
    });

    it('ChannelCard explains why a channel needs attention and offers to reconnect it', () => {
      const onReconnect = vi.fn();
      const channel: ChannelViewModel = { ...mockChannel, status: 'inactive', connectionStatus: 'needs_attention', statusReason: 'token_expired' };
      render(<ChannelCard channel={channel} onToggleStatus={vi.fn()} onReconnect={onReconnect} />);
      expect(screen.getByText(/la autorización caducó/i)).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: /reconectar el canal whatsapp oficial ventas/i }));
      expect(onReconnect).toHaveBeenCalledWith(channel);
    });

    it('ChannelCard asks for confirmation before deleting a channel', async () => {
      const onDelete = vi.fn();
      render(<ChannelCard channel={mockChannel} onToggleStatus={vi.fn()} onDelete={onDelete} />);
      fireEvent.click(screen.getByRole('button', { name: /eliminar el canal whatsapp oficial ventas/i }));
      expect(onDelete).not.toHaveBeenCalled();
      await confirmDialog(/^eliminar$/i);
      expect(onDelete).toHaveBeenCalledWith('chan_wa_01');
    });

    it('ChannelCard hides reconnect and delete for read only roles', () => {
      const channel: ChannelViewModel = { ...mockChannel, status: 'inactive', connectionStatus: 'needs_attention' };
      render(<ChannelCard channel={channel} onToggleStatus={vi.fn()} onReconnect={vi.fn()} onDelete={vi.fn()} readOnly />);
      expect(screen.queryByRole('button', { name: /reconectar|eliminar/i })).toBeNull();
    });

    it('IntegrationCard triggers sync and asks for confirmation before disconnecting', async () => {
      const handleSync = vi.fn().mockResolvedValue(undefined);
      const handleDisconnect = vi.fn().mockResolvedValue(undefined);
      render(<IntegrationCard integration={mockIntegration} onSync={handleSync} onDisconnect={handleDisconnect} />);

      expect(screen.getByText('Tienda Shopify Principal')).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: /sincronizar ahora/i }));
      await waitFor(() => expect(handleSync).toHaveBeenCalledWith('integ_shopify_01'));

      const disconnectBtn = screen.getByRole('button', { name: /desconectar/i });
      await waitFor(() => expect(disconnectBtn).not.toBeDisabled());
      fireEvent.click(disconnectBtn);

      const dialog = await screen.findByRole('dialog');
      fireEvent.click(within(dialog).getByRole('button', { name: /desconectar/i }));
      await waitFor(() => expect(handleDisconnect).toHaveBeenCalledWith('integ_shopify_01'));
    });

    it('offers to reconnect (not to sync) a disconnected integration', () => {
      render(
        <IntegrationCard
          integration={{ ...mockIntegration, status: 'disconnected' }}
          onSync={vi.fn().mockResolvedValue(undefined)}
          onDisconnect={vi.fn().mockResolvedValue(undefined)}
        />,
      );
      expect(screen.getByRole('button', { name: /reconectar integración/i })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /sincronizar ahora/i })).toBeNull();
    });
  });

  describe('Conectar un canal', () => {
    it('asks the server to start the connection and redirects to the provider it returns, without asking for secrets', async () => {
      const navigateTo = vi.fn();
      let received: unknown = null;
      server.use(
        http.post('/api/v1/channels/connect-sessions', async ({ request }) => {
          received = await request.json();
          return HttpResponse.json({ authorizationUrl: 'https://www.facebook.com/dialog/oauth?client_id=1' }, { status: 201 });
        }),
      );
      renderWithProviders(<ConnectChannelDialog isOpen onClose={vi.fn()} navigateTo={navigateTo} />);

      expect(screen.queryByLabelText(/token|secreto|clave/i)).toBeNull();
      fireEvent.click(screen.getByRole('radio', { name: /instagram/i }));
      fireEvent.change(screen.getByLabelText(/nombre del canal/i), { target: { value: 'Instagram Tienda' } });
      fireEvent.click(screen.getByRole('button', { name: /continuar con el proveedor/i }));

      await waitFor(() => expect(navigateTo).toHaveBeenCalledWith('https://www.facebook.com/dialog/oauth?client_id=1'));
      expect(received).toEqual({ type: 'instagram', name: 'Instagram Tienda' });
    });

    it('validates the name in Spanish before calling the server', async () => {
      const navigateTo = vi.fn();
      renderWithProviders(<ConnectChannelDialog isOpen onClose={vi.fn()} navigateTo={navigateTo} />);
      fireEvent.change(screen.getByLabelText(/nombre del canal/i), { target: { value: ' ' } });
      fireEvent.click(screen.getByRole('button', { name: /continuar con el proveedor/i }));
      expect(await screen.findByText(/escribe un nombre de al menos 2 caracteres/i)).toBeInTheDocument();
      expect(navigateTo).not.toHaveBeenCalled();
    });

    it('explains a plan limit with the request id', async () => {
      server.use(
        http.post('/api/v1/channels/connect-sessions', () =>
          HttpResponse.json({ code: 'plan_limit_reached', message: 'límite', requestId: 'req_plan_1' }, { status: 402 }),
        ),
      );
      renderWithProviders(<ConnectChannelDialog isOpen onClose={vi.fn()} navigateTo={vi.fn()} />);
      fireEvent.click(screen.getByRole('button', { name: /continuar con el proveedor/i }));
      expect(await screen.findByText(/tu plan no permite más canales/i)).toBeInTheDocument();
      expect(screen.getByText(/req_plan_1/)).toBeInTheDocument();
    });

    it('locks Instagram when the plan does not include it', async () => {
      server.use(
        http.get('/api/v1/billing/entitlements', () =>
          HttpResponse.json({
            limits: { messages_month: 500, channels: 5, seats: 1, connectors: 1, ai_tokens: 1, import_rows_per_job: 1 },
            features: { 'channels.instagram': false },
            usage: { messages_month: 0, channels: 0, seats: 0, connectors: 0, ai_tokens: 0 },
            usageResetsAt: new Date().toISOString(),
          }),
        ),
      );
      renderWithProviders(<ConnectChannelDialog isOpen onClose={vi.fn()} navigateTo={vi.fn()} />, '/channels', true);
      await waitFor(() => expect(screen.getByRole('radio', { name: /instagram/i })).toBeDisabled());
      expect(screen.getByText(/requiere un plan superior/i)).toBeInTheDocument();
    });

    it('does not let the form be sent while offline', () => {
      const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
      renderWithProviders(<ConnectChannelDialog isOpen onClose={vi.fn()} navigateTo={vi.fn()} />);
      expect(screen.getByRole('button', { name: /continuar con el proveedor/i })).toBeDisabled();
      online.mockRestore();
    });

    it('integration dialog explains a plan limit', async () => {
      server.use(
        http.post('/api/v1/integrations/connect-sessions', () =>
          HttpResponse.json({ code: 'plan_limit_reached', message: 'límite', requestId: 'req_int_1' }, { status: 402 }),
        ),
      );
      renderWithProviders(<ConnectIntegrationDialog isOpen onClose={vi.fn()} navigateTo={vi.fn()} />);
      fireEvent.click(screen.getByRole('button', { name: /^tienda en línea/i }));
      fireEvent.click(screen.getByRole('button', { name: /continuar con el proveedor/i }));
      expect(await screen.findByText(/tu plan no permite más integraciones/i)).toBeInTheDocument();
      expect(screen.getByText(/req_int_1/)).toBeInTheDocument();
    });

    it('only redirects to https providers or to this same application', () => {
      expect(() => redirectToProvider('javascript:alert(1)')).toThrow();
      expect(() => redirectToProvider('http://sitio-externo.com/oauth')).toThrow();
      expect(() => redirectToProvider('data:text/html,<script>1</script>')).toThrow();
    });

    it('returns inside the app without a full reload when the provider is this same application', () => {
      const popstate = vi.fn();
      window.addEventListener('popstate', popstate);
      redirectToProvider(`${window.location.origin}/channels?connected=ch_9`);
      window.removeEventListener('popstate', popstate);
      expect(window.location.pathname).toBe('/channels');
      expect(window.location.search).toBe('?connected=ch_9');
      expect(popstate).toHaveBeenCalledTimes(1);
    });
  });

  describe('Pantalla de Canales', () => {
    it('lists the channels and persists turning one off through the API', async () => {
      renderWithProviders(<Settings />);
      expect(await screen.findByRole('heading', { level: 1, name: /canales e integraciones|gestión/i })).toBeInTheDocument();

      const toggle = await screen.findByRole('switch', { name: /whatsapp business principal/i });
      expect(toggle).toBeChecked();
      fireEvent.click(toggle);
      await confirmDialog(/desactivar/i);

      await waitFor(() => expect(db.channels.find((channel) => channel.id === 'ch_whatsapp')?.status).toBe('disconnected'));
    });

    it('shows the result when the provider sends the person back and cleans the address', async () => {
      renderWithProviders(<Settings />, '/channels?connected=ch_nuevo');
      expect(await screen.findByText(/canal conectado correctamente/i)).toBeInTheDocument();
    });

    it('shows an error message when the provider reports a failure', async () => {
      renderWithProviders(<Settings />, '/channels?error=access_denied');
      expect(await screen.findByText(/no se concedieron los permisos/i)).toBeInTheDocument();
    });

    it('is read only for roles that cannot manage channels', async () => {
      currentRole = 'viewer';
      renderWithProviders(<Settings />);
      const toggle = await screen.findByRole('switch', { name: /whatsapp business principal/i });
      expect(toggle).toBeDisabled();
      expect(screen.queryByRole('button', { name: /conectar canal/i })).toBeNull();
    });

    it('shows an error with the request id and retry when channels cannot be loaded', async () => {
      server.use(
        http.get('/api/v1/channels', () =>
          HttpResponse.json({ code: 'server_error', message: 'caído', requestId: 'req_ch_7' }, { status: 500 }),
        ),
      );
      renderWithProviders(<Settings />);
      expect(await screen.findByText(/req_ch_7/)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /reintentar/i })).toBeInTheDocument();
    });

    it('shows the request id when a channel cannot be updated', async () => {
      server.use(
        http.patch('/api/v1/channels/:id', () =>
          HttpResponse.json({ code: 'server_error', message: 'caído', requestId: 'req_ch_9' }, { status: 500 }),
        ),
      );
      renderWithProviders(<Settings />);
      const toggle = await screen.findByRole('switch', { name: /whatsapp business principal/i });
      fireEvent.click(toggle);
      await confirmDialog(/desactivar/i);

      expect(await screen.findByText(/req_ch_9/)).toBeInTheDocument();
      expect(db.channels.find((channel) => channel.id === 'ch_whatsapp')?.status).toBe('connected');
    });

    it('explains a missing permission instead of a generic error when the server answers 403', async () => {
      server.use(
        http.patch('/api/v1/channels/:id', () =>
          HttpResponse.json({ code: 'forbidden', message: 'no', requestId: 'req_403' }, { status: 403 }),
        ),
      );
      renderWithProviders(<Settings />);
      fireEvent.click(await screen.findByRole('switch', { name: /whatsapp business principal/i }));
      await confirmDialog(/desactivar/i);
      expect(await screen.findByText(/tu rol no puede hacer este cambio/i)).toBeInTheDocument();
    });

    it('reconnects a channel that needs attention without creating another one', async () => {
      db.channels = db.channels.map((channel) =>
        channel.id === 'ch_instagram'
          ? { ...channel, status: 'needs_attention', statusReason: 'token_expired', lastSyncAt: null }
          : channel,
      );
      let received: unknown = null;
      server.use(
        http.post('/api/v1/channels/connect-sessions', async ({ request }) => {
          received = await request.json();
          return HttpResponse.json({ authorizationUrl: window.location.origin + '/channels?connected=ch_instagram' }, { status: 201 });
        }),
      );
      renderWithProviders(<Settings />);
      fireEvent.click(await screen.findByRole('button', { name: /reconectar el canal instagram direct/i }));
      await waitFor(() => expect(received).toEqual({ type: 'instagram', name: 'Instagram Direct', reconnectChannelId: 'ch_instagram' }));
    });

    it('deletes a channel after confirming', async () => {
      renderWithProviders(<Settings />);
      fireEvent.click(await screen.findByRole('button', { name: /eliminar el canal instagram direct/i }));
      await confirmDialog(/^eliminar$/i);
      await waitFor(() => expect(db.channels.some((channel) => channel.id === 'ch_instagram')).toBe(false));
    });

    it('invites to upgrade instead of opening the dialog when the plan has no channels left', async () => {
      const total = db.channels.length;
      db.billingEntitlements = { ...db.billingEntitlements, limits: { ...db.billingEntitlements.limits, channels: total } };
      renderWithProviders(<Settings />, '/channels', true);
      expect(await screen.findByText(new RegExp(`${total} de ${total} canales`, 'i'))).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: /conectar canal/i }));
      expect(await screen.findByText(/más canales/i)).toBeInTheDocument();
      expect(screen.queryByRole('radio', { name: /whatsapp/i })).toBeNull();
    });

    it('connects an integration from its own page opened by the integrations tab', async () => {
      let received: unknown = null;
      server.use(
        http.post('/api/v1/integrations/connect-sessions', async ({ request }) => {
          received = await request.json();
          return HttpResponse.json({ authorizationUrl: window.location.origin + '/channels?tab=integrations&connected=int_9' }, { status: 201 });
        }),
      );
      renderChannelsRoute('/channels?tab=integrations');
      fireEvent.click(await screen.findByRole('button', { name: /conectar integración/i }));
      expect(await screen.findByRole('heading', { level: 1, name: /conectar una integración/i })).toBeInTheDocument();
      fireEvent.click(await screen.findByRole('button', { name: /^tienda en línea/i }));
      fireEvent.click(await screen.findByRole('radio', { name: /woocommerce/i }));
      fireEvent.click(screen.getByRole('button', { name: /continuar con el proveedor/i }));
      await waitFor(() => expect(received).toEqual({ provider: 'woocommerce', name: 'WooCommerce' }));
    });

    it('shows the integration result when the provider sends the person back', async () => {
      renderWithProviders(<Settings />, '/channels?tab=integrations&connected=int_9');
      expect(await screen.findByText(/integración conectada correctamente/i)).toBeInTheDocument();
    });

    it('has no detectable accessibility violations on the channels screen', async () => {
      const { container } = renderWithProviders(<Settings />);
      await screen.findByRole('switch', { name: /whatsapp business principal/i });
      const results = await axe(container);
      expect(results.violations).toEqual([]);
    });

    it('keeps the active tab in the address and opens it from there', async () => {
      const LocationProbe = () => {
        const location = useLocation();
        return <span data-testid="location-search">{location.search}</span>;
      };
      renderWithProviders(
        <>
          <Settings />
          <LocationProbe />
        </>,
      );
      await screen.findByRole('switch', { name: /whatsapp business principal/i });
      fireEvent.click(screen.getByRole('tab', { name: /integraciones/i }));
      expect(screen.getByTestId('location-search')).toHaveTextContent('?tab=integrations');
      expect(await screen.findByText('Tienda Shopify')).toBeInTheDocument();

      cleanup();
      renderWithProviders(<Settings />, '/channels?tab=integrations');
      expect(await screen.findByText('Tienda Shopify')).toBeInTheDocument();
    });

    it('disables channel changes while offline', async () => {
      const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
      renderWithProviders(<Settings />);

      const toggle = await screen.findByRole('switch', { name: /whatsapp business principal/i });
      expect(toggle).toBeDisabled();
      expect(screen.getByRole('button', { name: /conectar canal/i })).toBeDisabled();
      online.mockRestore();
    });
  });
});
