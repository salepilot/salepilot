import type { FieldError } from '../../../shared/errors.js';
import type { RateLimitRule } from '../../../shared/rateLimit/rateLimiter.js';
import type { BotConfigBody, HandoffChannelHours, MetricsRange, ScheduleException, WeeklyRange, WhatsappTemplate } from './types.js';

/** PROPUESTA (ajustable): se conservan las últimas 10 versiones publicadas (igual que la apariencia de la tienda). */
export const BOT_VERSIONS_LIMIT = 10;

/** Límites de texto de la configuración (PROPUESTA ajustable: los que caben en un mensaje de WhatsApp y en un prompt razonable). */
export const BOT_LIMITS = {
  botNameMax: 60,
  messageMax: 500,
  promptMax: 2000,
  policyMax: 1000,
  triggersMax: 20,
  triggerMax: 40,
  topicsMax: 30,
  topicMax: 60,
  quickRepliesMax: 50,
  quickReplyTextMax: 1000,
  templatesMax: 50,
  templateNameMax: 60,
  templateContentMax: 1024,
  rangesMax: 28,
  exceptionsMax: 100,
  labelMax: 80,
} as const;

export const SUGGESTION_PROMPT_MAX = 300;
const TEMPLATE_CATEGORIES: readonly string[] = ['MARKETING', 'UTILITY', 'AUTHENTICATION'];
const CHANNELS: readonly string[] = ['whatsapp', 'instagram', 'messenger', 'webchat'];

/** Quita los caracteres de control (conserva saltos de línea y tabulaciones) y los espacios de los bordes. */
const cleanText = (value: string): string => {
  let clean = '';
  for (const char of value) {
    const code = char.codePointAt(0) ?? 0;
    if ((code < 32 && code !== 9 && code !== 10) || code === 127) continue;
    clean += char;
  }
  return clean.trim();
};

/** Lista de textos limpios, sin vacíos ni repetidos (sin distinguir mayúsculas). */
const cleanList = (values: readonly string[], lower: boolean): string[] => {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of values) {
    const clean = lower ? cleanText(raw).toLowerCase() : cleanText(raw);
    const key = clean.toLowerCase();
    if (clean === '' || seen.has(key)) continue;
    seen.add(key);
    result.push(clean);
  }
  return result;
};

const normalizeSchedule = (schedule: readonly WeeklyRange[]): WeeklyRange[] =>
  schedule.map((range) => ({ dayOfWeek: range.dayOfWeek, startTime: range.startTime, endTime: range.endTime }));

const normalizeExceptions = (exceptions: readonly ScheduleException[]): ScheduleException[] =>
  exceptions.map((entry) => ({
    id: cleanText(entry.id),
    date: entry.date,
    closed: entry.closed,
    // Un día cerrado no tiene horas: así lo guardado nunca se contradice.
    startTime: entry.closed ? null : (entry.startTime ?? null),
    endTime: entry.closed ? null : (entry.endTime ?? null),
    label: entry.label === undefined || entry.label === null ? null : cleanText(entry.label) || null,
  }));

const normalizeChannelHours = (entry: HandoffChannelHours): HandoffChannelHours => ({
  channel: entry.channel,
  enabled: entry.enabled,
  timezone: cleanText(entry.timezone),
  schedule: normalizeSchedule(entry.schedule),
  exceptions: normalizeExceptions(entry.exceptions),
});

/**
 * Deja la configuración en su forma canónica (mismo orden de claves, textos limpios, listas sin repetidos). Dos configuraciones
 * iguales producen el mismo objeto, así «hay cambios sin publicar» se calcula comparando. El estado de las plantillas de WhatsApp
 * no lo decide quien guarda: una plantilla conocida conserva su estado y una nueva queda `pending` hasta que Meta la apruebe.
 */
export const normalizeConfig = (input: BotConfigBody, knownTemplates: readonly WhatsappTemplate[]): BotConfigBody => {
  const statusById = new Map(knownTemplates.map((template) => [template.id, template.status] as const));
  return {
    botName: cleanText(input.botName),
    tone: input.tone,
    language: cleanText(input.language),
    welcomeMessage: cleanText(input.welcomeMessage),
    defaultFallbackMessage: cleanText(input.defaultFallbackMessage),
    autoHandoffEnabled: input.autoHandoffEnabled,
    maxUnansweredMessages: input.maxUnansweredMessages,
    businessHours: {
      enabled: input.businessHours.enabled,
      timezone: cleanText(input.businessHours.timezone),
      schedule: normalizeSchedule(input.businessHours.schedule),
      exceptions: normalizeExceptions(input.businessHours.exceptions),
    },
    promptInstructions: cleanText(input.promptInstructions),
    shippingPolicy: cleanText(input.shippingPolicy),
    returnPolicy: cleanText(input.returnPolicy),
    outsideHoursMessage: cleanText(input.outsideHoursMessage),
    handoffTriggers: cleanList(input.handoffTriggers, true),
    handoffMessage: cleanText(input.handoffMessage),
    handoffHours: {
      enabled: input.handoffHours.enabled,
      timezone: cleanText(input.handoffHours.timezone),
      schedule: normalizeSchedule(input.handoffHours.schedule),
      exceptions: normalizeExceptions(input.handoffHours.exceptions),
      channels: input.handoffHours.channels.map(normalizeChannelHours),
    },
    outsideHandoffMessage: cleanText(input.outsideHandoffMessage),
    callbackEnabled: input.callbackEnabled,
    quickReplies: input.quickReplies.map((reply) => ({ id: cleanText(reply.id), shortcut: cleanText(reply.shortcut), text: cleanText(reply.text) })),
    whatsappTemplates: input.whatsappTemplates.map((template) => ({
      id: cleanText(template.id),
      name: cleanText(template.name),
      content: cleanText(template.content),
      category: cleanText(template.category).toUpperCase(),
      status: statusById.get(cleanText(template.id)) ?? 'pending',
    })),
    forbiddenTopics: cleanList(input.forbiddenTopics, false),
    maxDiscountPercentage: input.maxDiscountPercentage,
  };
};

/** Misma configuración (ya normalizada); el orden de las listas cuenta. */
export const sameConfig = (a: BotConfigBody, b: BotConfigBody): boolean => JSON.stringify(a) === JSON.stringify(b);

const isValidTimeZone = (timeZone: string): boolean => {
  try {
    new Intl.DateTimeFormat('es-CO', { timeZone });
    return timeZone !== '';
  } catch {
    return false;
  }
};

const isRealDate = (value: string): boolean => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const [, year, month, day] = match;
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  return date.getUTCFullYear() === Number(year) && date.getUTCMonth() === Number(month) - 1 && date.getUTCDate() === Number(day);
};

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

const tooLong = (field: string, value: string, max: number, problems: FieldError[]): void => {
  if (value.length > max) problems.push({ field, error: `Escribe máximo ${max} caracteres.` });
};

const checkSchedule = (path: string, schedule: readonly WeeklyRange[], problems: FieldError[]): void => {
  if (schedule.length > BOT_LIMITS.rangesMax) {
    problems.push({ field: path, error: `Usa máximo ${BOT_LIMITS.rangesMax} franjas.` });
    return;
  }
  schedule.forEach((range, index) => {
    if (!TIME.test(range.startTime) || !TIME.test(range.endTime) || range.startTime >= range.endTime) {
      problems.push({ field: `${path}[${index}]`, error: 'La hora de inicio debe ser anterior a la de cierre.' });
    }
  });
  // Franjas del mismo día que se pisan: ordenadas por inicio, cada una debe empezar cuando o después de que termina la anterior.
  const sorted = schedule
    .map((range, index) => ({ ...range, index }))
    .sort((a, b) => a.dayOfWeek - b.dayOfWeek || (a.startTime < b.startTime ? -1 : a.startTime > b.startTime ? 1 : 0));
  for (let at = 1; at < sorted.length; at += 1) {
    const previous = sorted[at - 1];
    const current = sorted[at];
    if (previous && current && previous.dayOfWeek === current.dayOfWeek && current.startTime < previous.endTime) {
      problems.push({ field: `${path}[${current.index}]`, error: 'Esta franja se cruza con otra del mismo día.' });
    }
  }
};

const checkExceptions = (path: string, exceptions: readonly ScheduleException[], problems: FieldError[]): void => {
  if (exceptions.length > BOT_LIMITS.exceptionsMax) {
    problems.push({ field: path, error: `Usa máximo ${BOT_LIMITS.exceptionsMax} fechas especiales.` });
    return;
  }
  const dates = new Set<string>();
  const ids = new Set<string>();
  exceptions.forEach((entry, index) => {
    const at = `${path}[${index}]`;
    if (!isRealDate(entry.date)) problems.push({ field: `${at}.date`, error: 'Elige una fecha válida.' });
    else if (dates.has(entry.date)) problems.push({ field: `${at}.date`, error: 'Ya hay una fecha especial para este día.' });
    dates.add(entry.date);
    if (entry.id === '' || ids.has(entry.id)) problems.push({ field: `${at}.id`, error: 'Cada fecha especial necesita un identificador propio.' });
    ids.add(entry.id);
    if (!entry.closed) {
      const start = entry.startTime ?? '';
      const end = entry.endTime ?? '';
      if (!TIME.test(start) || !TIME.test(end) || start >= end) {
        problems.push({ field: `${at}.endTime`, error: 'Indica la hora de inicio y la de cierre, con el inicio antes del cierre.' });
      }
    }
    if (entry.label !== null && entry.label !== undefined) tooLong(`${at}.label`, entry.label, BOT_LIMITS.labelMax, problems);
  });
};

const checkZone = (path: string, timezone: string, problems: FieldError[]): void => {
  if (!isValidTimeZone(timezone)) problems.push({ field: path, error: 'Elige una zona horaria válida.' });
};

/**
 * Forma de la configuración (ya normalizada). Se exige al guardar el borrador: un borrador puede estar a medias, pero nunca
 * puede ser inválido ni inseguro. Devuelve todos los problemas, con la ruta del campo, para corregirlos de una vez.
 */
export const validateShape = (config: BotConfigBody): FieldError[] => {
  const problems: FieldError[] = [];
  if (config.botName === '') problems.push({ field: 'botName', error: 'Ponle un nombre al bot.' });
  tooLong('botName', config.botName, BOT_LIMITS.botNameMax, problems);
  if (!/^[a-z]{2,3}(-[A-Za-z0-9]{2,8})?$/.test(config.language)) problems.push({ field: 'language', error: 'Usa un idioma válido, por ejemplo es-CO.' });
  tooLong('welcomeMessage', config.welcomeMessage, BOT_LIMITS.messageMax, problems);
  tooLong('defaultFallbackMessage', config.defaultFallbackMessage, BOT_LIMITS.messageMax, problems);
  tooLong('handoffMessage', config.handoffMessage, BOT_LIMITS.messageMax, problems);
  tooLong('outsideHoursMessage', config.outsideHoursMessage, BOT_LIMITS.messageMax, problems);
  tooLong('outsideHandoffMessage', config.outsideHandoffMessage, BOT_LIMITS.messageMax, problems);
  tooLong('promptInstructions', config.promptInstructions, BOT_LIMITS.promptMax, problems);
  tooLong('shippingPolicy', config.shippingPolicy, BOT_LIMITS.policyMax, problems);
  tooLong('returnPolicy', config.returnPolicy, BOT_LIMITS.policyMax, problems);

  if (config.handoffTriggers.length > BOT_LIMITS.triggersMax) problems.push({ field: 'handoffTriggers', error: `Usa máximo ${BOT_LIMITS.triggersMax} palabras de traspaso.` });
  config.handoffTriggers.forEach((trigger, index) => tooLong(`handoffTriggers[${index}]`, trigger, BOT_LIMITS.triggerMax, problems));
  if (config.forbiddenTopics.length > BOT_LIMITS.topicsMax) problems.push({ field: 'forbiddenTopics', error: `Usa máximo ${BOT_LIMITS.topicsMax} temas prohibidos.` });
  config.forbiddenTopics.forEach((topic, index) => tooLong(`forbiddenTopics[${index}]`, topic, BOT_LIMITS.topicMax, problems));

  checkZone('businessHours.timezone', config.businessHours.timezone, problems);
  checkSchedule('businessHours.schedule', config.businessHours.schedule, problems);
  checkExceptions('businessHours.exceptions', config.businessHours.exceptions, problems);
  checkZone('handoffHours.timezone', config.handoffHours.timezone, problems);
  checkSchedule('handoffHours.schedule', config.handoffHours.schedule, problems);
  checkExceptions('handoffHours.exceptions', config.handoffHours.exceptions, problems);

  const channels = new Set<string>();
  if (config.handoffHours.channels.length > CHANNELS.length) problems.push({ field: 'handoffHours.channels', error: 'Hay más horarios por canal que canales.' });
  config.handoffHours.channels.forEach((entry, index) => {
    const at = `handoffHours.channels[${index}]`;
    if (!CHANNELS.includes(entry.channel) || channels.has(entry.channel)) problems.push({ field: `${at}.channel`, error: 'Cada canal tiene un solo horario propio.' });
    channels.add(entry.channel);
    checkZone(`${at}.timezone`, entry.timezone, problems);
    checkSchedule(`${at}.schedule`, entry.schedule, problems);
    checkExceptions(`${at}.exceptions`, entry.exceptions, problems);
  });

  if (config.quickReplies.length > BOT_LIMITS.quickRepliesMax) problems.push({ field: 'quickReplies', error: `Usa máximo ${BOT_LIMITS.quickRepliesMax} respuestas rápidas.` });
  const replyIds = new Set<string>();
  const shortcuts = new Set<string>();
  config.quickReplies.forEach((reply, index) => {
    const at = `quickReplies[${index}]`;
    if (reply.id === '' || replyIds.has(reply.id)) problems.push({ field: `${at}.id`, error: 'Cada respuesta rápida necesita un identificador propio.' });
    replyIds.add(reply.id);
    if (!/^\/[a-z0-9_-]{1,30}$/.test(reply.shortcut)) problems.push({ field: `${at}.shortcut`, error: 'El atajo empieza con / y usa letras minúsculas, números, guion o guion bajo (máximo 30).' });
    else if (shortcuts.has(reply.shortcut)) problems.push({ field: `${at}.shortcut`, error: 'Ya hay otra respuesta con este atajo.' });
    shortcuts.add(reply.shortcut);
    if (reply.text === '') problems.push({ field: `${at}.text`, error: 'Escribe el texto de la respuesta.' });
    tooLong(`${at}.text`, reply.text, BOT_LIMITS.quickReplyTextMax, problems);
  });

  if (config.whatsappTemplates.length > BOT_LIMITS.templatesMax) problems.push({ field: 'whatsappTemplates', error: `Usa máximo ${BOT_LIMITS.templatesMax} plantillas.` });
  const templateIds = new Set<string>();
  const templateNames = new Set<string>();
  config.whatsappTemplates.forEach((template, index) => {
    const at = `whatsappTemplates[${index}]`;
    if (template.id === '' || templateIds.has(template.id)) problems.push({ field: `${at}.id`, error: 'Cada plantilla necesita un identificador propio.' });
    templateIds.add(template.id);
    // Meta exige minúsculas, números y guion bajo.
    if (!/^[a-z0-9_]+$/.test(template.name) || template.name.length > BOT_LIMITS.templateNameMax) problems.push({ field: `${at}.name`, error: 'El nombre usa minúsculas, números y guion bajo (máximo 60).' });
    else if (templateNames.has(template.name)) problems.push({ field: `${at}.name`, error: 'Ya hay otra plantilla con este nombre.' });
    templateNames.add(template.name);
    if (template.content === '') problems.push({ field: `${at}.content`, error: 'Escribe el contenido de la plantilla.' });
    tooLong(`${at}.content`, template.content, BOT_LIMITS.templateContentMax, problems);
    if (!TEMPLATE_CATEGORIES.includes(template.category)) problems.push({ field: `${at}.category`, error: 'La categoría es MARKETING, UTILITY o AUTHENTICATION.' });
  });
  return problems;
};

/**
 * Lo que debe estar completo para que el bot atienda con esta configuración. Se exige al publicar (y al guardar y publicar de una
 * vez), nunca al guardar el borrador: así nada a medias llega a los clientes.
 */
export const validateComplete = (config: BotConfigBody): FieldError[] => {
  const problems: FieldError[] = [];
  if (config.welcomeMessage === '') problems.push({ field: 'welcomeMessage', error: 'Escribe el mensaje de bienvenida.' });
  if (config.defaultFallbackMessage === '') problems.push({ field: 'defaultFallbackMessage', error: 'Escribe qué responde el bot cuando no entiende.' });
  if (config.autoHandoffEnabled) {
    if (config.handoffMessage === '') problems.push({ field: 'handoffMessage', error: 'Escribe el mensaje con el que el bot pasa la conversación a una persona.' });
    if (config.handoffTriggers.length === 0) problems.push({ field: 'handoffTriggers', error: 'Agrega al menos una palabra que pida hablar con una persona.' });
  }
  if (config.businessHours.enabled) {
    if (config.businessHours.schedule.length === 0) problems.push({ field: 'businessHours.schedule', error: 'Agrega al menos una franja de atención o desactiva el horario del bot.' });
    if (config.outsideHoursMessage === '') problems.push({ field: 'outsideHoursMessage', error: 'Escribe qué responde el bot fuera de su horario.' });
  }
  if (config.handoffHours.enabled) {
    if (config.handoffHours.schedule.length === 0) problems.push({ field: 'handoffHours.schedule', error: 'Agrega al menos una franja del equipo o desactiva su horario.' });
    if (config.outsideHandoffMessage === '') problems.push({ field: 'outsideHandoffMessage', error: 'Escribe qué responde el bot cuando piden una persona fuera del horario del equipo.' });
  }
  if (config.callbackEnabled && !config.handoffHours.enabled) {
    problems.push({ field: 'callbackEnabled', error: 'La devolución de llamada se ofrece fuera del horario del equipo: activa primero ese horario.' });
  }
  return problems;
};

const RANGE_DAYS: Readonly<Record<MetricsRange, number>> = { '7d': 7, '30d': 30, '90d': 90 };

export const rangeDays = (range: MetricsRange): number => RANGE_DAYS[range];

/** `If-Match` de la configuración: `v3`, `"v3"` o `3`. `null` si no viene; `NaN` si no se entiende. */
export const parseIfMatch = (header: string | undefined): number | null => {
  if (header === undefined || header.trim() === '') return null;
  const match = /^"?v?(\d{1,9})"?$/.exec(header.trim());
  return match?.[1] === undefined ? Number.NaN : Number(match[1]);
};

/**
 * PROPUESTA (ajustable): turnos del bot por conversación (un contacto en un canal) y hora. Un solo contacto no debe gastar el cupo
 * de IA del negocio: al superarlo, la conversación pasa a una persona y el mensaje del cliente se conserva.
 */
export const BOT_CONTACT_TURN_RATE_LIMIT: RateLimitRule = { scope: 'bot-contact-turns', limit: 30, windowSeconds: 3600 };

/** PROPUESTA (ajustable): máximo de pruebas del simulador por persona y minuto (cada una puede costar tokens de IA). */
export const BOT_SIMULATION_RATE_LIMIT: RateLimitRule = { scope: 'bot-simulate', limit: 10, windowSeconds: 60 };
