// @vitest-environment jsdom

import React, { useState } from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import * as matchers from '@testing-library/jest-dom/matchers';
expect.extend(matchers);

import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { TestDataRouter } from './TestDataRouter';
import { BotConfigForm } from '@/features/bot/components/BotConfigForm';
import { toFormValues } from '@/features/bot/model/formValues';
import { decideIntent, fieldForIntent, resolveReply } from '@/features/bot/model/simulatorEngine';
import { useSimulatorChat } from '@/features/bot/model/useSimulatorChat';
import { BotSimulator } from '@/features/bot/components/BotSimulator';
import type { BotFieldFocusRequest, BotFieldKey } from '@/features/bot/model/botFields.constants';
import type { BotConfigViewModel } from '@/features/bot/api/mappers';
import type { BotConfigFormValues } from '@/features/bot/model/validation';
import { ApiError } from '@/shared/api';
import type { AiReplyPort } from '@/features/bot/model/simulationRequest';
import { SimulatorHarness, chatSlots } from './botSimulatorHarness';

const config: BotConfigViewModel = {
  id: 'bot_cfg_01',
  version: 1,
  etag: 'v1',
  botName: 'Asistente Test',
  tone: 'cercano',
  language: 'es-CO',
  welcomeMessage: '¡Hola! Bienvenido a la tienda.',
  shippingPolicy: '',
  returnPolicy: '',
  outsideHoursMessage: '',
  businessHours: { enabled: true, timezone: 'America/Bogota', schedule: [], exceptions: [] },
  autoHandoffEnabled: true,
  maxUnansweredMessages: 3,
  handoffTriggers: ['asesor'],
  handoffMessage: '',
  handoffHours: { enabled: true, timezone: 'America/Bogota', schedule: [{ dayOfWeek: 1, startTime: '08:00', endTime: '18:00' }], exceptions: [], channels: [] },
  outsideHandoffMessage: 'Nuestro equipo vuelve mañana.',
  callbackEnabled: true,
  defaultFallbackMessage: '',
  quickReplies: [],
  whatsappTemplates: [],
  forbiddenTopics: [],
  maxDiscountPercentage: 0,
  updatedAt: new Date(),
};

const Workspace: React.FC = () => {
  const [draft, setDraft] = useState<BotConfigFormValues>(toFormValues(config));
  return (
    <TestDataRouter>
      <QueryClientProvider client={new QueryClient()}>
        <BotConfigForm initialConfig={config} userRole="owner" onDraftChange={setDraft} />
        <SimulatorHarness config={draft} />
      </QueryClientProvider>
    </TestDataRouter>
  );
};

describe('Chat de prueba en vivo del bot', () => {
  it('shows the welcome message in the chat as soon as it is edited', async () => {
    render(<Workspace />);
    expect(screen.getByText('¡Hola! Bienvenido a la tienda.')).toBeInTheDocument();

    fireEvent.change(screen.getByDisplayValue('¡Hola! Bienvenido a la tienda.'), { target: { value: 'Bienvenido a Luna Moda' } });
    await waitFor(() => expect(screen.getAllByText('Bienvenido a Luna Moda').length).toBeGreaterThan(0));
    expect(screen.queryByText('¡Hola! Bienvenido a la tienda.')).not.toBeInTheDocument();
  });

  it('answers out of hours with the configured message, or says it is not configured', async () => {
    render(<Workspace />);
    fireEvent.click(screen.getByRole('button', { name: /simular fuera de horario/i }));
    fireEvent.click(screen.getByRole('button', { name: /^descuento$/i }));
    expect(await screen.findByText(/sin configurar: aún no escribiste el mensaje fuera de horario/i, {}, { timeout: 2500 })).toBeInTheDocument();
  });

  it('sigue vendiendo fuera del horario del equipo y avisa cuándo vuelve', async () => {
    render(<SimulatorHarness config={toFormValues(config)} />);
    fireEvent.click(screen.getByRole('button', { name: /fuera de horario del equipo/i }));
    fireEvent.click(screen.getByRole('button', { name: /^pedir asesor$/i }));

    expect(await screen.findByText('Nuestro equipo vuelve mañana.', {}, { timeout: 2500 })).toBeInTheDocument();
  });

  it('updates answers already shown when the configuration changes', async () => {
    render(<Workspace />);
    fireEvent.click(screen.getByRole('button', { name: /^envíos$/i }));
    expect(await screen.findByText(/aún no configuraste la política de envíos/i, {}, { timeout: 2500 })).toBeInTheDocument();
  });

  it('hides the scenario row scrollbar while keeping mouse-wheel scrolling', () => {
    render(<Workspace />);
    const scenarios = screen.getByRole('group', { name: 'Probar un caso' });

    Object.defineProperties(scenarios, {
      scrollWidth: { configurable: true, value: 500 },
      clientWidth: { configurable: true, value: 200 },
      scrollLeft: { configurable: true, writable: true, value: 0 },
    });

    fireEvent.wheel(scenarios, { deltaY: 40 });

    expect(scenarios).toHaveClass('overflow-x-auto', 'scrollbar-hide');
    expect(scenarios.scrollLeft).toBe(40);
  });

  it('scrolls the scenario row when dragged with the mouse', () => {
    render(<Workspace />);
    const scenarios = screen.getByRole('group', { name: 'Probar un caso' });
    Object.defineProperties(scenarios, {
      scrollWidth: { configurable: true, value: 500 },
      clientWidth: { configurable: true, value: 200 },
      scrollLeft: { configurable: true, writable: true, value: 0 },
    });

    fireEvent.pointerDown(scenarios, { pointerId: 1, pointerType: 'mouse', button: 0, clientX: 120 });
    fireEvent.pointerMove(scenarios, { pointerId: 1, pointerType: 'mouse', buttons: 1, clientX: 60 });
    fireEvent.pointerUp(scenarios, { pointerId: 1, pointerType: 'mouse', button: 0, clientX: 60 });

    expect(scenarios.scrollLeft).toBe(60);
  });
});

const JumpWorkspace: React.FC = () => {
  const [draft, setDraft] = useState<BotConfigFormValues>(toFormValues(config));
  const [focusRequest, setFocusRequest] = useState<BotFieldFocusRequest | null>(null);
  const chat = useSimulatorChat(draft);
  return (
    <TestDataRouter>
      <QueryClientProvider client={new QueryClient()}>
        <BotConfigForm initialConfig={config} userRole="owner" onDraftChange={setDraft} focusRequest={focusRequest} />
        <BotSimulator
          config={draft}
          chat={chat}
          slots={chatSlots}
          onEditField={(field: BotFieldKey) => setFocusRequest((previous) => ({ field, nonce: (previous?.nonce ?? 0) + 1 }))}
        />
      </QueryClientProvider>
    </TestDataRouter>
  );
};

describe('Saltar del chat al campo de configuración', () => {
  beforeEach(() => {
    localStorage.clear();
    // jsdom no implementa scrollIntoView.
    Element.prototype.scrollIntoView = vi.fn();
  });

  it('switches to the right tab and focuses the field without reloading', async () => {
    render(<JumpWorkspace />);
    expect(screen.getByRole('tab', { name: /identidad/i })).toHaveAttribute('aria-selected', 'true');

    fireEvent.click(screen.getByRole('button', { name: /^envíos$/i }));
    fireEvent.click(await screen.findByRole('button', { name: /editar: política de envíos/i }, { timeout: 2500 }));

    await waitFor(() => expect(screen.getByRole('tab', { name: /reglas del negocio/i })).toHaveAttribute('aria-selected', 'true'));
    await waitFor(() => expect(document.activeElement?.closest('[data-bot-field]')?.getAttribute('data-bot-field')).toBe('shippingPolicy'));
  });

  it('jumps again to the same field after the person moved to another tab', async () => {
    render(<JumpWorkspace />);
    fireEvent.click(screen.getByRole('button', { name: /editar: mensaje de bienvenida/i }));
    await waitFor(() => expect(document.activeElement?.closest('[data-bot-field]')?.getAttribute('data-bot-field')).toBe('welcomeMessage'));

    fireEvent.click(screen.getByRole('tab', { name: /límites/i }));
    expect(screen.getByRole('tab', { name: /límites/i })).toHaveAttribute('aria-selected', 'true');
    fireEvent.click(screen.getByRole('button', { name: /editar: mensaje de bienvenida/i }));
    await waitFor(() => expect(screen.getByRole('tab', { name: /identidad/i })).toHaveAttribute('aria-selected', 'true'));
  });
});

describe('Campo que decide cada respuesta', () => {
  const values = toFormValues(config);

  it('points every bot answer to its setting', () => {
    expect(fieldForIntent({ kind: 'welcome' }, values)).toBe('welcomeMessage');
    expect(fieldForIntent({ kind: 'shipping' }, values)).toBe('shippingPolicy');
    expect(fieldForIntent({ kind: 'handoff' }, values)).toBe('handoffMessage');
    expect(fieldForIntent({ kind: 'retriesExceeded' }, values)).toBe('maxUnansweredMessages');
    expect(fieldForIntent({ kind: 'discount' }, values)).toBe('maxDiscountPercentage');
  });

  it('sends outside hours to the hours switch when the schedule is off', () => {
    expect(fieldForIntent({ kind: 'outsideHours' }, values)).toBe('outsideHoursMessage');
    expect(fieldForIntent({ kind: 'outsideHours' }, { ...values, businessHours: { ...values.businessHours, enabled: false } })).toBe('businessHours');
  });
});

describe('Chat de prueba con IA', () => {
  const values = toFormValues(config);

  it('locks the AI toggle when the plan does not include it', () => {
    render(<SimulatorHarness config={values} />);
    expect(screen.getByRole('button', { name: /no incluidas en tu plan/i })).toBeDisabled();
  });

  it('sends the unsaved draft to the AI and shows the reply with the store data it used', async () => {
    const received: Parameters<AiReplyPort['reply']>[0][] = [];
    const ai: AiReplyPort = {
      reply: async (request) => {
        received.push(request);
        return { text: 'Tenemos la chaqueta de cuero en talla M.', handoff: false, sources: [{ type: 'product', id: 'p1', label: 'Chaqueta de cuero' }] };
      },
    };
    render(<SimulatorHarness config={{ ...values, tone: 'formal' }} ai={ai} />);
    fireEvent.click(screen.getByRole('button', { name: /^respuestas con ia$/i }));
    fireEvent.change(screen.getByLabelText(/escribir mensaje/i), { target: { value: '¿Tienen chaquetas?' } });
    fireEvent.click(screen.getByRole('button', { name: /^enviar$/i }));

    expect(await screen.findByText('Tenemos la chaqueta de cuero en talla M.')).toBeInTheDocument();
    expect(screen.getByText(/datos usados: chaqueta de cuero/i)).toBeInTheDocument();
    expect(received[0]?.draft.tone).toBe('formal');
    expect(received[0]?.messages.at(-1)).toEqual({ author: 'customer', text: '¿Tienen chaquetas?' });
  });

  it('explains a plan error with the request id and keeps the chat usable', async () => {
    const ai: AiReplyPort = {
      reply: async () => {
        throw new ApiError(402, 'feature_not_in_plan', 'Tu plan no incluye el simulador con IA', 'req_402');
      },
    };
    render(<SimulatorHarness config={values} ai={ai} />);
    fireEvent.click(screen.getByRole('button', { name: /^respuestas con ia$/i }));
    fireEvent.change(screen.getByLabelText(/escribir mensaje/i), { target: { value: 'Hola' } });
    fireEvent.click(screen.getByRole('button', { name: /^enviar$/i }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/tu plan no incluye el simulador con ia/i);
    expect(alert).toHaveTextContent('req_402');
  });

  it('retries a failed AI reply without repeating the customer message', async () => {
    const received: Parameters<AiReplyPort['reply']>[0][] = [];
    let attempts = 0;
    const ai: AiReplyPort = {
      reply: async (request) => {
        received.push(request);
        attempts += 1;
        if (attempts === 1) throw new ApiError(500, 'internal', 'Fallo', 'req_500');
        return { text: 'Ahora sí respondo.', handoff: false, sources: [] };
      },
    };
    render(<SimulatorHarness config={values} ai={ai} />);
    fireEvent.click(screen.getByRole('button', { name: /^respuestas con ia$/i }));
    fireEvent.change(screen.getByLabelText(/escribir mensaje/i), { target: { value: 'Hola' } });
    fireEvent.click(screen.getByRole('button', { name: /^enviar$/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('req_500');
    fireEvent.click(screen.getByRole('button', { name: /^reintentar$/i }));

    expect(await screen.findByText('Ahora sí respondo.')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getAllByText('Hola')).toHaveLength(1);
    expect(received[1]?.messages.filter((message) => message.author === 'customer')).toHaveLength(1);
  });
});

describe('Motor del bot', () => {
  const values = toFormValues(config);

  it('uses the outside hours reply for any message when it is simulated', () => {
    expect(decideIntent('¿Tienen descuento?', values, { outsideHours: true, outsideHandoffHours: false, previousFallbacks: 0 })).toEqual({ kind: 'outsideHours' });
  });

  it('matches words without caring about accents', () => {
    expect(decideIntent('cuanto cuesta el envio', values, { outsideHours: false, outsideHandoffHours: false, previousFallbacks: 0 })).toEqual({ kind: 'shipping' });
  });

  it('hands off after too many misunderstood messages', () => {
    expect(decideIntent('blablabla', values, { outsideHours: false, outsideHandoffHours: false, previousFallbacks: 2 })).toEqual({ kind: 'retriesExceeded' });
  });

  it('defers the handoff outside the human schedule and keeps selling', () => {
    expect(decideIntent('quiero un asesor', values, { outsideHours: false, outsideHandoffHours: true, previousFallbacks: 0 })).toEqual({
      kind: 'deferredHandoff',
    });
    const reply = resolveReply({ kind: 'deferredHandoff' }, values, (key) => key, 'cercano');
    expect(reply).toEqual({ text: 'Nuestro equipo vuelve mañana.', tone: 'normal' });
    expect(fieldForIntent({ kind: 'deferredHandoff' }, values)).toBe('outsideHandoffMessage');
  });

  it('never invents a policy that was not written', () => {
    const reply = resolveReply({ kind: 'returns' }, values, (key) => key, 'cercano');
    expect(reply.tone).toBe('unconfigured');
  });
});
