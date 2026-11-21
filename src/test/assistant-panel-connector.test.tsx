import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { components } from '@/shared/api';
import { server } from '@/mocks/server';
import { analytics } from '@/shared/analytics';
import { STORE_EVENTS } from '@/shared/analytics/events.constants';
import { DEFAULT_APPEARANCE } from '@/shared/storefront-theme';
import { AssistantPanelConnector, AssistantProvider } from '@/features/assistant';
import { StorefrontRoot } from '@/features/storefront/components/StorefrontRoot';

type StoreConfig = components['schemas']['StoreConfig'];

const CONFIG: StoreConfig = {
  businessName: 'Tienda Moda Demo',
  currency: 'COP',
  policies: {
    terms: 'Términos de prueba.',
    privacy: 'Privacidad de prueba.',
    shipping: 'Envíos en 2 a 5 días.',
    returns: 'Devoluciones en 30 días.',
    warranty: 'Garantía de 90 días.',
    rightOfWithdrawal: 'Retracto según la ley.',
    paymentReversal: 'Reversión del pago.',
    pqr: 'PQR de prueba.',
  },
  policiesVersion: 1,
  policiesUpdatedAt: '2026-11-05T15:00:00Z',
  legalData: { companyName: 'Tienda Moda S.A.S.', nit: '900.123.456-7', address: 'Calle 100 # 15-20, Bogotá', phone: '+576013000000', supportEmail: 'soporte@tiendamoda.co' },
  pqrChannelUrl: 'https://tiendamoda.co/pqr',
  termsUrl: 'https://tiendamoda.co/terminos',
  privacyUrl: 'https://tiendamoda.co/privacidad',
  assistant: { enabled: true },
  appearance: DEFAULT_APPEARANCE,
};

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

const publish = (patch: Partial<StoreConfig> = {}) =>
  server.use(http.get('/api/v1/store/config', () => HttpResponse.json({ ...CONFIG, ...patch })));

const renderConnector = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } })}>
      <MemoryRouter>
        <StorefrontRoot>
          <AssistantProvider>
            <AssistantPanelConnector />
          </AssistantProvider>
        </StorefrontRoot>
      </MemoryRouter>
    </QueryClientProvider>,
  );

const LOGO = { url: 'https://cdn.ejemplo.co/logo.png', alt: 'Logo del negocio', width: 400, height: 400, focalX: 0.5, focalY: 0.5 };

describe('Tienda: botón y panel del asesor (AssistantPanelConnector)', { timeout: 30_000 }, () => {
  beforeEach(() => {
    stubViewport(true);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('renders nothing when the business did not enable the assistant', async () => {
    publish({ assistant: { enabled: false } });
    renderConnector();
    await new Promise((resolve) => setTimeout(resolve, 150));
    expect(screen.queryByRole('button', { name: /abrir asistente de compras/i })).toBeNull();
  });

  it('opens the desktop panel from the launcher, tracks the opening once, and closes it', async () => {
    publish();
    const track = vi.spyOn(analytics, 'track');
    renderConnector();

    fireEvent.click(await screen.findByRole('button', { name: /abrir asistente de compras/i }));

    expect(await screen.findByText(/de tienda moda demo · asistente de ia/i)).toBeInTheDocument();
    expect(track.mock.calls.filter(([event]) => event === STORE_EVENTS.assistantOpen)).toHaveLength(1);

    fireEvent.click(screen.getAllByRole('button', { name: /cerrar asistente/i })[0]!);
    await waitFor(() => expect(track.mock.calls.filter(([event]) => event === STORE_EVENTS.assistantOpen)).toHaveLength(1));
  });

  it('shows the generic subtitle when the business has no name', async () => {
    publish({ businessName: '' });
    renderConnector();

    fireEvent.click(await screen.findByRole('button', { name: /abrir asistente de compras/i }));

    expect(await screen.findByText('Asistente de IA')).toBeInTheDocument();
  });

  it('uses the name the business chose for the assistant as the panel title', async () => {
    publish({ assistant: { enabled: true, displayName: '  Luna  ' } });
    renderConnector();

    fireEvent.click(await screen.findByRole('button', { name: /abrir asistente de compras/i }));

    expect(await screen.findByText('Luna')).toBeInTheDocument();
  });

  it('opens the bottom sheet instead of the side panel on a small screen', async () => {
    stubViewport(false);
    publish();
    renderConnector();

    fireEvent.click(await screen.findByRole('button', { name: /abrir asistente de compras/i }));

    expect(await screen.findByText(/de tienda moda demo · asistente de ia/i)).toBeInTheDocument();
  });

  describe('avatar', () => {
    /** El avatar es la imagen dentro del botón flotante (la cabecera de la tienda tiene su propio logo). */
    const avatarSrc = () => screen.getByRole('button', { name: /abrir asistente de compras/i }).querySelector('img')?.getAttribute('src') ?? null;

    it('prefers the avatar the business uploaded for the assistant', async () => {
      publish({ assistant: { enabled: true, avatarUrl: 'https://cdn.ejemplo.co/avatar.png' }, appearance: { ...DEFAULT_APPEARANCE, logo: LOGO } });
      renderConnector();
      await screen.findByRole('button', { name: /abrir asistente de compras/i });
      await waitFor(() => expect(avatarSrc()).toBe('https://cdn.ejemplo.co/avatar.png'));
    });

    it('uses a square logo as the avatar when there is no uploaded one', async () => {
      publish({ appearance: { ...DEFAULT_APPEARANCE, logo: LOGO } });
      renderConnector();
      await screen.findByRole('button', { name: /abrir asistente de compras/i });
      await waitFor(() => expect(avatarSrc()).toBe(LOGO.url));
    });

    it('does not crop a wide logo into the avatar', async () => {
      publish({ appearance: { ...DEFAULT_APPEARANCE, logo: { ...LOGO, width: 800, height: 200 } } });
      renderConnector();
      await screen.findByRole('button', { name: /abrir asistente de compras/i });
      expect(avatarSrc()).toBeNull();
    });
  });
});
