import type { components } from '@salepilot/contract';
import { type AppError, notFound, validationFailed, versionConflict, type FieldError } from '../../../shared/errors.js';
import { newId } from '../../../shared/ids.js';
import { defaultBotConfig } from '../domain/defaults.js';
import { BOT_VERSIONS_LIMIT, SUGGESTION_PROMPT_MAX, normalizeConfig, parseIfMatch, rangeDays, sameConfig, validateComplete, validateShape } from '../domain/rules.js';
import { pickSuggestions } from '../domain/suggestions.js';
import { aiSuggestions } from './aiSuggestions.js';
import type { BotConfigBody, BotConfigRecord, BotConfigVersionRecord, BotConfigView, BotRunState, MetricsRange } from '../domain/types.js';
import type { LlmPort } from '../../../shared/llm/llmPort.js';
import type { AiMeter, BotActivitySource, BotConfigStore, BotConversations, BotEntitlements, BotResponder, BusinessDirectory, CatalogLookup, Clock, Outcome, PeopleDirectory, SimulationLimiter, TurnLimiter } from './ports.js';

type Schemas = components['schemas'];

export interface BotDeps {
  store: BotConfigStore;
  people: PeopleDirectory;
  activity: BotActivitySource;
  responder: BotResponder;
  gate: BotEntitlements;
  clock: Clock;
  /** Modelo de lenguaje (B16): responde a los clientes, simula y sugiere. */
  llm: LlmPort;
  catalog: CatalogLookup;
  meter: AiMeter;
  business: BusinessDirectory;
  conversations: BotConversations;
  simulationLimiter: SimulationLimiter;
  turnLimiter: TurnLimiter;
  /** Tope de la salida del modelo por llamada. */
  maxOutputTokens: number;
}

export interface Actor {
  tenantId: string;
  userId: string;
}

const DAY_MS = 86_400_000;

// ---- Vistas ----

const viewOf = (record: BotConfigRecord, body: BotConfigBody, version: number, updatedAt: Date): BotConfigView => ({
  id: `bot_cfg_${record.tenantId}`,
  version,
  etag: `v${version}`,
  ...body,
  updatedAt: updatedAt.toISOString(),
});

const draftViewOf = (record: BotConfigRecord): BotConfigView => viewOf(record, record.draft, record.revision, record.updatedAt);
const publishedViewOf = (record: BotConfigRecord): BotConfigView => viewOf(record, record.published, record.publishedRevision, record.publishedAt ?? record.createdAt);

const stateOf = (record: BotConfigRecord): Schemas['BotConfigDraftState'] => ({
  version: record.revision,
  draft: draftViewOf(record),
  published: publishedViewOf(record),
  hasUnpublished: !sameConfig(record.draft, record.published),
});

/** La fila del negocio; el primer acceso la crea con la configuración inicial y el bot en pausa (nada atiende hasta que se active). */
const ensureRecord = async (deps: BotDeps, tenantId: string): Promise<BotConfigRecord> => {
  const now = deps.clock.now();
  const initial = defaultBotConfig();
  return deps.store.ensure({
    tenantId,
    revision: 1,
    publishedRevision: 1,
    draft: initial,
    published: initial,
    publishedVersionId: null,
    publishedAt: null,
    status: 'paused',
    statusUpdatedAt: now,
    createdAt: now,
    updatedAt: now,
  });
};

const settled = (result: Outcome): BotConfigRecord => {
  if (result === 'conflict') throw versionConflict();
  if (result === 'missing') throw notFound();
  return result;
};

/** 422 con todas las rutas que fallan (`details.fields`), igual que la apariencia de la tienda. */
const invalid = (problems: readonly FieldError[]): AppError => validationFailed(problems);

const templatesOf = (record: BotConfigRecord) => [...record.published.whatsappTemplates, ...record.draft.whatsappTemplates];

/** Normaliza lo que llega del panel y exige que sea válido: un borrador puede estar a medias, pero nunca inválido. */
const checked = (record: BotConfigRecord, config: BotConfigBody, options: { complete: boolean }): BotConfigBody => {
  const body = normalizeConfig(config, templatesOf(record));
  const problems = [...validateShape(body), ...(options.complete ? validateComplete(body) : [])];
  if (problems.length > 0) throw invalid(problems);
  return body;
};

/** Quita lo que identifica al borrador (id, versión, etag, fecha): lo que se guarda es solo lo editable. */
export const bodyOf = (config: BotConfigView): BotConfigBody => ({
  botName: config.botName,
  tone: config.tone,
  language: config.language,
  welcomeMessage: config.welcomeMessage,
  defaultFallbackMessage: config.defaultFallbackMessage,
  autoHandoffEnabled: config.autoHandoffEnabled,
  maxUnansweredMessages: config.maxUnansweredMessages,
  businessHours: config.businessHours,
  promptInstructions: config.promptInstructions,
  shippingPolicy: config.shippingPolicy,
  returnPolicy: config.returnPolicy,
  outsideHoursMessage: config.outsideHoursMessage,
  handoffTriggers: config.handoffTriggers,
  handoffMessage: config.handoffMessage,
  handoffHours: config.handoffHours,
  outsideHandoffMessage: config.outsideHandoffMessage,
  callbackEnabled: config.callbackEnabled,
  quickReplies: config.quickReplies,
  whatsappTemplates: config.whatsappTemplates,
  forbiddenTopics: config.forbiddenTopics,
  maxDiscountPercentage: config.maxDiscountPercentage,
});

// ---- Configuración publicada, borrador y versiones ----

/** Lo único que lee el bot en vivo. */
export const getBotConfig = async (deps: BotDeps, tenantId: string): Promise<BotConfigView> => publishedViewOf(await ensureRecord(deps, tenantId));

export const getBotConfigDraft = async (deps: BotDeps, tenantId: string): Promise<Schemas['BotConfigDraftState']> => stateOf(await ensureRecord(deps, tenantId));

export const saveBotConfigDraft = async (
  deps: BotDeps,
  actor: Actor,
  input: { version: number; config: BotConfigView },
): Promise<Schemas['BotConfigDraftState']> => {
  await deps.gate.requireWritable(actor.tenantId);
  const record = await ensureRecord(deps, actor.tenantId);
  const body = checked(record, bodyOf(input.config), { complete: false });
  return stateOf(settled(await deps.store.saveDraft(actor.tenantId, body, input.version, deps.clock.now())));
};

const versionOf = async (deps: BotDeps, actor: Actor, config: BotConfigBody, now: Date): Promise<BotConfigVersionRecord> => ({
  id: newId('bcv'),
  tenantId: actor.tenantId,
  config,
  publishedAt: now,
  publishedById: actor.userId,
  publishedByName: (await deps.people.nameOf(actor.userId)) ?? '',
});

/** Promueve el borrador guardado y crea una versión inmutable. El servidor vuelve a validar: no confía en lo guardado. */
export const publishBotConfig = async (deps: BotDeps, actor: Actor): Promise<Schemas['BotConfigDraftState']> => {
  await deps.gate.requireWritable(actor.tenantId);
  const record = await ensureRecord(deps, actor.tenantId);
  // Lo guardado ya se normalizó, pero se vuelve a normalizar y validar completo: publicar exige más que guardar.
  const body = checked(record, record.draft, { complete: true });
  const now = deps.clock.now();
  return stateOf(settled(await deps.store.publish(actor.tenantId, record.revision, await versionOf(deps, actor, body, now), BOT_VERSIONS_LIMIT, now)));
};

/**
 * `PUT /bot-config`: guardar y publicar de una vez, con el control de versión de lo publicado (`If-Match`). Sin cabecera se aplica
 * sin control optimista (así lo declara el contrato).
 */
export const replaceBotConfig = async (
  deps: BotDeps,
  actor: Actor,
  input: { config: BotConfigView; ifMatch: string | undefined },
): Promise<BotConfigView> => {
  await deps.gate.requireWritable(actor.tenantId);
  const expected = parseIfMatch(input.ifMatch);
  if (Number.isNaN(expected)) throw validationFailed([{ field: 'If-Match', error: 'Envía la versión que viste, por ejemplo v3.' }]);
  const record = await ensureRecord(deps, actor.tenantId);
  const body = checked(record, bodyOf(input.config), { complete: true });
  const now = deps.clock.now();
  return publishedViewOf(settled(await deps.store.replaceAndPublish(actor.tenantId, body, expected, await versionOf(deps, actor, body, now), BOT_VERSIONS_LIMIT, now)));
};

export const listBotConfigVersions = async (deps: BotDeps, tenantId: string): Promise<Schemas['BotConfigVersionList']> => {
  const record = await ensureRecord(deps, tenantId);
  const versions = await deps.store.listVersions(tenantId);
  return {
    items: versions.map((version) => ({
      id: version.id,
      publishedAt: version.publishedAt.toISOString(),
      publishedByName: version.publishedByName,
      isCurrent: version.id === record.publishedVersionId,
    })),
  };
};

/** Reemplaza el borrador por una versión publicada. No publica: el bot en vivo no cambia hasta publicar de nuevo. */
export const restoreBotConfigVersion = async (
  deps: BotDeps,
  actor: Actor,
  versionId: string,
  input: { version: number },
): Promise<Schemas['BotConfigDraftState']> => {
  await deps.gate.requireWritable(actor.tenantId);
  const record = await ensureRecord(deps, actor.tenantId);
  const found = await deps.store.findVersion(actor.tenantId, versionId);
  if (!found) throw notFound();
  // Una versión antigua pasa por las mismas reglas actuales antes de volver a ser borrador.
  const body = normalizeConfig(found.config, templatesOf(record));
  return stateOf(settled(await deps.store.restoreDraft(actor.tenantId, body, input.version, deps.clock.now())));
};

// ---- Recorrido de ayuda (por persona) ----

export const getBotConfigGuidance = async (deps: BotDeps, actor: Actor): Promise<Schemas['StoreAppearanceGuidance']> => ({
  tourCompleted: await deps.store.getTourCompleted(actor.tenantId, actor.userId),
});

export const setBotConfigGuidance = async (deps: BotDeps, actor: Actor, input: Schemas['StoreAppearanceGuidance']): Promise<Schemas['StoreAppearanceGuidance']> => {
  await deps.store.setTourCompleted(actor.tenantId, actor.userId, input.tourCompleted, deps.clock.now());
  return { tourCompleted: input.tourCompleted };
};

// ---- Sugerencias de tono y mensajes ----

/**
 * No guarda nada: la persona revisa la diferencia y la aplica al borrador. Exige la función del plan (402 `feature_not_in_plan`) y, con la IA
 * configurada, usa el modelo y cobra `ai_tokens` (402 `plan_limit_reached` si el cupo se agotó). Si la IA no está o falla, responde con las
 * propuestas curadas de B15: sugerir nunca queda sin respuesta. Solo tono y mensajes, en ambos casos.
 */
export const suggestBotConfig = async (deps: BotDeps, actor: Actor, input: Schemas['BotSuggestionRequest']): Promise<Schemas['BotSuggestionList']> => {
  await deps.gate.requireFeature(actor.tenantId, 'bot.simulator.ai');
  const prompt = input.prompt.trim();
  if (prompt === '' || prompt.length > SUGGESTION_PROMPT_MAX) {
    throw validationFailed([{ field: 'prompt', error: `Describe cómo debe sonar el bot en máximo ${SUGGESTION_PROMPT_MAX} caracteres.` }]);
  }
  const fromAi = await aiSuggestions(deps, actor.tenantId, prompt);
  return { items: fromAi ?? pickSuggestions(prompt) };
};

// ---- Estado y métricas ----

const statusOf = (record: BotConfigRecord): Schemas['BotStatus'] => ({ status: record.status, updatedAt: record.statusUpdatedAt.toISOString() });

export const getBotStatus = async (deps: BotDeps, tenantId: string): Promise<Schemas['BotStatus']> => statusOf(await ensureRecord(deps, tenantId));

export const setBotStatus = async (deps: BotDeps, actor: Actor, status: BotRunState): Promise<Schemas['BotStatus']> => {
  await deps.gate.requireWritable(actor.tenantId);
  const record = await ensureRecord(deps, actor.tenantId);
  // Repetir el mismo estado no mueve la fecha del último cambio.
  if (record.status === status) return statusOf(record);
  const updated = await deps.store.setStatus(actor.tenantId, status, deps.clock.now());
  if (updated === 'missing') throw notFound();
  return statusOf(updated);
};

/**
 * Cómo está el bot del negocio: `active` (el negocio lo tiene activo y hay modelo de lenguaje), `paused` (el negocio lo pausó o aún no lo
 * activó) o `unavailable` (activo, pero sin modelo: sin credencial, no hay quien responda). Con algo distinto de `active`, toda conversación
 * pasa a una persona y ningún mensaje queda sin atender. Lo consulta el módulo de conversaciones al recibir un mensaje.
 */
export type BotMode = 'active' | 'paused' | 'unavailable';

export const botMode = async (deps: BotDeps, tenantId: string): Promise<BotMode> => {
  if ((await deps.store.find(tenantId))?.status !== 'active') return 'paused';
  return deps.responder.available() ? 'active' : 'unavailable';
};

export const isBotActive = async (deps: BotDeps, tenantId: string): Promise<boolean> => (await botMode(deps, tenantId)) === 'active';

/**
 * PROPUESTA (ajustable): métricas del periodo móvil (7, 30 o 90 días hasta ahora). «Atendida» = el bot respondió; «traspasada» = además
 * quedó registrado un traspaso a una persona (motivo y fecha en la conversación, B16; un traspaso diferido no cuenta porque la conversación
 * sigue con el bot); «resuelta» = atendida sin traspaso. El tiempo de respuesta es el de la primera respuesta del bot a cada conversación.
 */
export const getBotMetrics = async (deps: BotDeps, tenantId: string, range: MetricsRange): Promise<Schemas['BotMetrics']> => {
  const to = deps.clock.now();
  const activity = await deps.activity.between(tenantId, new Date(to.getTime() - rangeDays(range) * DAY_MS), to);
  return {
    range,
    conversationsHandled: activity.handled,
    handoffs: activity.handedOff,
    resolutionRate: activity.handled === 0 ? 0 : Math.round(((activity.handled - activity.handedOff) / activity.handled) * 100) / 100,
    avgResponseSeconds: activity.responses === 0 ? 0 : Math.round(activity.responseSecondsTotal / activity.responses),
  };
};
