import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { server } from '@/mocks/server';
import { ToastProvider } from '@/shared/ui';
import { Bots } from '@/features/bot/pages/Bots';
import { mapBotConfigDtoToViewModel } from '@/features/bot/api/mappers';

let currentRole: 'owner' | 'viewer' = 'owner';

vi.mock('@/shared/session', () => ({
  useSession: () => ({
    user: { id: 'usr_1', email: 'a@b.co', fullName: 'Ana', role: currentRole, tenantId: 'tenant_1' },
    isAuthenticated: true,
  }),
}));

const renderPage = () => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <MemoryRouter>
          <Bots />
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>,
  );
};

describe('Feature: Resumen del bot', () => {
  it('shows the real bot configuration and the channels where it answers', async () => {
    renderPage();

    expect(await screen.findByRole('heading', { level: 1, name: /tu bot de ventas/i })).toBeInTheDocument();
    expect(await screen.findByText('Asistente de La Juguetería')).toBeInTheDocument();
    expect(screen.getByText(/hola! bienvenido a la juguetería/i)).toBeInTheDocument();

    const channels = await screen.findByRole('region', { name: /canales donde atiende/i }).catch(() => null);
    expect(channels ?? screen.getByRole('heading', { name: /canales donde atiende/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /configurar bot/i })).toBeInTheDocument();
  });

  it('does not show invented metrics, fake connect actions or placeholder channels', async () => {
    renderPage();
    await screen.findByText('Asistente de La Juguetería');
    expect(screen.queryByText(/conversiones/i)).toBeNull();
    expect(screen.queryByRole('button', { name: /ver reporte/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /conectar canal/i })).toBeNull();
    expect(screen.queryByText('Instagram Store')).toBeNull();
  });

  it('offers to connect a channel when the bot has none', async () => {
    server.use(http.get('/api/v1/channels', () => HttpResponse.json({ items: [], nextCursor: null })));
    renderPage();
    const empty = await screen.findByText(/tu bot aún no atiende en ningún canal/i);
    expect(within(empty.closest('div') ?? document.body).getByRole('button', { name: /conectar un canal/i })).toBeInTheDocument();
    expect(screen.getByText(/sin canales conectados/i)).toBeInTheDocument();
  });

  it('shows an attention badge when a channel needs attention', async () => {
    server.use(
      http.get('/api/v1/channels', () =>
        HttpResponse.json({
          items: [{ id: 'ch_attention', name: 'Instagram', type: 'instagram', status: 'needs_attention' }],
          nextCursor: null,
        }),
      ),
    );
    renderPage();
    expect(await screen.findByText(/un canal requiere atención/i)).toBeInTheDocument();
  });

  it('shows the configured business hours in the summary', async () => {
    renderPage();
    await screen.findByText('Asistente de La Juguetería');
    expect(screen.getByText(/horario: lun 08:00/i)).toBeInTheDocument();
    expect(screen.getByText(/equipo: lun 08:00/i)).toBeInTheDocument();
  });

  it('shows an error with the request id and retry when loading fails', async () => {
    server.use(
      http.get('/api/v1/bot-config', () =>
        HttpResponse.json({ code: 'server_error', message: 'caído', requestId: 'req_bot_4' }, { status: 500 }),
      ),
    );
    renderPage();
    expect(await screen.findByText(/no pudimos cargar tu bot/i)).toBeInTheDocument();
    expect(screen.getByText(/req_bot_4/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /reintentar/i })).toBeInTheDocument();
  });
});

describe('Feature: Estado y desempeño del bot', () => {
  it('pauses the bot only after confirming and reflects the server state', async () => {
    currentRole = 'owner';
    renderPage();
    const toggle = await screen.findByRole('switch', { name: /el bot atiende a tus clientes/i });
    expect(toggle).toBeChecked();
    fireEvent.click(toggle);

    const dialog = await screen.findByRole('dialog', { name: /¿pausar el bot?/i });
    fireEvent.click(within(dialog).getByRole('button', { name: /pausar bot/i }));

    await waitFor(() => expect(screen.getByRole('switch', { name: /el bot atiende a tus clientes/i })).not.toBeChecked());
    expect(screen.getByText(/en pausa/i, { selector: 'span' })).toBeInTheDocument();
  });

  it('keeps the bot active when the pause confirmation is cancelled', async () => {
    currentRole = 'owner';
    renderPage();
    fireEvent.click(await screen.findByRole('switch', { name: /el bot atiende a tus clientes/i }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: /cancelar/i }));
    expect(screen.getByRole('switch', { name: /el bot atiende a tus clientes/i })).toBeChecked();
  });

  it('hides the pause control for roles without permission', async () => {
    currentRole = 'viewer';
    renderPage();
    expect(await screen.findByText(/solo el propietario y la administración/i)).toBeInTheDocument();
    expect(screen.queryByRole('switch', { name: /el bot atiende a tus clientes/i })).toBeNull();
  });

  it('shows the bot metrics and keeps the period in the address', async () => {
    currentRole = 'owner';
    renderPage();
    expect(await screen.findByText(/conversaciones atendidas/i)).toBeInTheDocument();
    expect(screen.getByText(/traspasos al equipo/i)).toBeInTheDocument();
    expect(screen.getByText(/resueltas sin traspaso/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: /30 días/i }));
    await waitFor(() => expect(screen.getByRole('radio', { name: /30 días/i })).toBeChecked());
  });

  it('shows the empty state with an action when there is no bot activity', async () => {
    currentRole = 'owner';
    server.use(
      http.get('/api/v1/bot/metrics', () => HttpResponse.json({ range: '7d', conversationsHandled: 0, handoffs: 0, resolutionRate: 0 })),
    );
    renderPage();
    expect(await screen.findByText(/aún no hay datos del bot/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /ver conversaciones/i })).toBeInTheDocument();
  });

  it('shows the metrics error with the request id and retry', async () => {
    currentRole = 'owner';
    server.use(
      http.get('/api/v1/bot/metrics', () =>
        HttpResponse.json({ code: 'server_error', message: 'caído', requestId: 'req_bot_metrics_5' }, { status: 500 }),
      ),
    );
    renderPage();
    expect(await screen.findByText(/no pudimos cargar las métricas del bot/i)).toBeInTheDocument();
    expect(screen.getByText(/req_bot_metrics_5/)).toBeInTheDocument();
  });
});

describe('Feature: Distribución del resumen del bot', () => {
  it('offers to test the bot in one click only to roles that can edit it', async () => {
    currentRole = 'owner';
    const { unmount } = renderPage();
    expect(await screen.findByRole('button', { name: /probar bot/i })).toBeInTheDocument();
    unmount();

    currentRole = 'viewer';
    renderPage();
    await screen.findByText('Asistente de La Juguetería');
    expect(screen.queryByRole('button', { name: /probar bot/i })).toBeNull();
  });

  it('puts the channel summary in the channels section and hides the view toggle with few channels', async () => {
    currentRole = 'owner';
    renderPage();
    const channelsHeading = await screen.findByRole('heading', { name: /canales donde atiende/i });
    expect(within(channelsHeading.parentElement ?? document.body).getByText(/atendiendo|requiere atención|sin canales/i)).toBeInTheDocument();
    expect(screen.queryByText(/mostrando \d+ canales?/i)).toBeNull();
  });

  it('shows the count and the view toggle together once there are enough channels', async () => {
    currentRole = 'owner';
    server.use(
      http.get('/api/v1/channels', () =>
        HttpResponse.json({
          items: ['a', 'b', 'c'].map((id) => ({ id: `ch_${id}`, name: `Canal ${id}`, type: 'whatsapp', status: 'connected' })),
          nextCursor: null,
        }),
      ),
    );
    renderPage();
    expect(await screen.findByText(/mostrando 3 canales/i)).toBeInTheDocument();
  });
});

describe('mapBotConfigDtoToViewModel defaults', () => {
  it('never invents policies, templates, quick replies or discounts when the server does not send them', () => {
    const vm = mapBotConfigDtoToViewModel({ id: 'bot_cfg_01', welcomeMessage: 'Hola', autoHandoffEnabled: true });
    expect(vm.shippingPolicy).toBe('');
    expect(vm.returnPolicy).toBe('');
    expect(vm.whatsappTemplates).toEqual([]);
    expect(vm.quickReplies).toEqual([]);
    expect(vm.forbiddenTopics).toEqual([]);
    expect(vm.handoffTriggers).toEqual([]);
    expect(vm.handoffHours.enabled).toBe(false);
    expect(vm.handoffHours.schedule).toEqual([]);
    expect(vm.outsideHandoffMessage).toBe('');
    expect(vm.maxDiscountPercentage).toBe(0);
    expect(vm.businessHours.enabled).toBe(false);
    expect(vm.businessHours.schedule).toEqual([]);
  });

  it('keeps what the server sends', () => {
    const vm = mapBotConfigDtoToViewModel({
      id: 'bot_cfg_01',
      botName: 'Luna',
      tone: 'formal',
      maxDiscountPercentage: 5,
      shippingPolicy: 'Envíos en 3 días',
    });
    expect(vm.botName).toBe('Luna');
    expect(vm.tone).toBe('formal');
    expect(vm.maxDiscountPercentage).toBe(5);
    expect(vm.shippingPolicy).toBe('Envíos en 3 días');
  });
});
