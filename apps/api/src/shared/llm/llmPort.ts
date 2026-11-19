/**
 * Puerto del modelo de lenguaje (decisión 15: Gemini Flash; el modelo y el proveedor salen de la configuración). El bot, el simulador y
 * las sugerencias dependen de esto, nunca del cliente HTTP ni de un proveedor concreto. Una llamada nunca registra ni devuelve
 * credenciales, y siempre tiene tiempo límite, tamaño máximo y un número acotado de reintentos.
 */
export interface LlmMessage {
  /** `user` es todo lo que dice la persona; `model` es lo que respondió el bot. Las instrucciones nunca viajan como `user`. */
  role: 'user' | 'model';
  text: string;
}

export interface LlmRequest {
  /** Instrucciones del sistema, armadas solo por el servidor: nunca incluyen texto de un cliente sin acotar. */
  system: string;
  messages: readonly LlmMessage[];
  maxOutputTokens: number;
  temperature: number;
}

export interface LlmResponse {
  /** JSON como texto: quien llama lo valida con Zod antes de usarlo. */
  text: string;
  inputTokens: number;
  outputTokens: number;
  /** Lo que se cobra del límite `ai_tokens`: entrada más salida. */
  totalTokens: number;
}

/** `unavailable`: sin credencial o sin proveedor; `blocked`: el proveedor se negó por seguridad. */
export type LlmFailureKind = 'unavailable' | 'timeout' | 'provider_error' | 'invalid_response' | 'blocked';

/** Fallo del modelo. Solo lleva el tipo: nunca el prompt, la respuesta ni datos del proveedor. */
export class LlmError extends Error {
  readonly kind: LlmFailureKind;

  constructor(kind: LlmFailureKind) {
    super(`LLM: ${kind}`);
    this.name = 'LlmError';
    this.kind = kind;
  }
}

export interface LlmPort {
  /** `false` sin credencial: el bot no responde y las conversaciones pasan a una persona. */
  available(): boolean;
  /** Lanza `LlmError`; no devuelve nada a medias. */
  generate(request: LlmRequest): Promise<LlmResponse>;
}

/** Tope de la entrada que se envía al modelo (caracteres de sistema más mensajes). */
export const LLM_INPUT_MAX_CHARS = 24_000;
/** Tope de mensajes de la conversación que se envían como contexto. */
export const LLM_HISTORY_MAX_MESSAGES = 12;
