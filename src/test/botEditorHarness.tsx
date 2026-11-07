import React from 'react';
import { vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { db } from '@/mocks/db';
import { BotEditorPage } from '@/features/bot';
import type { BotConfigViewModel } from '@/features/bot/api/mappers';
import { SessionProvider } from '@/shared/session';
import type { User } from '@/shared/entitlements';
import { chatSlots } from './botSimulatorHarness';
import { TestDataRouter } from './TestDataRouter';

export const SLOW = { timeout: 12000 };

const userWithRole = (role: User['role']): User => ({
  id: 'usr_test',
  email: 'test@ejemplo.co',
  fullName: 'Persona de prueba',
  role,
  tenantId: 'tenant_test',
});

/** Escritorio: panel y prueba a la vez. Móvil: la prueba va en una hoja inferior. */
export const stubViewport = (isDesktop: boolean) => {
  window.matchMedia = vi.fn((query: string) => ({
    matches: isDesktop,
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(() => false),
  }));
};

/** Deja la configuración publicada del mock con los valores de un modelo de la vista. */
export const seedBotConfig = (config: BotConfigViewModel) => {
  db.botConfig = { ...config, promptInstructions: config.promptInstructions ?? '', etag: config.etag ?? `v${config.version}`, updatedAt: config.updatedAt.toISOString() };
  db.botDraft = null;
};

interface RenderBotEditorOptions {
  entry?: string;
  role?: User['role'];
}

/** Monta el editor del bot (la pantalla de configuración) y espera a que termine de cargar. */
export const renderBotEditor = async ({ entry = '/bots/config', role = 'owner' }: RenderBotEditorOptions = {}) => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const view = render(
    <QueryClientProvider client={queryClient}>
      <SessionProvider user={userWithRole(role)} isAuthenticated logout={async () => undefined}>
        <TestDataRouter initialEntries={[entry]}>
          <BotEditorPage chatSlots={chatSlots} />
        </TestDataRouter>
      </SessionProvider>
    </QueryClientProvider>,
  );
  await screen.findByRole('toolbar', undefined, SLOW);
  return view;
};

/** Abre una tarea del panel; si ya hay una abierta, vuelve primero a la lista. */
export const openBotTask = async (name: RegExp) => {
  const done = screen.queryByRole('button', { name: /^listo$/i });
  if (done) fireEvent.click(done);
  fireEvent.click(await screen.findByRole('button', { name }, SLOW));
};
