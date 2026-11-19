import type { components } from '@salepilot/contract';
import { LlmError } from '../../../shared/llm/llmPort.js';
import { parseSuggestionOutput } from '../domain/botOutput.js';
import { cleanText, containsLink, mentionsAny, pesosIn } from '../domain/guard.js';
import { buildSuggestionPrompt } from '../domain/prompt.js';
import type { BotDeps } from './useCases.js';

type Suggestion = components['schemas']['BotSuggestion'];
type SuggestionValues = components['schemas']['BotSuggestionValues'];

const MESSAGE_MAX = 300;
const TEMPERATURE = 0.7;
const MESSAGE_FIELDS = ['welcomeMessage', 'handoffMessage', 'outsideHoursMessage', 'outsideHandoffMessage'] as const;
/** Las sugerencias son solo de tono y mensajes: lo que toque políticas, descuentos, plazos o dinero lo decide la gente y se descarta. */
const OFF_LIMITS_TOPICS: readonly string[] = ['descuento', 'descuentos', 'rebaja', 'promocion', 'oferta', 'gratis', 'garantia', 'reembolso', 'devolucion', 'devoluciones', 'envio', 'envios', 'plazo', 'precio', 'precios'];

/** Un mensaje propuesto solo se acepta si no trae enlaces, cifras de dinero, porcentajes ni temas que decide la gente. */
const acceptable = (text: string): boolean =>
  text !== '' && !containsLink(text) && pesosIn(text).length === 0 && !/\d\s?%/.test(text) && !mentionsAny(text, OFF_LIMITS_TOPICS);

const cleanValues = (values: SuggestionValues): SuggestionValues => {
  const result: SuggestionValues = {};
  if (values.tone !== undefined) result.tone = values.tone;
  for (const field of MESSAGE_FIELDS) {
    const raw = values[field];
    if (raw === undefined) continue;
    const text = cleanText(raw, MESSAGE_MAX);
    if (acceptable(text)) result[field] = text;
  }
  return result;
};

/**
 * Propuestas de tono y mensajes con la IA. `null` si la IA no está configurada, falla, devuelve algo que no cumple el esquema o nada
 * aprovechable: quien llama cae a las propuestas curadas. El 402 del cupo `ai_tokens` NO se silencia: se respeta y sube. Cobra lo que
 * informa el proveedor.
 */
export const aiSuggestions = async (deps: BotDeps, tenantId: string, prompt: string): Promise<Suggestion[] | null> => {
  if (!deps.llm.available()) return null;
  await deps.meter.ensureBudget(tenantId);
  let output;
  try {
    const response = await deps.llm.generate({ system: buildSuggestionPrompt(), messages: [{ role: 'user', text: prompt }], maxOutputTokens: deps.maxOutputTokens, temperature: TEMPERATURE });
    await deps.meter.charge(tenantId, response.totalTokens);
    output = parseSuggestionOutput(response.text);
  } catch (error) {
    if (error instanceof LlmError) return null;
    throw error;
  }
  if (!output) return null;
  const items: Suggestion[] = [];
  output.items.forEach((item, index) => {
    const values = cleanValues(item.values);
    if (Object.keys(values).length === 0) return;
    items.push({ id: `sug_ai_${index + 1}`, title: cleanText(item.title, 60), description: cleanText(item.description, 200), values });
  });
  return items.length > 0 ? items : null;
};
