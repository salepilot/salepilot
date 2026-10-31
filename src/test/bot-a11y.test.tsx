// @vitest-environment jsdom

import React from 'react';
import { beforeAll, describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { axe } from 'jest-axe';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { server } from '@/mocks/server';
import { botConfigFixture } from '@/mocks/fixtures/botConfig';
import { BotConfigForm } from '@/features/bot/components/BotConfigForm';
import { BOTS_TABS_FOR_TEST, botConfigViewModel } from './botTestFixtures';
import { Bots } from '@/features/bot/pages/Bots';
import { BotTestPage } from '@/features/bot/pages/BotTestPage';
import { BotWorkspaceProvider } from '@/features/bot/model/BotWorkspaceProvider';
import { SessionProvider } from '@/shared/session';
import { ToastProvider } from '@/shared/ui';
import type { User } from '@/shared/entitlements';
import { chatSlots } from './botSimulatorHarness';
import { TestDataRouter } from './TestDataRouter';

const owner: User = {
  id: 'usr_owner',
  email: 'owner@ejemplo.co',
  fullName: 'Owner de prueba',
  role: 'owner',
  tenantId: 'tenant_test',
};

const createQueryClient = () => new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });

beforeAll(() => {
  Element.prototype.scrollIntoView = () => undefined;
});

describe('Accesibilidad de la superficie del bot (axe)', () => {
  it('no tiene violaciones en las cinco pestañas de la configuración', async () => {
    const { container } = render(
      <TestDataRouter initialEntries={['/bots/config']}>
        <QueryClientProvider client={createQueryClient()}>
          <BotConfigForm initialConfig={botConfigViewModel} userRole="owner" />
        </QueryClientProvider>
      </TestDataRouter>,
    );

    for (const tab of BOTS_TABS_FOR_TEST) {
      fireEvent.click(screen.getByRole('tab', { name: tab.label }));
      expect((await axe(container)).violations).toEqual([]);
    }
  }, 30_000);

  it('no tiene violaciones en modo de solo lectura', async () => {
    const { container } = render(
      <TestDataRouter initialEntries={['/bots/config']}>
        <QueryClientProvider client={createQueryClient()}>
          <BotConfigForm initialConfig={botConfigViewModel} userRole="viewer" />
        </QueryClientProvider>
      </TestDataRouter>,
    );

    expect(await screen.findByText(/Modo de solo lectura/i)).toBeInTheDocument();
    expect((await axe(container)).violations).toEqual([]);
  }, 30_000);

  it('no tiene violaciones en el resumen del bot', async () => {
    const { container } = render(
      <QueryClientProvider client={createQueryClient()}>
        <ToastProvider>
          <MemoryRouter>
            <Bots />
          </MemoryRouter>
        </ToastProvider>
      </QueryClientProvider>,
    );

    expect(await screen.findByText(botConfigFixture.botName)).toBeInTheDocument();
    expect((await axe(container)).violations).toEqual([]);
  }, 30_000);

  it('no tiene violaciones en la pantalla de prueba', async () => {
    server.use(http.get('/api/v1/bot-config', () => HttpResponse.json(botConfigFixture)));

    const { container } = render(
      <QueryClientProvider client={createQueryClient()}>
        <SessionProvider user={owner} isAuthenticated logout={async () => undefined}>
          <TestDataRouter initialEntries={['/bots/config/probar']}>
            <BotWorkspaceProvider>
              <BotTestPage chatSlots={chatSlots} />
            </BotWorkspaceProvider>
          </TestDataRouter>
        </SessionProvider>
      </QueryClientProvider>,
    );

    expect(await screen.findByRole('heading', { level: 1, name: /Prueba del bot/i })).toBeInTheDocument();
    expect((await axe(container)).violations).toEqual([]);
  }, 30_000);
});
