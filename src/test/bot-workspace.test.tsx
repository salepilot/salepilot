// @vitest-environment jsdom

import React, { useState } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, Link, Outlet, RouterProvider } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { server } from '@/mocks/server';
import { BotConfigDetail, BotTestPage, BotWorkspaceProvider, useBotWorkspace } from '@/features/bot';
import { SessionProvider } from '@/shared/session';
import type { User } from '@/shared/entitlements';
import { BotConfigForm } from '@/features/bot/components/BotConfigForm';
import { areBotValuesEqual } from '@/features/bot/model/botValues';
import { toFormValues } from '@/features/bot/model/formValues';
import type { BotConfigViewModel } from '@/features/bot/api/mappers';
import type { BotConfigFormValues } from '@/features/bot/model/validation';
import { UnsavedChangesGuard } from '@/shared/ui';
import { TestDataRouter } from './TestDataRouter';
import { chatSlots } from './botSimulatorHarness';

// La prueba no necesita el plan ni la IA: el workspace solo consulta la configuración del bot.
vi.mock('@/shared/entitlements', async () => {
  const actual = await vi.importActual<typeof import('@/shared/entitlements')>('@/shared/entitlements');
  return { ...actual, useFeature: () => ({ allowed: false }) };
});

const config: BotConfigViewModel = {
  id: 'bot_cfg_workspace',
  version: 1,
  etag: 'v1',
  botName: 'Asistente Test',
  tone: 'cercano',
  language: 'es-CO',
  welcomeMessage: '¡Hola! Bienvenido a la tienda.',
  shippingPolicy: 'Envíos en 2-4 días hábiles.',
  returnPolicy: 'Devoluciones en 30 días.',
  outsideHoursMessage: 'Estamos fuera de horario.',
  businessHours: { enabled: true, timezone: 'America/Bogota', schedule: [{ dayOfWeek: 1, startTime: '08:00', endTime: '18:00' }], exceptions: [] },
  autoHandoffEnabled: true,
  maxUnansweredMessages: 3,
  handoffTriggers: ['asesor'],
  handoffMessage: 'Te paso con una persona.',
  handoffHours: { enabled: true, timezone: 'America/Bogota', schedule: [{ dayOfWeek: 1, startTime: '08:00', endTime: '18:00' }], exceptions: [], channels: [] },
  outsideHandoffMessage: 'El equipo vuelve mañana a las 8.',
  callbackEnabled: true,
  defaultFallbackMessage: 'No entendí tu mensaje.',
  quickReplies: [],
  whatsappTemplates: [],
  forbiddenTopics: [],
  maxDiscountPercentage: 10,
  updatedAt: new Date('2026-10-30T00:00:00Z'),
};

const serverConfig = {
  id: config.id,
  version: config.version,
  botName: config.botName,
  tone: config.tone,
  language: config.language,
  welcomeMessage: config.welcomeMessage,
  shippingPolicy: config.shippingPolicy,
  returnPolicy: config.returnPolicy,
  outsideHoursMessage: config.outsideHoursMessage,
  businessHours: config.businessHours,
  autoHandoffEnabled: config.autoHandoffEnabled,
  maxUnansweredMessages: config.maxUnansweredMessages,
  handoffTriggers: config.handoffTriggers,
  handoffMessage: config.handoffMessage,
  handoffHours: config.handoffHours,
  outsideHandoffMessage: config.outsideHandoffMessage,
  callbackEnabled: config.callbackEnabled,
  quickReplies: config.quickReplies,
  whatsappTemplates: config.whatsappTemplates,
  forbiddenTopics: config.forbiddenTopics,
  maxDiscountPercentage: config.maxDiscountPercentage,
  defaultFallbackMessage: config.handoffMessage,
  promptInstructions: '',
};

const createQueryClient = () =>
  new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });

const Consumer: React.FC = () => {
  const workspace = useBotWorkspace();
  return (
    <div>
      <span data-testid="name">{workspace.values.botName}</span>
      <span data-testid="dirty">{String(workspace.isDirty)}</span>
      <span data-testid="messages">{workspace.chat.messages.length}</span>
      <button
        type="button"
        onClick={() =>
          workspace.setDraft({
            ...workspace.values,
            botName: workspace.values.botName === 'Borrador' ? 'Otro borrador' : 'Borrador',
          })
        }
      >
        Editar borrador
      </button>
      <button type="button" onClick={workspace.clearDraft}>
        Descartar borrador
      </button>
      <button
        type="button"
        onClick={() => {
          if (!workspace.config || !workspace.savedValues) return;
          workspace.markSaved(
            { ...workspace.savedValues, botName: 'Borrador' },
            { ...workspace.config, botName: 'Borrador' },
          );
        }}
      >
        Marcar guardado
      </button>
      <button type="button" onClick={() => workspace.chat.send('¿Cuánto tarda el envío?')}>
        Enviar prueba
      </button>
    </div>
  );
};

describe('Workspace del bot: borrador y conversación compartidos', () => {
  beforeEach(() => {
    server.use(http.get('/api/v1/bot-config', () => HttpResponse.json(serverConfig)));
  });

  it('mantiene el borrador y la conversación hasta guardar o descartar', async () => {
    render(
      <QueryClientProvider client={createQueryClient()}>
        <BotWorkspaceProvider>
          <Consumer />
        </BotWorkspaceProvider>
      </QueryClientProvider>,
    );

    await waitFor(() => expect(screen.getByTestId('name')).toHaveTextContent('Asistente Test'));
    expect(screen.getByTestId('dirty')).toHaveTextContent('false');

    fireEvent.click(screen.getByRole('button', { name: 'Editar borrador' }));
    expect(screen.getByTestId('name')).toHaveTextContent('Borrador');
    expect(screen.getByTestId('dirty')).toHaveTextContent('true');

    fireEvent.click(screen.getByRole('button', { name: 'Enviar prueba' }));
    await waitFor(() => expect(screen.getByTestId('messages')).toHaveTextContent('2'));

    fireEvent.click(screen.getByRole('button', { name: 'Marcar guardado' }));
    expect(screen.getByTestId('dirty')).toHaveTextContent('false');
    expect(screen.getByTestId('name')).toHaveTextContent('Borrador');
    expect(Number(screen.getByTestId('messages').textContent)).toBeGreaterThanOrEqual(2);

    fireEvent.click(screen.getByRole('button', { name: 'Editar borrador' }));
    expect(screen.getByTestId('name')).toHaveTextContent('Otro borrador');
    expect(screen.getByTestId('dirty')).toHaveTextContent('true');
    fireEvent.click(screen.getByRole('button', { name: 'Descartar borrador' }));
    expect(screen.getByTestId('dirty')).toHaveTextContent('false');
    expect(screen.getByTestId('name')).toHaveTextContent('Borrador');
  });

  it('compara los valores del formulario sin depender del orden de las claves', () => {
    const base = toFormValues(config);
    expect(areBotValuesEqual(base, { ...base })).toBe(true);
    expect(areBotValuesEqual(base, { ...base, botName: 'Otro' })).toBe(false);
    expect(areBotValuesEqual(base, { ...base, businessHours: { ...base.businessHours, enabled: false } })).toBe(false);
  });
});

describe('Borrador rehidratado en la ficha', () => {
  it('muestra el borrador, deja guardar y descartar vuelve a lo guardado', async () => {
    const saved = toFormValues(config);
    const draft: BotConfigFormValues = { ...saved, botName: 'Borrador visible' };
    const onDiscard = vi.fn();
    const onSaveSuccess = vi.fn();

    server.use(http.put('/api/v1/bot-config', () => HttpResponse.json({ ...serverConfig, botName: 'Borrador visible' })));

    render(
      <TestDataRouter initialEntries={['/bots/config']}>
        <QueryClientProvider client={createQueryClient()}>
          <BotConfigForm
            initialConfig={config}
            initialValues={draft}
            savedValues={saved}
            isDirtyOverride
            userRole="owner"
            onSaveSuccess={onSaveSuccess}
            onDiscardDraft={onDiscard}
          />
        </QueryClientProvider>
      </TestDataRouter>,
    );

    expect(screen.getByLabelText(/Nombre del bot/i)).toHaveValue('Borrador visible');
    expect(screen.getByText(/Tienes cambios pendientes por guardar/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Descartar/i }));
    expect(onDiscard).toHaveBeenCalledTimes(1);
    expect(screen.getByLabelText(/Nombre del bot/i)).toHaveValue('Asistente Test');

    fireEvent.change(screen.getByLabelText(/Nombre del bot/i), { target: { value: 'Borrador visible' } });
    fireEvent.click(screen.getByRole('button', { name: /Guardar cambios/i }));
    await waitFor(() => expect(onSaveSuccess).toHaveBeenCalledTimes(1));
    expect(onSaveSuccess).toHaveBeenCalledWith(
      expect.objectContaining({ botName: 'Borrador visible' }),
      expect.objectContaining({ botName: 'Borrador visible' }),
    );
  });
});

describe('Guard de cambios sin guardar en el workspace', () => {
  const Harness: React.FC<{ bypassPaths?: readonly string[] }> = ({ bypassPaths }) => {
    const [isDirty] = useState(true);
    return (
      <div>
        <Link to="/bots/config/probar">Ir a la prueba</Link>
        <Link to="/otra">Ir a otra pantalla</Link>
        <UnsavedChangesGuard isDirty={isDirty} onDiscard={() => undefined} bypassPaths={bypassPaths} />
      </div>
    );
  };

  const renderRouter = (bypassPaths?: readonly string[]) => {
    const router = createMemoryRouter(
      [
        { path: '/bots/config', element: <Harness bypassPaths={bypassPaths} /> },
        { path: '/bots/config/probar', element: <p>Pantalla de prueba</p> },
        { path: '/otra', element: <p>Otra pantalla</p> },
      ],
      { initialEntries: ['/bots/config'] },
    );
    render(<RouterProvider router={router} />);
  };

  it('deja pasar a la prueba sin pedir confirmación', async () => {
    renderRouter(['/bots/config/probar']);
    fireEvent.click(screen.getByRole('link', { name: /Ir a la prueba/i }));
    expect(await screen.findByText('Pantalla de prueba')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('pide confirmación al salir a otra sección', async () => {
    renderRouter(['/bots/config/probar']);
    fireEvent.click(screen.getByRole('link', { name: /Ir a otra pantalla/i }));
    expect(await screen.findByRole('dialog', { name: /Salir sin guardar/i })).toBeInTheDocument();
  });
});

describe('Flujo ficha → prueba → ficha', () => {
  beforeEach(() => {
    // jsdom no implementa scrollIntoView (lo usa el salto al campo).
    Element.prototype.scrollIntoView = vi.fn();
  });

  const sessionUser: User = {
    id: 'usr_owner',
    email: 'owner@ejemplo.co',
    fullName: 'Owner de prueba',
    role: 'owner',
    tenantId: 'tenant_test',
  };

  it('prueba el borrador sin diálogo y lo conserva al volver a guardar', async () => {
    server.use(http.get('/api/v1/bot-config', () => HttpResponse.json(serverConfig)));

    const router = createMemoryRouter(
      [
        {
          element: (
            <BotWorkspaceProvider>
              <Outlet />
            </BotWorkspaceProvider>
          ),
          children: [
            { path: '/bots/config', element: <BotConfigDetail /> },
            { path: '/bots/config/probar', element: <BotTestPage chatSlots={chatSlots} /> },
          ],
        },
      ],
      { initialEntries: ['/bots/config'] },
    );

    render(
      <QueryClientProvider client={createQueryClient()}>
        <SessionProvider user={sessionUser} isAuthenticated logout={async () => undefined}>
          <RouterProvider router={router} />
        </SessionProvider>
      </QueryClientProvider>,
    );

    const nameInput = await screen.findByLabelText(/Nombre del bot/i);
    fireEvent.change(nameInput, { target: { value: 'Asistente borrador' } });
    expect(await screen.findByRole('region', { name: /Aviso de cambios sin guardar/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Probar bot/i }));

    expect(await screen.findByRole('heading', { level: 1, name: /Prueba del bot/i })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
    expect(screen.getAllByText('Asistente borrador').length).toBeGreaterThan(0);

    // Editar desde un mensaje vuelve a la pestaña y al campo exactos, sin perder el borrador.
    fireEvent.click(screen.getByRole('button', { name: /Editar: Mensaje de bienvenida/i }));
    expect(await screen.findByRole('heading', { level: 1, name: /Configuración del bot/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/Nombre del bot/i)).toHaveValue('Asistente borrador');
    await waitFor(() => expect(screen.getByLabelText(/Mensaje de bienvenida/i)).toHaveFocus());

    // Y la vuelta a la prueba conserva el aviso y el borrador.
    fireEvent.click(screen.getByRole('button', { name: /Probar bot/i }));
    expect(await screen.findByRole('heading', { level: 1, name: /Prueba del bot/i })).toBeInTheDocument();
    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('link', { name: /Volver a guardar/i }));

    expect(await screen.findByRole('heading', { level: 1, name: /Configuración del bot/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/Nombre del bot/i)).toHaveValue('Asistente borrador');
    expect(await screen.findByRole('region', { name: /Aviso de cambios sin guardar/i })).toBeInTheDocument();
  });
});
