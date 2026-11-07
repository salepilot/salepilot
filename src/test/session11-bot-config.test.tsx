// @vitest-environment jsdom

import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as matchers from '@testing-library/jest-dom/matchers';
expect.extend(matchers);

import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { db } from '@/mocks/db';
import { openBotTask, renderBotEditor, seedBotConfig, stubViewport } from './botEditorHarness';
import { SimulatorHarness } from './botSimulatorHarness';
import { CharCounter } from '@/features/bot/components/CharCounter';
import type { BotConfigViewModel } from '@/features/bot/api/mappers';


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
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    db.reset();
    seedBotConfig(mockInitialConfig);
    stubViewport(true);
  });

  it('Renders CharCounter correctly with aria-live attributes when near limit', () => {
    const { rerender } = render(<CharCounter current={50} max={100} />);
    expect(screen.getByText('50 / 100 caracteres')).toBeInTheDocument();
    expect(screen.getByText('50 / 100 caracteres')).toHaveAttribute('aria-live', 'off');

    rerender(<CharCounter current={85} max={100} />);
    expect(screen.getByText('85 / 100 caracteres')).toHaveAttribute('aria-live', 'polite');
  });

  it('muestra las cinco tareas y permite editar sus campos para el rol owner', async () => {
    await renderBotEditor({ entry: '/bots/config?task=identity' });

    // Tarea 1: identidad
    expect(screen.getByDisplayValue('Asistente Test')).toBeInTheDocument();

    await openBotTask(/reglas del negocio/i);
    expect(screen.getByDisplayValue('Envíos en 2-4 días hábiles.')).toBeInTheDocument();

    await openBotTask(/traspaso a una persona/i);
    expect(screen.getByText('asesor')).toBeInTheDocument();

    await openBotTask(/respuestas y plantillas/i);
    expect(screen.getByText('/envio')).toBeInTheDocument();

    await openBotTask(/límites/i);
    expect(screen.getByText('política')).toBeInTheDocument();
  });

  it('abre la tarea indicada en la dirección y marca la que tiene errores al guardar', async () => {
    await renderBotEditor({ entry: '/bots/config?task=handoff' });
    expect(screen.getByRole('region', { name: /traspaso a una persona/i })).toBeInTheDocument();

    await openBotTask(/identidad/i);
    fireEvent.change(screen.getByDisplayValue('Asistente Test'), { target: { value: 'A' } });
    fireEvent.click(screen.getByRole('button', { name: /guardar borrador/i }));

    expect(await screen.findByText(/el nombre debe tener al menos 2 caracteres/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^listo$/i }));
    await waitFor(() => expect(screen.getByText(/^revisar$/i)).toBeInTheDocument());
  });

  it('desactiva los campos y muestra el aviso de solo lectura para el rol viewer', async () => {
    await renderBotEditor({ entry: '/bots/config?task=identity', role: 'viewer' });

    expect(screen.getByText(/solo lectura/i)).toBeInTheDocument();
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
