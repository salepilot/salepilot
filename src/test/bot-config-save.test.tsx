import React from 'react';
import { describe, it, expect } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { server } from '@/mocks/server';
import { BotConfigConflictError, useUpdateBotConfig } from '@/features/bot/api/useBotConfig';
import { mapBotConfigDtoToViewModel } from '@/features/bot/api/mappers';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
};

const serverConfig = {
  id: 'bot_cfg_01',
  welcomeMessage: 'Hola desde el servidor',
  defaultFallbackMessage: 'Te paso con un asesor',
  autoHandoffEnabled: true,
  maxUnansweredMessages: 2,
  promptInstructions: 'Instrucciones del prompt que no se editan aquí',
  businessHours: { enabled: false, schedule: [] },
};

describe('Guardar la configuración del bot', () => {
  it('sends only what the person configured and keeps the server prompt instructions', async () => {
    let received: Record<string, unknown> = {};
    server.use(
      http.put('/api/v1/bot-config', async ({ request }) => {
        received = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json(serverConfig);
      }),
    );

    const { result } = renderHook(() => useUpdateBotConfig(), { wrapper });
    result.current.mutate({
      input: mapBotConfigDtoToViewModel({ ...serverConfig, botName: 'Luna' }),
      currentVersion: 1,
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(received['welcomeMessage']).toBe('Hola desde el servidor');
    expect(received['promptInstructions']).toBe('Instrucciones del prompt que no se editan aquí');
    // El prompt ya no se rellena con la política de envíos, y no se inventan mensajes ni descuentos
    expect(received['shippingPolicy']).toBe('');
    expect(received['maxDiscountPercentage']).toBe(0);
  });

  it('turns a 409 from the server into a conflict error carrying the current version', async () => {
    server.use(
      http.put('/api/v1/bot-config', () =>
        HttpResponse.json({ code: 'version_conflict', message: 'Otra persona guardó antes', requestId: 'req_c' }, { status: 409 }),
      ),
      http.get('/api/v1/bot-config', () => HttpResponse.json({ ...serverConfig, welcomeMessage: 'Versión vigente' })),
    );

    const { result } = renderHook(() => useUpdateBotConfig(), { wrapper });
    result.current.mutate({ input: mapBotConfigDtoToViewModel(serverConfig), currentVersion: 1 });
    await waitFor(() => expect(result.current.isError).toBe(true));

    expect(result.current.error).toBeInstanceOf(BotConfigConflictError);
    expect((result.current.error as BotConfigConflictError).serverConfig.welcomeMessage).toBe('Versión vigente');
  });
});
