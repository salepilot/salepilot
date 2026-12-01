import { formatCop } from '../../../shared/money.js';
import { LlmError, type LlmPort } from '../../../shared/llm/llmPort.js';
import { BOT_REPLY_MAX, parseBotOutput, type BotOutput } from '../domain/botOutput.js';
import { claimsOrderOrPayment, cleanText, containsLink, exceedsDiscountCap, findForeignAmount, mentionsAny, pesosIn, searchTerms } from '../domain/guard.js';
import { buildMessages, buildSystemPrompt } from '../domain/prompt.js';
import type { BotConfigBody, BotHistoryItem, BotSource, CatalogCandidate, HandoffReason } from '../domain/types.js';
import type { AiMeter, CatalogLookup } from './ports.js';

/** Respuesta fija cuando el cliente toca un tema prohibido por el negocio: no pasa por el modelo. */
export const FORBIDDEN_TOPIC_REPLY = 'Sobre ese tema no puedo ayudarte por aquí. ¿Te ayudo con algo de nuestros productos?';

/** PROPUESTA (ajustable): el modelo responde con poca creatividad; el bot informa, no improvisa. */
const TEMPERATURE = 0.3;
/** Un segundo intento solo si la salida no cumple el esquema; cada intento se mide y se cobra. */
const MAX_ATTEMPTS = 2;
/** Mensajes del cliente recientes que se usan para buscar productos. */
const SEARCH_CUSTOMER_MESSAGES = 2;
const SEARCH_TERMS_MAX = 4;
const TEXT_MAX = 3500;

const GREETINGS: readonly string[] = ['hola', 'holi', 'ola', 'hey', 'buenas', 'buenos dias', 'buen dia', 'buenas tardes', 'buenas noches', 'saludos', 'hi'];

export interface EngineDeps {
  llm: LlmPort;
  catalog: CatalogLookup;
  meter: AiMeter;
  maxOutputTokens: number;
}

export interface EngineInput {
  tenantId: string;
  config: BotConfigBody;
  businessName: string;
  /** Canal de la conversación (decide el horario del equipo); ya resuelto en `botOpen` y `teamOpen`. */
  botOpen: boolean;
  teamOpen: boolean;
  /** Conversación en orden cronológico; el último mensaje es del cliente. */
  history: readonly BotHistoryItem[];
  /** Mensajes seguidos del cliente que el bot no pudo responder (`unsure`). */
  unansweredBefore: number;
}

/** Lo que el bot decidió. Quien llama aplica los efectos (enviar, traspasar); esta función no escribe nada. */
export type BotDecision =
  | { kind: 'reply'; text: string; sources: BotSource[]; confidence: number | null }
  | { kind: 'fallback'; text: string; unanswered: number }
  | { kind: 'handoff'; reason: HandoffReason; deferred: boolean; text: string; callbackOffered: boolean };

const handoffDecision = (config: BotConfigBody, reason: HandoffReason, teamOpen: boolean): BotDecision =>
  teamOpen
    ? { kind: 'handoff', reason, deferred: false, text: config.handoffMessage, callbackOffered: false }
    : { kind: 'handoff', reason, deferred: true, text: config.outsideHandoffMessage, callbackOffered: config.callbackEnabled };

const lastCustomerText = (history: readonly BotHistoryItem[]): string => [...history].reverse().find((item) => item.author === 'customer')?.text ?? '';

/** Productos reales para el prompt: se busca con lo último que dijo el cliente; si no hay coincidencias, los más populares. */
const candidatesFor = async (catalog: CatalogLookup, tenantId: string, history: readonly BotHistoryItem[]): Promise<CatalogCandidate[]> => {
  const recent = history.filter((item) => item.author === 'customer').slice(-SEARCH_CUSTOMER_MESSAGES).map((item) => item.text).join(' ');
  return catalog.candidates(tenantId, recent, searchTerms(recent, SEARCH_TERMS_MAX));
};

const callModel = async (deps: EngineDeps, tenantId: string, system: string, history: readonly BotHistoryItem[]): Promise<BotOutput> => {
  const messages = buildMessages(history);
  if (messages.length === 0) throw new LlmError('invalid_response');
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
    // El cupo se mira antes de cada llamada (402 si se agotó) y el consumo real se cobra al recibirla.
    await deps.meter.ensureBudget(tenantId);
    const response = await deps.llm.generate({ system, messages, maxOutputTokens: deps.maxOutputTokens, temperature: TEMPERATURE });
    await deps.meter.charge(tenantId, response.totalTokens);
    const output = parseBotOutput(response.text);
    if (output) return output;
  }
  throw new LlmError('invalid_response');
};

const priceLabel = (product: CatalogCandidate): string => {
  const prices = product.variants.map((variant) => variant.priceCop);
  if (prices.length === 0) return '';
  const lowest = Math.min(...prices);
  return `${prices.length > 1 && Math.max(...prices) !== lowest ? 'desde ' : ''}${formatCop(lowest)}${product.taxApplies ? ' (IVA incluido)' : ''}`;
};

/** Línea de datos reales de un producto: nombre, precio y disponibilidad salen del catálogo, nunca del modelo. */
const factLine = (product: CatalogCandidate): string => {
  const label = priceLabel(product);
  const availability = product.variants.some((variant) => variant.available) ? 'Disponible' : 'Agotado';
  return `• ${cleanText(product.title, 80)}${label === '' ? '' : ` — ${label}`} · ${availability}`;
};

/**
 * Revisa lo que dijo el modelo. Devuelve el texto final y las fuentes, o `null` si algo no se puede enviar: producto que no está en la lista,
 * cifras de dinero ajenas al catálogo y a las políticas, descuento sobre el tope, promesa de pedido o pago, enlaces o un tema prohibido.
 */
const review = (output: BotOutput, candidates: readonly CatalogCandidate[], config: BotConfigBody): { text: string; sources: BotSource[] } | null => {
  const reply = cleanText(output.reply, BOT_REPLY_MAX);
  if (reply === '') return null;
  const byId = new Map(candidates.map((candidate) => [candidate.id, candidate]));
  const used: CatalogCandidate[] = [];
  for (const id of new Set(output.productIds)) {
    const found = byId.get(id);
    if (!found) return null;
    used.push(found);
  }
  const allowed = new Set<number>([...candidates.flatMap((candidate) => candidate.variants.map((variant) => variant.priceCop)), ...pesosIn(config.shippingPolicy), ...pesosIn(config.returnPolicy)]);
  if (findForeignAmount(reply, allowed) !== null) return null;
  if (claimsOrderOrPayment(reply) || containsLink(reply) || exceedsDiscountCap(reply, config.maxDiscountPercentage)) return null;
  if (config.forbiddenTopics.length > 0 && mentionsAny(reply, config.forbiddenTopics)) return null;

  const sources: BotSource[] = used.map((product) => ({ type: 'product', id: product.id, label: cleanText(product.title, 80) }));
  if (output.policies.includes('shipping') && config.shippingPolicy.trim() !== '') sources.push({ type: 'policy', id: 'shipping_policy', label: 'Política de envío' });
  if (output.policies.includes('returns') && config.returnPolicy.trim() !== '') sources.push({ type: 'policy', id: 'return_policy', label: 'Política de devoluciones' });
  const facts = used.length === 0 ? '' : `\n\n${used.map(factLine).join('\n')}`;
  return { text: `${reply}${facts}`.slice(0, TEXT_MAX), sources };
};

const isGreetingOnly = (text: string): boolean => searchTerms(text, 1).length === 0 && mentionsAny(text, GREETINGS);

/**
 * Decide la respuesta del bot a lo último que escribió el cliente, solo con la configuración que recibe (en vivo, la PUBLICADA; en el
 * simulador, la que se está probando). Orden: fuera del horario del bot, tema prohibido, palabra de traspaso, saludo inicial y modelo.
 * Lanza `LlmError` o el 402 del cupo cuando el modelo no puede responder: quien llama decide qué hacer (traspasar o avisar).
 */
export const decideBotReply = async (deps: EngineDeps, input: EngineInput): Promise<BotDecision> => {
  const { config, history } = input;
  const text = lastCustomerText(history);
  const firstContact = !history.some((item) => item.author !== 'customer');

  if (!input.botOpen) return { kind: 'handoff', reason: 'outside_hours', deferred: false, text: config.outsideHoursMessage, callbackOffered: false };
  if (config.forbiddenTopics.length > 0 && mentionsAny(text, config.forbiddenTopics)) {
    return { kind: 'reply', text: FORBIDDEN_TOPIC_REPLY, sources: [], confidence: null };
  }
  if (config.autoHandoffEnabled && mentionsAny(text, config.handoffTriggers)) return handoffDecision(config, 'keyword', input.teamOpen);
  if (firstContact && isGreetingOnly(text) && config.welcomeMessage.trim() !== '') {
    return { kind: 'reply', text: config.welcomeMessage, sources: [], confidence: null };
  }

  const candidates = await candidatesFor(deps.catalog, input.tenantId, history);
  const system = buildSystemPrompt({ config, businessName: input.businessName, candidates });
  const output = await callModel(deps, input.tenantId, system, history);

  if (config.autoHandoffEnabled && output.action === 'handoff') return handoffDecision(config, 'customer_request', input.teamOpen);
  if (config.autoHandoffEnabled && output.action === 'complaint') return handoffDecision(config, 'complaint', input.teamOpen);

  const reviewed = output.action === 'unsure' ? null : review(output, candidates, config);
  if (reviewed === null) {
    const unanswered = input.unansweredBefore + 1;
    if (config.autoHandoffEnabled && unanswered >= config.maxUnansweredMessages) return handoffDecision(config, 'repeated_failure', input.teamOpen);
    return { kind: 'fallback', text: config.defaultFallbackMessage, unanswered };
  }
  const welcome = firstContact && config.welcomeMessage.trim() !== '' ? `${config.welcomeMessage}\n\n` : '';
  return { kind: 'reply', text: `${welcome}${reviewed.text}`.slice(0, TEXT_MAX), sources: reviewed.sources, confidence: output.confidence };
};
