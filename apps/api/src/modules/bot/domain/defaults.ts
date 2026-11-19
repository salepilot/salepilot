import type { BotConfigBody } from './types.js';

/** Zona horaria por omisión de los horarios (la del negocio, salvo que la persona elija otra). */
export const DEFAULT_TIMEZONE = 'America/Bogota';

/**
 * PROPUESTA (ajustable): configuración inicial de un negocio nuevo. Sin horarios (atiende siempre), traspaso activo con las
 * palabras más comunes, sin descuentos (la decisión de rebajar un precio es siempre de una persona) y sin políticas de envío ni
 * devolución: las escribe el negocio, el servidor no las inventa. Los textos son un punto de partida editable.
 */
export const defaultBotConfig = (): BotConfigBody => ({
  botName: 'Asistente de ventas',
  tone: 'cercano',
  language: 'es-CO',
  welcomeMessage: '¡Hola! Soy el asistente de la tienda. ¿En qué te puedo ayudar hoy?',
  defaultFallbackMessage: 'No entendí tu mensaje. ¿Puedes contármelo de otra forma?',
  autoHandoffEnabled: true,
  maxUnansweredMessages: 3,
  businessHours: { enabled: false, timezone: DEFAULT_TIMEZONE, schedule: [], exceptions: [] },
  promptInstructions: '',
  shippingPolicy: '',
  returnPolicy: '',
  outsideHoursMessage: 'Ahora estamos fuera de nuestro horario de atención. Te respondemos apenas volvamos.',
  handoffTriggers: ['humano', 'asesor', 'persona'],
  handoffMessage: 'Te paso con una persona del equipo para que te ayude.',
  handoffHours: { enabled: false, timezone: DEFAULT_TIMEZONE, schedule: [], exceptions: [], channels: [] },
  outsideHandoffMessage: 'En este momento no hay personas del equipo disponibles. Mientras tanto, te ayudo con tu compra.',
  callbackEnabled: false,
  quickReplies: [],
  whatsappTemplates: [],
  forbiddenTopics: [],
  maxDiscountPercentage: 0,
});
