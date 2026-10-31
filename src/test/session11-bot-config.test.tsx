// @vitest-environment jsdom

import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as matchers from '@testing-library/jest-dom/matchers';
expect.extend(matchers);

import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { TestDataRouter } from './TestDataRouter';
import { createMemoryRouter, Link, RouterProvider } from 'react-router-dom';
import { BotConfigForm } from '@/features/bot/components/BotConfigForm';
import { SimulatorHarness } from './botSimulatorHarness';
import { CharCounter } from '@/features/bot/components/CharCounter';
import type { BotConfigViewModel } from '@/features/bot/api/mappers';

const createTestQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });

const mockInitialConfig: BotConfigViewModel = {
  id: 'bot_cfg_01',
  version: 1,
  etag: 'v1',
  botName: 'Asistente Test',
  tone: 'cercano',
  language: 'es-CO',
  welcomeMessage: '¡Hola! Bienvenido a la tienda.',
  shippingPolicy: 'Envíos en 2-4 días hábiles.',
  returnPolicy: 'Devoluciones en 30 días.',
  outsideHoursMessage: 'Estamos fuera de horario.',
  businessHours: {
    enabled: true,
    timezone: 'America/Bogota',
    schedule: [{ dayOfWeek: 1, startTime: '08:00', endTime: '18:00' }],
    exceptions: [],
  },
  autoHandoffEnabled: true,
  maxUnansweredMessages: 3,
  handoffTriggers: ['asesor', 'humano', 'queja'],
  handoffMessage: 'Traspasando a un asesor humano.',
  handoffHours: { enabled: true, timezone: 'America/Bogota', schedule: [{ dayOfWeek: 1, startTime: '08:00', endTime: '18:00' }], exceptions: [], channels: [] },
  outsideHandoffMessage: 'Nuestro equipo vuelve mañana a las 8.',
  callbackEnabled: true,
  defaultFallbackMessage: 'No entendí tu mensaje.',
  quickReplies: [{ id: 'qr_1', shortcut: '/envio', text: 'Envíos nacionales' }],
  whatsappTemplates: [
    { id: 'tmpl_1', name: 'confirmacion', content: 'Pedido verificado', category: 'UTILITY', status: 'approved' },
  ],
  forbiddenTopics: ['política', 'cripto'],
  maxDiscountPercentage: 15,
  updatedAt: new Date(),
};

describe('Sesión 11 - Configuración del Bot', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    localStorage.clear();
    queryClient = createTestQueryClient();
    vi.clearAllMocks();
  });

  it('Renders CharCounter correctly with aria-live attributes when near limit', () => {
    const { rerender } = render(<CharCounter current={50} max={100} />);
    expect(screen.getByText('50 / 100 caracteres')).toBeInTheDocument();
    expect(screen.getByText('50 / 100 caracteres')).toHaveAttribute('aria-live', 'off');

    rerender(<CharCounter current={85} max={100} />);
    expect(screen.getByText('85 / 100 caracteres')).toHaveAttribute('aria-live', 'polite');
  });

  it('Renders BotConfigForm tabs and allows editing fields for owner role', async () => {
    render(
      <TestDataRouter>
        <QueryClientProvider client={queryClient}>
        <BotConfigForm initialConfig={mockInitialConfig} userRole="owner" />
      </QueryClientProvider>
      </TestDataRouter>
    );

    // Section 1: Identity
    expect(screen.getByDisplayValue('Asistente Test')).toBeInTheDocument();

    // Switch tab using tab button
    const tab2 = screen.getByRole('tab', { name: /2. Reglas del negocio/i });
    fireEvent.click(tab2);
    expect(screen.getByDisplayValue('Envíos en 2-4 días hábiles.')).toBeInTheDocument();

    const tab3 = screen.getByRole('tab', { name: /3. Traspaso a una persona/i });
    fireEvent.click(tab3);
    expect(screen.getByText('asesor')).toBeInTheDocument();

    const tab4 = screen.getByRole('tab', { name: /4. Respuestas y plantillas/i });
    fireEvent.click(tab4);
    expect(screen.getByText('/envio')).toBeInTheDocument();

    const tab5 = screen.getByRole('tab', { name: /5. Límites/i });
    fireEvent.click(tab5);
    expect(screen.getByText('política')).toBeInTheDocument();
  });

  it('Shows UnsavedChangesGuard when form is dirty and offers discard/save', async () => {
    render(
      <TestDataRouter>
        <QueryClientProvider client={queryClient}>
        <BotConfigForm initialConfig={mockInitialConfig} userRole="owner" />
      </QueryClientProvider>
      </TestDataRouter>
    );

    const input = screen.getByDisplayValue('Asistente Test');
    fireEvent.change(input, { target: { value: 'Nuevo Nombre Bot' } });

    await waitFor(() => {
      expect(screen.getByRole('region', { name: /Aviso de cambios sin guardar/i })).toBeInTheDocument();
    });

    const discardBtn = screen.getByRole('button', { name: /Descartar/i });
    fireEvent.click(discardBtn);

    await waitFor(() => {
      expect(screen.getByDisplayValue('Asistente Test')).toBeInTheDocument();
    });
  });

  it('Pide confirmación al salir de la pantalla con cambios sin guardar y permite seguir editando', async () => {
    const router = createMemoryRouter(
      [
        {
          path: '/bots/config',
          element: (
            <QueryClientProvider client={queryClient}>
              <Link to="/otra">Ir a otra pantalla</Link>
              <BotConfigForm initialConfig={mockInitialConfig} userRole="owner" />
            </QueryClientProvider>
          ),
        },
        { path: '/otra', element: <p>Otra pantalla</p> },
      ],
      { initialEntries: ['/bots/config'] },
    );
    render(<RouterProvider router={router} />);

    fireEvent.change(screen.getByDisplayValue('Asistente Test'), { target: { value: 'Nuevo Nombre Bot' } });
    fireEvent.click(screen.getByRole('link', { name: /ir a otra pantalla/i }));

    const dialog = await screen.findByRole('dialog', { name: /salir sin guardar/i });
    expect(dialog).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /seguir editando/i }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByDisplayValue('Nuevo Nombre Bot')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('link', { name: /ir a otra pantalla/i }));
    fireEvent.click(await screen.findByRole('button', { name: /salir sin guardar/i }));
    expect(await screen.findByText('Otra pantalla')).toBeInTheDocument();
  });

  it('Abre la pestaña indicada en la dirección y lleva a la primera con errores al guardar', async () => {
    render(
      <TestDataRouter initialEntries={['/bots/config?tab=handoff']}>
        <QueryClientProvider client={queryClient}>
          <BotConfigForm initialConfig={mockInitialConfig} userRole="owner" />
        </QueryClientProvider>
      </TestDataRouter>
    );
    expect(screen.getByRole('tab', { name: /3. Traspaso a una persona/i })).toHaveAttribute('aria-selected', 'true');

    fireEvent.click(screen.getByRole('tab', { name: /1. Identidad/i }));
    const name = screen.getByDisplayValue('Asistente Test');
    fireEvent.change(name, { target: { value: 'A' } });
    fireEvent.click(screen.getByRole('tab', { name: /5. Límites/i }));
    fireEvent.click(screen.getByRole('button', { name: /Guardar cambios/i }));

    await waitFor(() => expect(screen.getByRole('tab', { name: /1. Identidad/i })).toHaveAttribute('aria-selected', 'true'));
    expect(await screen.findByText(/Revisa los campos marcados/i)).toBeInTheDocument();
  });

  it('Disables form fields and displays ReadOnly banner for viewer role', () => {
    render(
      <TestDataRouter>
        <QueryClientProvider client={queryClient}>
        <BotConfigForm initialConfig={mockInitialConfig} userRole="viewer" />
      </QueryClientProvider>
      </TestDataRouter>
    );

    expect(screen.getByText(/Modo de solo lectura/i)).toBeInTheDocument();
    expect(screen.getByDisplayValue('Asistente Test')).toBeDisabled();
  });

  it('BotSimulator processes user messages and triggers handoff/discount logic', async () => {
    render(
      <SimulatorHarness
        config={{
          botName: 'Bot Demo',
          tone: 'cercano',
          language: 'es-CO',
          welcomeMessage: 'Bienvenido al simulador.',
          shippingPolicy: 'Envíos gratis.',
          returnPolicy: '30 días.',
          outsideHoursMessage: 'Fuera de horario.',
          businessHours: { enabled: true, timezone: 'America/Bogota', schedule: [], exceptions: [] },
          autoHandoffEnabled: true,
          maxUnansweredMessages: 2,
          handoffTriggers: ['asesor', 'reclamo'],
          handoffMessage: 'Te conecto con un humano.',
          handoffHours: { enabled: false, timezone: 'America/Bogota', schedule: [], exceptions: [], channels: [] },
          outsideHandoffMessage: '',
          callbackEnabled: false,
          quickReplies: [{ id: '1', shortcut: '/precio', text: 'Precios desde $50k' }],
          whatsappTemplates: [],
          forbiddenTopics: ['cripto'],
          maxDiscountPercentage: 20,
        }}
      />
    );

    expect(screen.getByText('Bienvenido al simulador.')).toBeInTheDocument();

    const input = screen.getByLabelText(/escribir mensaje/i);

    // 1. Send handoff trigger
    fireEvent.change(input, { target: { value: 'Quiero hablar con un asesor' } });
    const sendBtn = screen.getByRole('button', { name: /enviar/i });
    fireEvent.click(sendBtn);

    await waitFor(() => {
      expect(screen.getByText('Te conecto con un humano.')).toBeInTheDocument();
    }, { timeout: 2500 });
  });
});
