import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { server } from '@/mocks/server';
import { db } from '@/mocks/db';
import { ChannelCard } from '@/features/channels/components/ChannelCard';
import { ConnectChannelDialog } from '@/features/channels/components/ConnectChannelDialog';
import { ConnectIntegrationDialog } from '@/features/channels/components/ConnectIntegrationDialog';
import { EditCredentialsDialog } from '@/features/channels/components/EditCredentialsDialog';
import { toCredentials } from '@/features/channels/components/credentialsPayload';
import { IntegrationCard } from '@/features/channels/components/IntegrationCard';
import { Settings } from '@/features/channels/pages/Settings';
import { ThemeProvider } from '@/shared/theme';
import { ToastProvider, Switch } from '@/shared/ui';
import type { ChannelViewModel, IntegrationViewModel } from '@/features/channels/api/mappers';

vi.mock('@/shared/session', () => ({
  useSession: () => ({
    user: { id: 'usr_1', email: 'a@b.co', fullName: 'Ana', role: 'owner', tenantId: 'tenant_1' },
    isAuthenticated: true,
    logout: vi.fn(),
  }),
}));

const channel: ChannelViewModel = {
  id: 'chan_wa_01',
  type: 'whatsapp',
  name: 'WhatsApp Oficial Ventas',
  status: 'active',
  connectionStatus: 'connected',
  phoneNumber: '+57 300 234 5678',
  lastSyncAt: new Date('2026-10-22T10:00:00Z'),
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

const openType = (name: RegExp) => fireEvent.click(screen.getByRole('button', { name }));

describe('Canales: pasos por canal, nota del chat web, aviso y pausa', () => {
  beforeEach(() => vi.clearAllMocks());

  it('shows the steps of the selected channel and changes them when another channel is chosen', () => {
    renderWithProviders(<ConnectChannelDialog isOpen onClose={vi.fn()} navigateTo={vi.fn()} />);
    expect(screen.getByRole('heading', { name: /cómo es la conexión/i })).toBeInTheDocument();
    expect(screen.getByText(/elige tu negocio y el número de whatsapp/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('radio', { name: /instagram/i }));
    expect(screen.getByText(/elige la cuenta de instagram que quieres conectar/i)).toBeInTheDocument();
    expect(screen.queryByText(/elige tu negocio y el número de whatsapp/i)).toBeNull();

    fireEvent.click(screen.getByRole('radio', { name: /messenger/i }));
    expect(screen.getByText(/debes ser administrador de la página de facebook/i)).toBeInTheDocument();
  });

  it('tells what to have ready for each channel option', () => {
    renderWithProviders(<ConnectChannelDialog isOpen onClose={vi.fn()} navigateTo={vi.fn()} />);
    expect(screen.getByText(/necesitas una cuenta de whatsapp business y un número que puedas verificar/i)).toBeInTheDocument();
    expect(screen.getByText(/cuenta profesional de instagram vinculada a una página de facebook/i)).toBeInTheDocument();
  });

  it('does not offer the store web chat as a connectable channel and points to Mi tienda', () => {
    renderWithProviders(<ConnectChannelDialog isOpen onClose={vi.fn()} navigateTo={vi.fn()} />);
    expect(screen.queryByRole('radio', { name: /chat web|chat de la tienda/i })).toBeNull();
    expect(screen.getAllByRole('radio')).toHaveLength(3);
    expect(screen.getByRole('link', { name: /ir a mi tienda/i })).toHaveAttribute('href', expect.stringContaining('/store-settings'));
  });

  it('shows the notice after connecting with shortcuts to the bot and the chats', async () => {
    renderWithProviders(<Settings />, '/channels?connected=ch_nuevo');
    expect(await screen.findByText(/tu bot atenderá aquí según su configuración/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /ver el bot/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /ir a los chats/i })).toBeInTheDocument();
  });

  it('labels a channel the owner turned off as "En pausa" with a neutral signal, not as disconnected', () => {
    render(<ChannelCard channel={{ ...channel, status: 'inactive', connectionStatus: 'disconnected' }} onToggleStatus={vi.fn()} />);
    expect(screen.getByText('En pausa')).toBeInTheDocument();
    expect(screen.queryByText(/^desconectado$/i)).toBeNull();
    expect(screen.queryByText(/^conectado$/i)).toBeNull();
    expect(screen.getByText(/el bot responde aquí/i)).toBeInTheDocument();
  });

  it('shows "En pausa" in the channels list after the owner confirms turning one off', async () => {
    renderWithProviders(<Settings />);
    fireEvent.click(await screen.findByRole('switch', { name: /whatsapp business principal/i }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: /^desactivar$/i }));
    expect(await screen.findByText('En pausa')).toBeInTheDocument();
  });

  it('lets a switch without a text label be toggled by clicking its visible track', () => {
    const onChange = vi.fn();
    render(<Switch aria-label="Activar" checked={false} onChange={onChange} />);
    const input = screen.getByRole('switch', { name: 'Activar' });
    const track = document.querySelector(`label[for="${input.id}"]`);
    expect(track).not.toBeNull();
    if (track) fireEvent.click(track);
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('puts the store chat note right under the channel options, before the steps', () => {
    renderWithProviders(<ConnectChannelDialog isOpen onClose={vi.fn()} navigateTo={vi.fn()} />);
    const note = screen.getByRole('link', { name: /ir a mi tienda/i });
    const steps = screen.getByRole('heading', { name: /cómo es la conexión/i });
    const lastOption = screen.getAllByRole('radio').at(-1);
    expect(lastOption && lastOption.compareDocumentPosition(note) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(note.compareDocumentPosition(steps) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('names the provider in the disconnect button so several cards are not ambiguous', () => {
    const integration: IntegrationViewModel = { id: 'int_inv_1', provider: 'siigo', name: 'Siigo', status: 'connected' };
    render(<IntegrationCard integration={integration} onSync={vi.fn().mockResolvedValue(undefined)} onDisconnect={vi.fn().mockResolvedValue(undefined)} />);
    expect(screen.getByRole('button', { name: 'Desconectar Siigo' })).toHaveTextContent('Desconectar');
  });

  it('does not tell the person to look for "Cambiar credenciales" inside that same dialog', async () => {
    const integration: IntegrationViewModel = { id: 'int_inv_1', provider: 'siigo', name: 'Siigo', status: 'connected' };
    renderWithProviders(<EditCredentialsDialog integration={integration} onClose={vi.fn()} />);
    expect(await screen.findByText(/las credenciales nuevas se validan con el proveedor/i)).toBeInTheDocument();
    expect(screen.queryByText(/escribe unas nuevas desde/i)).toBeNull();
  });
});

describe('Integraciones: alta por tipo y credenciales', () => {
  beforeEach(() => vi.clearAllMocks());

  it('offers the five types in order, benefit first, before any provider', () => {
    renderWithProviders(<ConnectIntegrationDialog isOpen onClose={vi.fn()} navigateTo={vi.fn()} />);
    const types = ['Envíos', 'Facturación electrónica', 'Catálogo', 'Tienda en línea', 'Conexión propia'];
    const shown = screen
      .getAllByRole('button')
      .map((button) => types.find((type) => (button.textContent ?? '').startsWith(type)))
      .filter((type) => type !== undefined);
    expect(shown).toEqual(types);
    expect(screen.queryByRole('radio')).toBeNull();
  });

  it('narrows the providers to the chosen type and returns to the types', () => {
    renderWithProviders(<ConnectIntegrationDialog isOpen onClose={vi.fn()} navigateTo={vi.fn()} />);
    openType(/^envíos/i);
    expect(screen.getAllByRole('radio').map((radio) => radio.closest('label')?.textContent ?? '')).toEqual([
      expect.stringContaining('Servientrega'),
      expect.stringContaining('Coordinadora'),
      expect.stringContaining('Interrapidísimo'),
    ]);
    fireEvent.click(screen.getByRole('button', { name: /cambiar el tipo de integración/i }));
    expect(screen.queryByRole('radio')).toBeNull();
    expect(screen.getByRole('button', { name: /^facturación electrónica/i })).toBeInTheDocument();
  });

  it('keeps "Continuar con el proveedor" for providers authorized on their own site', async () => {
    const navigateTo = vi.fn();
    server.use(
      http.post('/api/v1/integrations/connect-sessions', () =>
        HttpResponse.json({ authorizationUrl: 'https://www.facebook.com/dialog/oauth?x=1' }, { status: 201 }),
      ),
    );
    renderWithProviders(<ConnectIntegrationDialog isOpen onClose={vi.fn()} navigateTo={navigateTo} />);
    openType(/^catálogo/i);
    expect(screen.getByRole('button', { name: /continuar con el proveedor/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /continuar con el proveedor/i }));
    await waitFor(() => expect(navigateTo).toHaveBeenCalledWith('https://www.facebook.com/dialog/oauth?x=1'));
  });

  it('says there is a next step when the provider asks for account credentials', () => {
    renderWithProviders(<ConnectIntegrationDialog isOpen onClose={vi.fn()} navigateTo={vi.fn()} />);
    openType(/^envíos/i);
    expect(screen.queryByRole('button', { name: /continuar con el proveedor/i })).toBeNull();
    expect(screen.getByRole('button', { name: /^continuar$/i })).toBeInTheDocument();
    expect(screen.getByText(/en el siguiente paso escribirás los datos de la conexión/i)).toBeInTheDocument();
    expect(screen.queryByText(/no necesitas pegar claves/i)).toBeNull();
  });

  it('validates the credentials in Spanish before sending anything', async () => {
    let called = false;
    server.use(http.post('/api/v1/integrations/credentials', () => { called = true; return HttpResponse.json({}, { status: 201 }); }));
    renderWithProviders(<ConnectIntegrationDialog isOpen onClose={vi.fn()} navigateTo={vi.fn()} />);
    openType(/^envíos/i);
    fireEvent.click(screen.getByRole('button', { name: /^continuar$/i }));
    fireEvent.click(await screen.findByRole('button', { name: /conectar con el proveedor/i }));
    expect(await screen.findByText(/escribe el usuario o correo de tu cuenta/i)).toBeInTheDocument();
    expect(screen.getByText(/la clave debe tener al menos 8 caracteres/i)).toBeInTheDocument();
    expect(called).toBe(false);
  });

  it('creates a carrier with its credentials, sends an empty contract code as null and closes', async () => {
    let received: unknown = null;
    const onClose = vi.fn();
    server.use(
      http.post('/api/v1/integrations/credentials', async ({ request }) => {
        received = await request.json();
        return HttpResponse.json(
          { id: 'int_ship_1', provider: 'servientrega', name: 'Servientrega', status: 'connected', lastSyncAt: null },
          { status: 201 },
        );
      }),
    );
    renderWithProviders(<ConnectIntegrationDialog isOpen onClose={onClose} navigateTo={vi.fn()} />);
    openType(/^envíos/i);
    fireEvent.click(screen.getByRole('button', { name: /^continuar$/i }));
    fireEvent.change(await screen.findByLabelText(/usuario de tu cuenta con la transportadora/i), { target: { value: ' negocio@ejemplo.co ' } });
    fireEvent.change(screen.getByLabelText(/clave de tu cuenta/i), { target: { value: 'ClaveSecreta1' } });
    fireEvent.click(screen.getByRole('button', { name: /conectar con el proveedor/i }));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(received).toEqual({
      provider: 'servientrega',
      name: 'Servientrega',
      credentials: { identifier: 'negocio@ejemplo.co', secret: 'ClaveSecreta1', accountCode: null },
    });
  });

  it('writes the secret only: the form never shows it back and uses a password field', async () => {
    renderWithProviders(<ConnectIntegrationDialog isOpen onClose={vi.fn()} navigateTo={vi.fn()} />);
    openType(/^facturación electrónica/i);
    fireEvent.click(screen.getByRole('button', { name: /^continuar$/i }));
    const secret = await screen.findByLabelText(/llave de acceso de la api/i);
    expect(secret).toHaveAttribute('type', 'password');
    expect(screen.queryByLabelText(/código de cliente/i)).toBeNull();
  });

  const chooseInvoicing = (provider: RegExp) => {
    openType(/^facturación electrónica/i);
    fireEvent.click(screen.getByRole('radio', { name: provider }));
    fireEvent.click(screen.getByRole('button', { name: /^continuar$/i }));
  };

  it('asks Siigo for the API user and access key only, never for the partner id', async () => {
    let received: unknown = null;
    server.use(
      http.post('/api/v1/integrations/credentials', async ({ request }) => {
        received = await request.json();
        return HttpResponse.json({ id: 'int_inv_1', provider: 'siigo', name: 'Siigo', status: 'connected', lastSyncAt: null }, { status: 201 });
      }),
    );
    const onClose = vi.fn();
    renderWithProviders(<ConnectIntegrationDialog isOpen onClose={onClose} navigateTo={vi.fn()} />);
    chooseInvoicing(/siigo/i);
    expect(await screen.findByLabelText(/usuario de la api de siigo/i)).toHaveAttribute('type', 'email');
    expect(screen.queryByLabelText(/partner/i)).toBeNull();
    expect(screen.queryByLabelText(/código de cliente/i)).toBeNull();
    fireEvent.change(screen.getByLabelText(/usuario de la api de siigo/i), { target: { value: ' api@mi-negocio.co ' } });
    fireEvent.change(screen.getByLabelText(/llave de acceso de la api/i), { target: { value: 'LlaveDeAcceso123' } });
    fireEvent.click(screen.getByRole('button', { name: /conectar con el proveedor/i }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(received).toEqual({ provider: 'siigo', name: 'Siigo', credentials: { username: 'api@mi-negocio.co', accessKey: 'LlaveDeAcceso123' } });
  });

  it('asks Alegra for the account email and the API token', async () => {
    let received: unknown = null;
    server.use(
      http.post('/api/v1/integrations/credentials', async ({ request }) => {
        received = await request.json();
        return HttpResponse.json({ id: 'int_inv_2', provider: 'alegra', name: 'Alegra', status: 'connected', lastSyncAt: null }, { status: 201 });
      }),
    );
    const onClose = vi.fn();
    renderWithProviders(<ConnectIntegrationDialog isOpen onClose={onClose} navigateTo={vi.fn()} />);
    chooseInvoicing(/alegra/i);
    fireEvent.change(await screen.findByLabelText(/correo de tu cuenta de alegra/i), { target: { value: 'ventas@mi-negocio.co' } });
    fireEvent.change(screen.getByLabelText(/token de api de alegra/i), { target: { value: 'TokenAlegra123' } });
    fireEvent.click(screen.getByRole('button', { name: /conectar con el proveedor/i }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(received).toEqual({ provider: 'alegra', name: 'Alegra', credentials: { email: 'ventas@mi-negocio.co', token: 'TokenAlegra123' } });
  });

  it('does not send an invoicing account whose email is not a valid email', async () => {
    let called = false;
    server.use(http.post('/api/v1/integrations/credentials', () => { called = true; return HttpResponse.json({}, { status: 201 }); }));
    renderWithProviders(<ConnectIntegrationDialog isOpen onClose={vi.fn()} navigateTo={vi.fn()} />);
    chooseInvoicing(/alegra/i);
    fireEvent.change(await screen.findByLabelText(/correo de tu cuenta de alegra/i), { target: { value: 'no-es-correo' } });
    fireEvent.change(screen.getByLabelText(/token de api de alegra/i), { target: { value: 'TokenAlegra123' } });
    fireEvent.click(screen.getByRole('button', { name: /conectar con el proveedor/i }));
    expect(await screen.findByText(/escribe un correo válido/i)).toBeInTheDocument();
    expect(called).toBe(false);
  });

  it('builds the contract body of each provider, with null for an empty optional code', () => {
    const generic = { identifier: ' usuario ', secret: 'ClaveSecreta1', accountCode: '  ' };
    expect(toCredentials('servientrega', generic)).toEqual({ identifier: 'usuario', secret: 'ClaveSecreta1', accountCode: null });
    expect(toCredentials('coordinadora', { ...generic, accountCode: ' 900123 ' })).toEqual({ identifier: 'usuario', secret: 'ClaveSecreta1', accountCode: '900123' });
    expect(toCredentials('interrapidisimo', generic)).toEqual({ identifier: 'usuario', secret: 'ClaveSecreta1', accountCode: null });
    expect(toCredentials('siigo', { username: ' a@b.co ', accessKey: ' clave con espacios ' })).toEqual({ username: 'a@b.co', accessKey: ' clave con espacios ' });
    expect(toCredentials('alegra', { email: ' a@b.co ', token: 'TokenAlegra123' })).toEqual({ email: 'a@b.co', token: 'TokenAlegra123' });
  });

  it('shows a fixed message with the request id when the provider rejects the credentials', async () => {
    server.use(
      http.post('/api/v1/integrations/credentials', () =>
        HttpResponse.json({ code: 'credentials_rejected', message: 'texto crudo del proveedor', requestId: 'req_cred_1' }, { status: 422 }),
      ),
    );
    renderWithProviders(<ConnectIntegrationDialog isOpen onClose={vi.fn()} navigateTo={vi.fn()} />);
    openType(/^envíos/i);
    fireEvent.click(screen.getByRole('button', { name: /^continuar$/i }));
    fireEvent.change(await screen.findByLabelText(/usuario de tu cuenta con la transportadora/i), { target: { value: 'negocio@ejemplo.co' } });
    fireEvent.change(screen.getByLabelText(/clave de tu cuenta/i), { target: { value: 'credencial-invalida' } });
    fireEvent.click(screen.getByRole('button', { name: /conectar con el proveedor/i }));
    expect(await screen.findByText(/req_cred_1/)).toBeInTheDocument();
    expect(screen.queryByText(/texto crudo del proveedor/i)).toBeNull();
  });

  it('shows shipping and invoicing cards with "Cambiar credenciales" and without "Sincronizar ahora"', () => {
    const shipping: IntegrationViewModel = { id: 'int_ship_1', provider: 'servientrega', name: 'Servientrega', status: 'connected' };
    render(
      <IntegrationCard
        integration={shipping}
        onSync={vi.fn().mockResolvedValue(undefined)}
        onDisconnect={vi.fn().mockResolvedValue(undefined)}
        onEditCredentials={vi.fn()}
      />,
    );
    expect(screen.getByRole('button', { name: /cambiar las credenciales de servientrega/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /sincronizar ahora/i })).toBeNull();
  });

  it('groups the connected integrations by type with the same headings as the picker', async () => {
    db.integrations = [
      ...db.integrations,
      { id: 'int_ship_1', provider: 'servientrega', name: 'Servientrega', status: 'connected', lastSyncAt: null },
      { id: 'int_inv_1', provider: 'siigo', name: 'Siigo', status: 'connected', lastSyncAt: null },
    ];
    renderWithProviders(<Settings />, '/channels?tab=integrations');
    expect(await screen.findByRole('heading', { name: 'Envíos' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Facturación electrónica' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Tienda en línea' })).toBeInTheDocument();
  });
});
