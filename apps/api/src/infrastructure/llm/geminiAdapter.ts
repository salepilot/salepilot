import { z } from 'zod';
import { UpstreamError, type HttpClient } from '../../shared/http/httpClient.js';
import { LLM_INPUT_MAX_CHARS, LlmError, type LlmPort, type LlmRequest, type LlmResponse } from '../../shared/llm/llmPort.js';

export interface GeminiConfig {
  apiKey: string;
  /** Por ejemplo `https://generativelanguage.googleapis.com/v1beta`; en pruebas, el simulador local. */
  baseUrl: string;
  model: string;
  timeoutMs: number;
  /** Reintentos tras error de red o 429/5xx: generar texto no tiene efectos, así que repetir es seguro. */
  retries: number;
  http: HttpClient;
}

/** Tope del cuerpo de la respuesta: la salida del bot es corta. */
const RESPONSE_MAX_BYTES = 256 * 1024;

const responseSchema = z.object({
  candidates: z
    .array(
      z.object({
        content: z.object({ parts: z.array(z.object({ text: z.string().optional() })).optional() }).optional(),
        finishReason: z.string().optional(),
      }),
    )
    .optional(),
  promptFeedback: z.object({ blockReason: z.string().optional() }).optional(),
  usageMetadata: z
    .object({
      promptTokenCount: z.number().int().min(0).optional(),
      candidatesTokenCount: z.number().int().min(0).optional(),
      totalTokenCount: z.number().int().min(0).optional(),
    })
    .optional(),
});

/**
 * Adaptador de Gemini (API `generateContent`). La llave viaja en la cabecera `x-goog-api-key`, nunca en la dirección. Implementado y
 * probado contra el simulado; sin validar contra el proveedor (necesita `GEMINI_API_KEY` real).
 */
export const createGeminiAdapter = (config: GeminiConfig): LlmPort => ({
  available: () => true,

  generate: async (request: LlmRequest): Promise<LlmResponse> => {
    const size = request.system.length + request.messages.reduce((sum, message) => sum + message.text.length, 0);
    if (size > LLM_INPUT_MAX_CHARS || request.messages.length === 0) throw new LlmError('invalid_response');

    const body = JSON.stringify({
      systemInstruction: { parts: [{ text: request.system }] },
      contents: request.messages.map((message) => ({ role: message.role, parts: [{ text: message.text }] })),
      generationConfig: { responseMimeType: 'application/json', maxOutputTokens: request.maxOutputTokens, temperature: request.temperature },
    });

    let response;
    try {
      response = await config.http.request({
        method: 'POST',
        url: `${config.baseUrl.replace(/\/+$/, '')}/models/${encodeURIComponent(config.model)}:generateContent`,
        headers: { 'content-type': 'application/json', 'x-goog-api-key': config.apiKey },
        body,
        timeoutMs: config.timeoutMs,
        retries: config.retries,
        idempotent: true,
        maxBytes: RESPONSE_MAX_BYTES,
      });
    } catch (error) {
      throw new LlmError(error instanceof UpstreamError && error.kind === 'timeout' ? 'timeout' : 'provider_error');
    }
    if (!response.ok) throw new LlmError('provider_error');

    let parsed;
    try {
      parsed = responseSchema.safeParse(response.json());
    } catch {
      throw new LlmError('invalid_response');
    }
    if (!parsed.success) throw new LlmError('invalid_response');
    if (parsed.data.promptFeedback?.blockReason !== undefined) throw new LlmError('blocked');
    const candidate = parsed.data.candidates?.[0];
    if (candidate?.finishReason === 'SAFETY' || candidate?.finishReason === 'PROHIBITED_CONTENT') throw new LlmError('blocked');
    const text = candidate?.content?.parts?.map((part) => part.text ?? '').join('') ?? '';
    if (text.trim() === '') throw new LlmError('invalid_response');

    const inputTokens = parsed.data.usageMetadata?.promptTokenCount ?? 0;
    const outputTokens = parsed.data.usageMetadata?.candidatesTokenCount ?? 0;
    const totalTokens = parsed.data.usageMetadata?.totalTokenCount ?? inputTokens + outputTokens;
    return { text, inputTokens, outputTokens, totalTokens };
  },
});

/** Sin `GEMINI_API_KEY`: no responde y no se simula (ni en producción ni en desarrollo). */
export const createUnconfiguredLlm = (): LlmPort => ({
  available: () => false,
  generate: async () => {
    throw new LlmError('unavailable');
  },
});
