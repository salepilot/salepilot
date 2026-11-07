import { http, HttpResponse } from 'msw';
import type { components } from '@/shared/api';
import { db } from './db';
import { getMockAuthUser } from './authHandlers';

type BotConfig = components['schemas']['BotConfig'];

const EDIT_ROLES = ['owner', 'admin'];
/** Versiones publicadas que conserva el servidor (PROPUESTA ajustable, docs/decisiones.md). */
const BOT_VERSIONS_LIMIT = 10;
const MOCK_PUBLISHER_NAME = 'Marvin';
const MAX_DISCOUNT = 100;
let versionCounter = 0;

const error = (status: number, code: string, message: string, requestId: string, details?: object) =>
  HttpResponse.json({ code, message, requestId, ...(details ? { details } : {}) }, { status });

const forbidden = () =>
  error(403, 'forbidden', 'No tienes permisos suficientes para realizar esta acción.', 'req_bot_draft_403');

const canEdit = (): boolean => {
  const role = getMockAuthUser()?.role;
  return !role || EDIT_ROLES.includes(role);
};

/** Campos del borrador que el servidor rechaza al guardar o publicar. */
const validateDraft = (config: BotConfig): string[] => {
  const fields: string[] = [];
  if (config.botName.trim() === '') fields.push('botName');
  if (config.maxDiscountPercentage < 0 || config.maxDiscountPercentage > MAX_DISCOUNT) fields.push('maxDiscountPercentage');
  return fields;
};

const validationError = (fields: string[]) =>
  error(422, 'validation_error', 'Revisa los campos del formulario', 'req_bot_draft_422', { fields });

const conflict = () =>
  error(409, 'version_conflict', 'Otra persona modificó el bot. Recarga para ver los cambios.', 'req_bot_draft_409', {
    currentVersion: db.botDraftVersion,
  });

/** Compara el contenido ignorando los campos que cambian en cada guardado. */
const isSameConfig = (a: BotConfig, b: BotConfig): boolean => {
  const neutral = (config: BotConfig): BotConfig => ({ ...config, version: 0, etag: '', updatedAt: '' });
  return JSON.stringify(neutral(a)) === JSON.stringify(neutral(b));
};

const toState = (): components['schemas']['BotConfigDraftState'] => {
  const draft = db.botDraft ?? db.botConfig;
  return {
    version: db.botDraftVersion,
    draft,
    published: db.botConfig,
    hasUnpublished: !isSameConfig(draft, db.botConfig),
  };
};

type BotSuggestion = components['schemas']['BotSuggestion'];

const SUGGESTION_PROMPT_MAX = 300;

/** Propuestas de ejemplo: solo tono y mensajes. Palabras clave simples en lugar de una IA real. */
const SUGGESTION_PRESETS: readonly (BotSuggestion & { keywords: string[] })[] = [
  {
    id: 'sug_close',
    keywords: ['cercano', 'amable', 'calido', 'cálido', 'ropa'],
    title: 'Cercano y amable',
    description: 'Saluda con calidez y pasa a una persona sin sonar frío.',
    values: {
      tone: 'cercano',
      welcomeMessage: '¡Hola! Qué gusto saludarte. Cuéntame qué buscas y te ayudo.',
      handoffMessage: 'Te paso con alguien de nuestro equipo para ayudarte mejor.',
    },
  },
  {
    id: 'sug_formal',
    keywords: ['formal', 'serio', 'profesional', 'empresa'],
    title: 'Formal y profesional',
    description: 'Trato de usted, mensajes breves y precisos.',
    values: {
      tone: 'formal',
      welcomeMessage: 'Buen día. Será un gusto atenderle. ¿En qué podemos ayudarle?',
      handoffMessage: 'Con gusto lo comunicamos con un asesor de nuestro equipo.',
      outsideHoursMessage: 'En este momento estamos fuera de horario. Le responderemos en cuanto abramos.',
    },
  },
  {
    id: 'sug_neutral',
    keywords: ['neutro', 'simple', 'directo', 'breve'],
    title: 'Directo y breve',
    description: 'Respuestas cortas, sin adornos.',
    values: {
      tone: 'neutro',
      welcomeMessage: 'Hola. ¿En qué te puedo ayudar?',
      outsideHoursMessage: 'Estamos fuera de horario. Te respondemos al abrir.',
    },
  },
];
const FALLBACK_PRESET_IDS = ['sug_close', 'sug_neutral'];

/** Borrador, publicación e historial del bot (propuesta 0.3.2, patrón P11). `/bot-config` sigue siendo lo publicado. */
export const botDraftHandlers = [
  http.get('/api/v1/bot-config/guidance', () => HttpResponse.json({ tourCompleted: db.botTourCompleted })),

  http.put('/api/v1/bot-config/guidance', async ({ request }) => {
    if (!canEdit()) return forbidden();
    const body = (await request.json().catch(() => null)) as { tourCompleted?: unknown } | null;
    if (typeof body?.tourCompleted !== 'boolean') return validationError(['tourCompleted']);
    db.botTourCompleted = body.tourCompleted;
    return HttpResponse.json({ tourCompleted: db.botTourCompleted });
  }),

  // Sugerencias: solo proponen tono y mensajes; no guardan nada.
  http.post('/api/v1/bot-config/suggestions', async ({ request }) => {
    if (!canEdit()) return forbidden();
    const body = (await request.json().catch(() => null)) as { prompt?: unknown } | null;
    const prompt = typeof body?.prompt === 'string' ? body.prompt.trim() : '';
    if (prompt === '' || prompt.length > SUGGESTION_PROMPT_MAX) return validationError(['prompt']);
    const lower = prompt.toLowerCase();
    const matches = SUGGESTION_PRESETS.filter((preset) => preset.keywords.some((word) => lower.includes(word)));
    const chosen = matches.length > 0 ? matches : SUGGESTION_PRESETS.filter((preset) => FALLBACK_PRESET_IDS.includes(preset.id));
    return HttpResponse.json({ items: chosen.slice(0, 3).map(({ id, title, description, values }) => ({ id, title, description, values })) });
  }),

  http.get('/api/v1/bot-config/draft', () => HttpResponse.json(toState())),

  http.patch('/api/v1/bot-config/draft', async ({ request }) => {
    if (!canEdit()) return forbidden();
    const body = (await request.json().catch(() => null)) as { version?: number; config?: BotConfig } | null;
    if (!body?.config) return validationError(['body']);
    if (body.version !== db.botDraftVersion) return conflict();
    const fields = validateDraft(body.config);
    if (fields.length > 0) return validationError(fields);
    db.botDraft = { ...body.config, version: db.botConfig.version, updatedAt: new Date().toISOString() };
    db.botDraftVersion += 1;
    return HttpResponse.json(toState());
  }),

  http.post('/api/v1/bot-config/publish', () => {
    if (!canEdit()) return forbidden();
    const draft = db.botDraft ?? db.botConfig;
    const fields = validateDraft(draft);
    if (fields.length > 0) return validationError(fields);
    const version = db.botConfig.version + 1;
    db.botConfig = { ...draft, version, etag: `v${version}`, updatedAt: new Date().toISOString() };
    db.botDraft = null;
    db.botDraftVersion += 1;
    db.botConfigVersions = [
      {
        id: `bcv_${String(++versionCounter).padStart(4, '0')}`,
        publishedAt: new Date().toISOString(),
        publishedByName: MOCK_PUBLISHER_NAME,
        config: structuredClone(db.botConfig),
      },
      ...db.botConfigVersions,
    ].slice(0, BOT_VERSIONS_LIMIT);
    return HttpResponse.json(toState());
  }),

  http.get('/api/v1/bot-config/versions', () => {
    if (!canEdit()) return forbidden();
    return HttpResponse.json({
      items: db.botConfigVersions.map(({ id, publishedAt, publishedByName }, index) => ({
        id,
        publishedAt,
        publishedByName,
        isCurrent: index === 0,
      })),
    });
  }),

  // Restaurar solo reemplaza el borrador: el bot en vivo (lo publicado) no cambia.
  http.post('/api/v1/bot-config/versions/:versionId/restore', async ({ request, params }) => {
    if (!canEdit()) return forbidden();
    const body = (await request.json().catch(() => null)) as { version?: number } | null;
    if (!body) return validationError(['body']);
    if (body.version !== db.botDraftVersion) return conflict();
    const snapshot = db.botConfigVersions.find((item) => item.id === params.versionId);
    if (!snapshot) return error(404, 'not_found', 'Esa versión ya no está disponible.', 'req_bot_draft_404');
    db.botDraft = { ...structuredClone(snapshot.config), version: db.botConfig.version, updatedAt: new Date().toISOString() };
    db.botDraftVersion += 1;
    return HttpResponse.json(toState());
  }),
];
