import { http, HttpResponse } from 'msw';
import { z } from 'zod';
import { db } from './db';
import type { components } from '@/shared/api';

type SimulationRequest = components['schemas']['BotSimulationRequest'];
type SimulationReply = components['schemas']['BotSimulationReply'];

const AI_FEATURE = 'bot.simulator.ai';
const MAX_MESSAGES = 30;
const MAX_TEXT = 4096;

const requestSchema = z.object({
  draft: z.object({
    botName: z.string(),
    tone: z.enum(['formal', 'cercano', 'neutro']),
    language: z.string(),
    welcomeMessage: z.string(),
    shippingPolicy: z.string(),
    returnPolicy: z.string(),
    outsideHoursMessage: z.string(),
    businessHoursEnabled: z.boolean(),
    autoHandoffEnabled: z.boolean(),
    maxUnansweredMessages: z.number(),
    handoffTriggers: z.array(z.string()),
    handoffMessage: z.string(),
    handoffHoursEnabled: z.boolean(),
    outsideHandoffMessage: z.string(),
    forbiddenTopics: z.array(z.string()),
    maxDiscountPercentage: z.number(),
  }),
  messages: z.array(z.object({ author: z.enum(['customer', 'bot']), text: z.string().max(MAX_TEXT) })).min(1).max(MAX_MESSAGES),
  outsideHours: z.boolean(),
  outsideHandoffHours: z.boolean(),
});

const TONE_INTRO: Record<SimulationRequest['draft']['tone'], string> = {
  formal: 'Con gusto le colaboro.',
  cercano: '¡Claro que sí! Te cuento.',
  neutro: 'Esto es lo que encontré.',
};

/** Respuesta estándar mientras no exista el motor de IA real: sigue el tono del borrador y cita un producto del catálogo. */
const buildStandardReply = (request: SimulationRequest): SimulationReply => {
  const { draft, messages, outsideHours, outsideHandoffHours } = request;
  if (outsideHours && draft.businessHoursEnabled) {
    return {
      text: draft.outsideHoursMessage || 'El negocio está fuera de horario.',
      handoff: false,
      deferredHandoff: false,
      sources: [],
      requestId: 'req_sim_outside',
    };
  }

  const last = messages[messages.length - 1]?.text.toLowerCase() ?? '';
  if (draft.handoffTriggers.some((trigger) => trigger.trim() && last.includes(trigger.trim().toLowerCase()))) {
    // Fuera del horario del equipo el bot no transfiere: sigue vendiendo y avisa cuándo vuelve.
    if (outsideHandoffHours && draft.handoffHoursEnabled) {
      return {
        text: draft.outsideHandoffMessage || 'Nuestro equipo no está disponible en este momento. Puedo ayudarte con tu compra.',
        handoff: false,
        deferredHandoff: true,
        sources: [],
        requestId: 'req_sim_handoff_outside',
      };
    }
    return {
      text: draft.handoffMessage || 'Te paso con una persona del equipo.',
      handoff: true,
      deferredHandoff: false,
      sources: [],
      requestId: 'req_sim_handoff',
    };
  }
  if (draft.forbiddenTopics.some((topic) => topic.trim() && last.includes(topic.trim().toLowerCase()))) {
    return {
      text: 'Lo siento, no puedo hablar de ese tema.',
      handoff: false,
      deferredHandoff: false,
      sources: [],
      requestId: 'req_sim_forbidden',
    };
  }

  const product = db.products[0];
  if (!product) {
    return {
      text: `${TONE_INTRO[draft.tone]} Aún no hay productos en el catálogo.`,
      handoff: false,
      deferredHandoff: false,
      sources: [],
      requestId: 'req_sim_empty',
    };
  }
  const variant = product.variants[0];
  const price = variant ? ` desde ${new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(variant.priceCop)}` : '';
  return {
    text: `${TONE_INTRO[draft.tone]} Tenemos ${product.name}${price}. (Respuesta de IA simulada)`,
    handoff: false,
    deferredHandoff: false,
    sources: [{ type: 'product', id: product.id, label: product.name }],
    requestId: 'req_sim_ai',
  };
};

export const botSimulatorHandlers = [
  // POST /bot-config/simulate (propuesta 0.2.0): el servidor valida el plan, no el front
  http.post('/api/v1/bot-config/simulate', async ({ request }) => {
    if (!db.billingEntitlements.features[AI_FEATURE]) {
      return HttpResponse.json(
        { code: 'feature_not_in_plan', message: 'Tu plan no incluye el simulador con IA', requestId: 'req_sim_402' },
        { status: 402 },
      );
    }
    const parsed = requestSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return HttpResponse.json({ code: 'validation_error', message: 'Conversación de prueba inválida', requestId: 'req_sim_422' }, { status: 422 });
    }
    return HttpResponse.json(buildStandardReply(parsed.data));
  }),
];
