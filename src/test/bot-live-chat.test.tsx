// @vitest-environment jsdom

import React, { useState } from 'react';
import { describe, it, expect } from 'vitest';
import * as matchers from '@testing-library/jest-dom/matchers';
expect.extend(matchers);

import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BotConfigForm } from '@/features/bot/components/BotConfigForm';
import { toFormValues } from '@/features/bot/model/formValues';
import { decideIntent, resolveReply } from '@/features/bot/model/simulatorEngine';
import type { BotConfigViewModel } from '@/features/bot/api/mappers';
import type { BotConfigFormValues } from '@/features/bot/model/validation';
import { ApiError } from '@/shared/api';
import type { AiReplyPort } from '@/features/bot/model/simulationRequest';
import { SimulatorHarness } from './botSimulatorHarness';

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
  businessHours: { enabled: true, timezone: 'America/Bogota', schedule: [] },
  autoHandoffEnabled: true,
  maxUnansweredMessages: 3,
  handoffTriggers: ['asesor'],
  handoffMessage: '',
  quickReplies: [],
  whatsappTemplates: [],
  forbiddenTopics: [],
  maxDiscountPercentage: 0,
  updatedAt: new Date(),
};

const Workspace: React.FC = () => {
  const [draft, setDraft] = useState<BotConfigFormValues>(toFormValues(config));
  return (
    <QueryClientProvider client={new QueryClient()}>
      <BotConfigForm initialConfig={config} userRole="owner" onDraftChange={setDraft} />
      <SimulatorHarness config={draft} />
    </QueryClientProvider>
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

  it('updates answers already shown when the configuration changes', async () => {
    render(<Workspace />);
    fireEvent.click(screen.getByRole('button', { name: /^envíos$/i }));
    expect(await screen.findByText(/aún no configuraste la política de envíos/i, {}, { timeout: 2500 })).toBeInTheDocument();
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
});

describe('Motor del bot', () => {
  const values = toFormValues(config);

  it('uses the outside hours reply for any message when it is simulated', () => {
    expect(decideIntent('¿Tienen descuento?', values, { outsideHours: true, previousFallbacks: 0 })).toEqual({ kind: 'outsideHours' });
  });

  it('matches words without caring about accents', () => {
    expect(decideIntent('cuanto cuesta el envio', values, { outsideHours: false, previousFallbacks: 0 })).toEqual({ kind: 'shipping' });
  });

  it('hands off after too many misunderstood messages', () => {
    expect(decideIntent('blablabla', values, { outsideHours: false, previousFallbacks: 2 })).toEqual({ kind: 'retriesExceeded' });
  });

  it('never invents a policy that was not written', () => {
    const reply = resolveReply({ kind: 'returns' }, values, (key) => key, 'cercano');
    expect(reply.tone).toBe('unconfigured');
  });
});
