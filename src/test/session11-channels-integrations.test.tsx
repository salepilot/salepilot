import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within, cleanup } from '@testing-library/react';
import { axe } from 'jest-axe';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { server } from '@/mocks/server';
import { db } from '@/mocks/db';
import { ChannelCard } from '@/features/channels/components/ChannelCard';
import { ConnectChannelDialog } from '@/features/channels/components/ConnectChannelDialog';
import { IntegrationCard } from '@/features/channels/components/IntegrationCard';
import { Settings } from '@/features/channels/pages/Settings';
import { ThemeProvider } from '@/shared/theme';
import { ToastProvider } from '@/shared/ui';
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

const renderWithProviders = (ui: React.ReactElement, path = '/channels') => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <ToastProvider>
          <MemoryRouter initialEntries={[path]}>{ui}</MemoryRouter>
        </ToastProvider>
      </ThemeProvider>
    </QueryClientProvider>,
  );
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

    it('ChannelCard switch reports the new state: turning it off asks for inactive', () => {
      const onToggle = vi.fn();
      render(<ChannelCard channel={mockChannel} onToggleStatus={onToggle} />);
      fireEvent.click(screen.getByRole('switch', { name: /whatsapp oficial ventas/i }));
      expect(onToggle).toHaveBeenCalledWith('chan_wa_01', 'inactive');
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

      await waitFor(() => expect(db.channels.find((channel) => channel.id === 'ch_whatsapp')?.status).toBe('disconnected'));
    });

    it('shows the result when the provider sends the person back and cleans the address', async () => {
      renderWithProviders(<Settings />, '/channels?connected=ch_nuevo');
      expect(await screen.findByText(/canal conectado correctamente/i)).toBeInTheDocument();
    });

    it('shows an error message when the provider reports a failure', async () => {
      renderWithProviders(<Settings />, '/channels?error=access_denied');
      expect(await screen.findByText(/no se pudo conectar el canal/i)).toBeInTheDocument();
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

      expect(await screen.findByText(/req_ch_9/)).toBeInTheDocument();
      expect(db.channels.find((channel) => channel.id === 'ch_whatsapp')?.status).toBe('connected');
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
