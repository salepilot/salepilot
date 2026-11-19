import type { components } from '@salepilot/contract';

type Suggestion = components['schemas']['BotSuggestion'];

interface Preset {
  keywords: readonly string[];
  suggestion: Suggestion;
}

/**
 * PROPUESTA (ajustable): sin proveedor de IA conectado, las propuestas salen de esta lista curada, elegida por palabras clave.
 * Solo traen tono y mensajes (bienvenida, traspaso, fuera de horario): nunca políticas de envío o devolución, descuentos ni
 * límites, que decide la gente. Cuando se conecte la IA (B16), cobrará `ai_tokens` y exigirá la función del plan.
 */
const PRESETS: readonly Preset[] = [
  {
    keywords: ['cercano', 'amable', 'calido', 'cálido', 'amigable', 'ropa', 'familiar'],
    suggestion: {
      id: 'sug_close',
      title: 'Cercano y amable',
      description: 'Trato de tú, frases cortas y un tono cálido.',
      values: {
        tone: 'cercano',
        welcomeMessage: '¡Hola! Qué gusto saludarte. Cuéntame qué estás buscando y te ayudo a encontrarlo.',
        handoffMessage: 'Con gusto, ya le aviso a una persona del equipo para que siga contigo.',
        outsideHoursMessage: 'Ahora estamos descansando, pero tu mensaje nos llegó. Te escribimos apenas abramos.',
        outsideHandoffMessage: 'El equipo no está disponible en este momento. Mientras tanto, cuéntame qué necesitas y te ayudo con lo que pueda.',
      },
    },
  },
  {
    keywords: ['formal', 'profesional', 'serio', 'corporativ', 'empresa', 'b2b'],
    suggestion: {
      id: 'sug_formal',
      title: 'Formal y profesional',
      description: 'Trato de usted, claro y sin expresiones coloquiales.',
      values: {
        tone: 'formal',
        welcomeMessage: 'Buen día. Bienvenido(a). ¿En qué podemos asistirle?',
        handoffMessage: 'Con gusto. Le comunicaremos con un asesor del equipo para continuar su atención.',
        outsideHoursMessage: 'Nuestro horario de atención ha finalizado. Hemos recibido su mensaje y le responderemos en el siguiente horario hábil.',
        outsideHandoffMessage: 'Por ahora no hay asesores disponibles. Con gusto continúo asistiéndole mientras tanto.',
      },
    },
  },
  {
    keywords: ['breve', 'directo', 'rapido', 'rápido', 'simple', 'corto', 'conciso'],
    suggestion: {
      id: 'sug_brief',
      title: 'Breve y directo',
      description: 'Mensajes cortos que van al punto.',
      values: {
        tone: 'neutro',
        welcomeMessage: 'Hola. ¿Qué producto buscas?',
        handoffMessage: 'Te comunico con una persona del equipo.',
        outsideHoursMessage: 'Estamos fuera de horario. Te respondemos al abrir.',
        outsideHandoffMessage: 'El equipo no está disponible ahora. Sigo contigo mientras tanto.',
      },
    },
  },
  {
    keywords: ['alegre', 'divertido', 'joven', 'juvenil', 'moda', 'juguet', 'niño', 'nino', 'infantil'],
    suggestion: {
      id: 'sug_playful',
      title: 'Alegre y cercano',
      description: 'Un tono animado, sin exagerar ni prometer lo que la tienda no puede cumplir.',
      values: {
        tone: 'cercano',
        welcomeMessage: '¡Hola! Qué bueno verte por aquí. ¿Te ayudo a encontrar algo que te guste?',
        handoffMessage: '¡Claro! Te paso con alguien del equipo para que te acompañe.',
        outsideHoursMessage: 'Ya cerramos por hoy, pero tu mensaje quedó guardado. ¡Te respondemos apenas abramos!',
        outsideHandoffMessage: 'Ahora mismo el equipo no está disponible. Mientras tanto, yo sigo aquí contigo.',
      },
    },
  },
  {
    keywords: ['elegante', 'premium', 'lujo', 'exclusivo', 'sobrio', 'joyer'],
    suggestion: {
      id: 'sug_premium',
      title: 'Elegante y sobrio',
      description: 'Un tono cuidado, sobrio y respetuoso.',
      values: {
        tone: 'formal',
        welcomeMessage: 'Bienvenido(a). Será un gusto acompañarle en su elección.',
        handoffMessage: 'Con mucho gusto. Una persona de nuestro equipo continuará con su atención.',
        outsideHoursMessage: 'Nuestro equipo no está disponible en este momento. Su mensaje fue recibido y lo atenderemos en breve.',
        outsideHandoffMessage: 'Nuestro equipo no se encuentra disponible por ahora. Continúo atendiéndole con gusto.',
      },
    },
  },
];

const FALLBACK_IDS: readonly string[] = ['sug_close', 'sug_brief'];
export const MAX_SUGGESTIONS = 3;

/** Hasta 3 propuestas: las que coinciden con las palabras de la descripción o, si ninguna, dos de uso general. */
export const pickSuggestions = (prompt: string): Suggestion[] => {
  const lower = prompt.toLowerCase();
  const matches = PRESETS.filter((preset) => preset.keywords.some((word) => lower.includes(word)));
  const chosen = matches.length > 0 ? matches : PRESETS.filter((preset) => FALLBACK_IDS.includes(preset.suggestion.id));
  return chosen.slice(0, MAX_SUGGESTIONS).map((preset) => preset.suggestion);
};
