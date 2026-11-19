import { z } from 'zod';

/** Tope de la respuesta de texto del bot (un mensaje de chat, no un documento). */
export const BOT_REPLY_MAX = 900;

/**
 * Salida del modelo, tal como el servidor se la pide. Es entrada externa: se valida entera antes de usarla y lo que no cuadra se
 * descarta (`strict`: un campo de más es una salida inválida, no algo que se ignora en silencio).
 * - `answer`: respondió con lo que sabe. `unsure`: no entendió o no tiene el dato. `handoff`: el cliente pide una persona.
 *   `complaint`: el cliente se queja o reclama.
 * - `productIds`: solo ids de la lista de productos del prompt; el servidor añade precio y disponibilidad desde el catálogo.
 */
export const botOutputSchema = z
  .object({
    reply: z.string().max(BOT_REPLY_MAX * 2),
    action: z.enum(['answer', 'unsure', 'handoff', 'complaint']),
    productIds: z.array(z.string().min(1).max(100)).max(5),
    policies: z.array(z.enum(['shipping', 'returns'])).max(2),
    confidence: z.number().min(0).max(100),
  })
  .strict();

export type BotOutput = z.infer<typeof botOutputSchema>;

/** El modelo a veces envuelve el JSON en una cerca de código aunque se le pida que no. */
const unfence = (text: string): string => {
  const trimmed = text.trim();
  const fenced = /^```(?:json)?\s*([\s\S]*?)\s*```$/.exec(trimmed);
  return fenced?.[1] ?? trimmed;
};

/** `null` si no es JSON o no cumple el esquema. */
export const parseBotOutput = (text: string): BotOutput | null => {
  try {
    const parsed = botOutputSchema.safeParse(JSON.parse(unfence(text)));
    return parsed.success ? { ...parsed.data, confidence: Math.round(parsed.data.confidence) } : null;
  } catch {
    return null;
  }
};

/** Salida de las sugerencias de tono y mensajes (nunca políticas, descuentos ni límites). */
const suggestionValuesSchema = z
  .object({
    tone: z.enum(['formal', 'cercano', 'neutro']).optional(),
    welcomeMessage: z.string().max(500).optional(),
    handoffMessage: z.string().max(500).optional(),
    outsideHoursMessage: z.string().max(500).optional(),
    outsideHandoffMessage: z.string().max(500).optional(),
  })
  .strict();

export const suggestionOutputSchema = z
  .object({
    items: z
      .array(z.object({ title: z.string().min(1).max(60), description: z.string().min(1).max(200), values: suggestionValuesSchema }).strict())
      .min(1)
      .max(3),
  })
  .strict();

export type SuggestionOutput = z.infer<typeof suggestionOutputSchema>;

export const parseSuggestionOutput = (text: string): SuggestionOutput | null => {
  try {
    const parsed = suggestionOutputSchema.safeParse(JSON.parse(unfence(text)));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
};
