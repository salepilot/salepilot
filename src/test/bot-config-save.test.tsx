import React from 'react';
import { describe, it, expect } from 'vitest';
import { fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { server } from '@/mocks/server';
import { BotConfigConflictError, useUpdateBotConfig } from '@/features/bot/api/useBotConfig';
import { mapBotConfigDtoToViewModel, type BotConfigViewModel } from '@/features/bot/api/mappers';
import { BotConfigForm } from '@/features/bot/components/BotConfigForm';
import { TestDataRouter } from './TestDataRouter';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
};

const serverConfig = {
  id: 'bot_cfg_01',
  welcomeMessage: 'Hola desde el servidor',
  defaultFallbackMessage: 'Te paso con un asesor',
  handoffMessage: 'Te conecto con una persona del equipo.',
  autoHandoffEnabled: true,
  maxUnansweredMessages: 2,
  promptInstructions: 'Instrucciones del prompt que no se editan aquí',
  businessHours: { enabled: false, timezone: 'America/Bogota', schedule: [], exceptions: [] },
  handoffHours: { enabled: true, timezone: 'America/Bogota', schedule: [{ dayOfWeek: 1, startTime: '08:00', endTime: '18:00' }], exceptions: [], channels: [] },
  outsideHandoffMessage: 'El equipo vuelve mañana a las 8.',
  callbackEnabled: true,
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
    // El mensaje de reserva del servidor y el de traspaso son campos distintos.
    expect(received['defaultFallbackMessage']).toBe('Te paso con un asesor');
    expect(received['handoffMessage']).toBe('Te conecto con una persona del equipo.');
    expect(received['handoffHours']).toEqual({
      enabled: true,
      timezone: 'America/Bogota',
      schedule: [{ dayOfWeek: 1, startTime: '08:00', endTime: '18:00' }],
      exceptions: [],
      channels: [],
    });
    expect(received['outsideHandoffMessage']).toBe('El equipo vuelve mañana a las 8.');
    // El prompt ya no se rellena con la política de envíos, y no se inventan mensajes ni descuentos
    expect(received['shippingPolicy']).toBe('');
    expect(received['maxDiscountPercentage']).toBe(0);
  });

  it('shows the conflict dialog and reloads the server version from the UI', async () => {
    const initialConfig: BotConfigViewModel = mapBotConfigDtoToViewModel({
      ...serverConfig,
      version: 1,
      botName: 'Luna',
      tone: 'cercano',
      language: 'es-CO',
      shippingPolicy: '',
      returnPolicy: '',
      outsideHoursMessage: 'Estamos fuera de horario.',
      handoffTriggers: ['asesor'],
      handoffMessage: 'Te paso con un asesor',
      quickReplies: [],
      whatsappTemplates: [],
      forbiddenTopics: [],
      maxDiscountPercentage: 0,
      updatedAt: '2026-10-30T00:00:00Z',
      businessHours: {
        enabled: true,
        timezone: 'America/Bogota',
        schedule: [{ dayOfWeek: 1, startTime: '08:00', endTime: '18:00' }],
        exceptions: [],
      },
    });

    const latest = {
      ...serverConfig,
      version: 2,
      botName: 'Luna',
      welcomeMessage: 'Versión vigente del servidor',
      outsideHoursMessage: 'Estamos fuera de horario.',
      handoffTriggers: ['asesor'],
      businessHours: {
        enabled: true,
        timezone: 'America/Bogota',
        schedule: [{ dayOfWeek: 1, startTime: '08:00', endTime: '18:00' }],
        exceptions: [],
      },
      updatedAt: '2026-10-31T00:00:00Z',
    };
    let putCalls = 0;
    let ifMatchOnRetry = '';
    server.use(
      http.put('/api/v1/bot-config', ({ request }) => {
        putCalls += 1;
        if (putCalls === 1) {
          return HttpResponse.json({ code: 'version_conflict', message: 'Otra persona guardó antes', requestId: 'req_c' }, { status: 409 });
        }
        ifMatchOnRetry = request.headers.get('If-Match') ?? '';
        return HttpResponse.json({ ...latest, version: 3, etag: 'v3', welcomeMessage: 'Guardado tras recargar' });
      }),
      http.get('/api/v1/bot-config', () => HttpResponse.json(latest)),
    );

    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
    render(
      <TestDataRouter initialEntries={['/bots/config']}>
        <QueryClientProvider client={queryClient}>
          <BotConfigForm initialConfig={initialConfig} userRole="owner" />
        </QueryClientProvider>
      </TestDataRouter>,
    );

    fireEvent.change(screen.getByLabelText(/Mensaje de bienvenida/i), { target: { value: 'Cambio local que se perderá' } });
    fireEvent.click(screen.getByRole('button', { name: /Guardar cambios/i }));

    const dialog = await screen.findByRole('dialog', { name: /La configuración cambió mientras editabas/i });
    expect(dialog).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Cargar versión nueva/i }));

    await waitFor(() => expect(screen.getByLabelText(/Mensaje de bienvenida/i)).toHaveValue('Versión vigente del servidor'));
    expect(screen.getByText(/Se cargó la versión más reciente del servidor/i)).toBeInTheDocument();

    // Tras recargar, el siguiente guardado usa la versión nueva, no la que provocó el conflicto.
    fireEvent.change(screen.getByLabelText(/Mensaje de bienvenida/i), { target: { value: 'Guardado tras recargar' } });
    fireEvent.click(screen.getByRole('button', { name: /Guardar cambios/i }));
    await waitFor(() => expect(ifMatchOnRetry).toBe('v2'));
  });

  it('el mock aplica control optimista: If-Match viejo responde 409 y el correcto guarda la versión siguiente', async () => {
    const stale = await fetch('/api/v1/bot-config', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'If-Match': 'v0' },
      body: JSON.stringify({ welcomeMessage: 'No debe aplicarse' }),
    });
    expect(stale.status).toBe(409);
    expect(((await stale.json()) as { code: string }).code).toBe('version_conflict');

    const updated = await fetch('/api/v1/bot-config', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'If-Match': 'v1' },
      body: JSON.stringify({ welcomeMessage: 'Actualizado' }),
    });
    expect(updated.status).toBe(200);
    const body = (await updated.json()) as { version: number; welcomeMessage: string };
    expect(body.version).toBe(2);
    expect(body.welcomeMessage).toBe('Actualizado');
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
