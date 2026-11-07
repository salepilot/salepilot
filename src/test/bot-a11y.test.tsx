// @vitest-environment jsdom

import React from 'react';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { axe } from 'jest-axe';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { db } from '@/mocks/db';
import { botConfigFixture } from '@/mocks/fixtures/botConfig';
import { BOTS_TABS_FOR_TEST, botConfigViewModel } from './botTestFixtures';
import { openBotTask, renderBotEditor, seedBotConfig, stubViewport } from './botEditorHarness';
import { Bots } from '@/features/bot/pages/Bots';
import { ToastProvider } from '@/shared/ui';
const createQueryClient = () => new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });

beforeAll(() => {
  Element.prototype.scrollIntoView = () => undefined;
});

beforeEach(() => {
  db.reset();
  seedBotConfig(botConfigViewModel);
  stubViewport(true);
});

describe('Accesibilidad de la superficie del bot (axe)', () => {
  it('no tiene violaciones en la lista de tareas ni en las cinco tareas de la configuración', async () => {
    const { container } = await renderBotEditor();
    expect((await axe(container)).violations).toEqual([]);

    for (const task of BOTS_TABS_FOR_TEST) {
      await openBotTask(task.label);
      expect((await axe(container)).violations).toEqual([]);
    }
  }, 60_000);

  it('no tiene violaciones en modo de solo lectura', async () => {
    const { container } = await renderBotEditor({ role: 'viewer' });
    expect(await screen.findByText(/solo lectura/i)).toBeInTheDocument();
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

});
