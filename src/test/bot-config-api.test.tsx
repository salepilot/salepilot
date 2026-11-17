// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { server } from '@/mocks/server';
import { buildBotConfigBody, useBotConfig } from '@/features/bot/api/useBotConfig';
import { DEFAULT_LANGUAGE, DEFAULT_MAX_UNANSWERED, DEFAULT_TIMEZONE, DEFAULT_TONE, INITIAL_VERSION } from '@/features/bot/api/bot.constants';
import { botConfigViewModel } from './botTestFixtures';

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{children}</QueryClientProvider>
);

describe('Configuración del bot: cuerpo y lectura', () => {
  describe('buildBotConfigBody', () => {
    it('fills every missing field with the documented default, never with invented content', () => {
      const body = buildBotConfigBody({});

      expect(body).toMatchObject({
        id: '',
        version: INITIAL_VERSION,
        botName: '',
        tone: DEFAULT_TONE,
        language: DEFAULT_LANGUAGE,
        welcomeMessage: '',
        defaultFallbackMessage: '',
        autoHandoffEnabled: false,
        maxUnansweredMessages: DEFAULT_MAX_UNANSWERED,
        promptInstructions: '',
        shippingPolicy: '',
        returnPolicy: '',
        outsideHoursMessage: '',
        handoffTriggers: [],
        handoffMessage: '',
        outsideHandoffMessage: '',
        callbackEnabled: false,
        quickReplies: [],
        whatsappTemplates: [],
        forbiddenTopics: [],
        maxDiscountPercentage: 0,
      });
      expect(body.businessHours).toEqual({ enabled: false, timezone: DEFAULT_TIMEZONE, schedule: [], exceptions: [] });
      expect(body.handoffHours).toEqual({ enabled: false, timezone: DEFAULT_TIMEZONE, schedule: [], exceptions: [], channels: [] });
      expect(() => new Date(body.updatedAt).toISOString()).not.toThrow();
    });

    it('keeps every value that is given, including the server version and the prompt instructions', () => {
      const body = buildBotConfigBody({ ...botConfigViewModel, promptInstructions: 'Sé breve', maxDiscountPercentage: 15, autoHandoffEnabled: true });

      expect(body).toMatchObject({
        id: botConfigViewModel.id,
        version: botConfigViewModel.version,
        botName: botConfigViewModel.botName,
        promptInstructions: 'Sé breve',
        maxDiscountPercentage: 15,
        autoHandoffEnabled: true,
      });
      expect(body.businessHours).toEqual(botConfigViewModel.businessHours);
      expect(body.updatedAt).toBe(botConfigViewModel.updatedAt.toISOString());
    });
  });

  describe('useBotConfig', () => {
    it('reads the configuration from the server as a view model', async () => {
      const { result } = renderHook(() => useBotConfig(), { wrapper });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(result.current.data?.botName).toBe(botConfigViewModel.botName);
    });

    it('fails when the server answers without a configuration', async () => {
      server.use(http.get('/api/v1/bot-config', () => new HttpResponse(null, { status: 204 })));
      const { result } = renderHook(() => useBotConfig(), { wrapper });
      await waitFor(() => expect(result.current.isError).toBe(true));
    });

    it('fails with the server error when the request is refused', async () => {
      server.use(http.get('/api/v1/bot-config', () => HttpResponse.json({ code: 'internal', message: 'x', requestId: 'req_bot_500' }, { status: 500 })));
      const { result } = renderHook(() => useBotConfig(), { wrapper });
      await waitFor(() => expect(result.current.isError).toBe(true));
    });
  });
});
