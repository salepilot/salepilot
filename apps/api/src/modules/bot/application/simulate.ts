import type { components } from '@salepilot/contract';
import { llmProviderError, validationFailed, type FieldError } from '../../../shared/errors.js';
import { LlmError } from '../../../shared/llm/llmPort.js';
import { cleanText } from '../domain/guard.js';
import { normalizeConfig, validateShape } from '../domain/rules.js';
import type { BotConfigBody, BotHistoryItem } from '../domain/types.js';
import { decideBotReply } from './replyEngine.js';
import { bodyOf, getBotConfig, type Actor, type BotDeps } from './useCases.js';

type Schemas = components['schemas'];
type Draft = Schemas['BotSimulationRequest']['draft'];

/**
 * La configuración que se está probando: lo PUBLICADO como base (instrucciones y respuesta de respaldo no viajan en la prueba) y
 * encima el borrador recibido. Pasa por la misma limpieza y validación de forma que al guardar: una prueba nunca usa algo que el
 * panel no podría guardar. No se guarda nada.
 */
const configOf = (published: BotConfigBody, draft: Draft): { config: BotConfigBody; problems: FieldError[] } => {
  const merged: BotConfigBody = {
    ...published,
    botName: draft.botName,
    tone: draft.tone,
    language: draft.language,
    welcomeMessage: draft.welcomeMessage,
    shippingPolicy: draft.shippingPolicy,
    returnPolicy: draft.returnPolicy,
    outsideHoursMessage: draft.outsideHoursMessage,
    businessHours: { ...published.businessHours, enabled: draft.businessHoursEnabled },
    autoHandoffEnabled: draft.autoHandoffEnabled,
    maxUnansweredMessages: draft.maxUnansweredMessages,
    handoffTriggers: draft.handoffTriggers,
    handoffMessage: draft.handoffMessage,
    handoffHours: { ...published.handoffHours, enabled: draft.handoffHoursEnabled },
    outsideHandoffMessage: draft.outsideHandoffMessage,
    forbiddenTopics: draft.forbiddenTopics,
    maxDiscountPercentage: draft.maxDiscountPercentage,
  };
  const config = normalizeConfig(merged, published.whatsappTemplates);
  return { config, problems: validateShape(config).map((problem) => ({ field: `draft.${problem.field}`, error: problem.error })) };
};

/** Mensajes seguidos del cliente que el bot ya contestó con la respuesta de respaldo (para el traspaso por `maxUnansweredMessages`). */
const unansweredOf = (history: readonly BotHistoryItem[], fallback: string): number => {
  let count = 0;
  for (const item of [...history].reverse()) {
    if (item.author === 'customer') continue;
    if (item.author === 'bot' && item.text === fallback) count += 1;
    else break;
  }
  return count;
};

/**
 * `POST /bot-config/simulate`: probar una respuesta con la configuración SIN guardar y el catálogo real. No guarda nada, no escribe a clientes
 * ni a conversaciones y descuenta `ai_tokens`. Exige la función `bot.simulator.ai` (402), limita las pruebas seguidas (429) y responde 502
 * si la IA no está o no responde (sin descontar nada). Las banderas `outsideHours` y `outsideHandoffHours` solo cuentan si el horario
 * correspondiente está activado en la configuración que se prueba.
 */
export const simulateBotReply = async (deps: BotDeps, actor: Actor, input: Schemas['BotSimulationRequest']): Promise<Schemas['BotSimulationReply']> => {
  await deps.gate.requireFeature(actor.tenantId, 'bot.simulator.ai');
  await deps.simulationLimiter.hit(actor.tenantId, actor.userId);

  const history: BotHistoryItem[] = input.messages.map((message) => ({ author: message.author, text: cleanText(message.text, 4096) }));
  const last = history.at(-1);
  if (!last || last.author !== 'customer' || last.text === '') {
    throw validationFailed([{ field: 'messages', error: 'El último mensaje de la prueba debe ser del cliente y no estar vacío.' }]);
  }
  const { config, problems } = configOf(bodyOf(await getBotConfig(deps, actor.tenantId)), input.draft);
  if (problems.length > 0) throw validationFailed(problems);
  if (!deps.llm.available()) throw llmProviderError();

  try {
    const decision = await decideBotReply(
      { llm: deps.llm, catalog: deps.catalog, meter: deps.meter, maxOutputTokens: deps.maxOutputTokens },
      {
        tenantId: actor.tenantId,
        config,
        businessName: (await deps.business.nameOf(actor.tenantId)) ?? '',
        // Con el horario desactivado el bot (o el equipo) siempre está disponible: la bandera solo simula estar fuera de uno activado.
        botOpen: !(config.businessHours.enabled && input.outsideHours),
        teamOpen: !(config.handoffHours.enabled && input.outsideHandoffHours),
        history,
        unansweredBefore: unansweredOf(history, config.defaultFallbackMessage),
      },
    );
    if (decision.kind === 'handoff') {
      return { text: decision.text, handoff: !decision.deferred, deferredHandoff: decision.deferred, sources: [] };
    }
    return { text: decision.text, handoff: false, deferredHandoff: false, sources: decision.kind === 'reply' ? decision.sources : [] };
  } catch (error) {
    if (error instanceof LlmError) throw llmProviderError();
    throw error;
  }
};
