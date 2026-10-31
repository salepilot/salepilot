import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { server } from '@/mocks/server';
import { ToastProvider } from '@/shared/ui';
import { Bots } from '@/features/bot/pages/Bots';
import { mapBotConfigDtoToViewModel } from '@/features/bot/api/mappers';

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
