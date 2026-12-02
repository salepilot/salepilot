import { z } from 'zod';
import { ApiError, getAccessToken, getBaseUrl } from './client';
import { ASSISTANT_STREAM } from './assistantStream.constants';

/**
 * Bloques tipados que el asistente transmite por SSE (api/openapi.yaml: AssistantStreamBlock).
 * Todo lo que llega por la red se valida: un bloque desconocido o mal formado se ignora.
 */
const botSourceSchema = z.object({
  type: z.enum(['product', 'policy']),
  id: z.string(),
  label: z.string(),
});

export const assistantBlockSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('AssistantTextBlock'), text: z.string() }),
  z.object({ type: z.literal('AssistantProductRefsBlock'), productIds: z.array(z.string()) }),
  z.object({
    type: z.literal('AssistantComparisonBlock'),
    productIds: z.array(z.string()),
    attributeKeys: z.array(z.string()),
  }),
  z.object({ type: z.literal('AssistantVariantPromptBlock'), productId: z.string(), promptText: z.string() }),
  z.object({ type: z.literal('AssistantQuickRepliesBlock'), options: z.array(z.string()) }),
  z.object({ type: z.literal('AssistantCartSummaryRequestBlock'), cartId: z.string() }),
  z.object({ type: z.literal('AssistantHandoffNoticeBlock'), reason: z.string() }),
  z.object({
    type: z.literal('AssistantSourcesBlock'),
    sources: z.array(botSourceSchema),
    confidence: z.number().int().min(0).max(100).optional(),
  }),
]);

export type AssistantBlock = z.infer<typeof assistantBlockSchema>;

/** Convierte el texto acumulado de un flujo SSE en bloques válidos; devuelve lo que sobra sin cerrar. */
export const parseSseBuffer = (buffer: string): { blocks: AssistantBlock[]; rest: string } => {
  const events = buffer.split(/\r?\n\r?\n/);
  const rest = events.pop() ?? '';
  const blocks: AssistantBlock[] = [];

  for (const event of events) {
    const data = event
      .split(/\r?\n/)
      .filter((line) => line.startsWith('data:'))
      .map((line) => line.slice(5).trim())
      .join('\n');
    if (!data || data === '[DONE]') continue;
    try {
      const parsed = assistantBlockSchema.safeParse(JSON.parse(data));
      if (parsed.success) blocks.push(parsed.data);
    } catch {
      // Evento que no es JSON: se descarta.
    }
  }
  return { blocks, rest };
};

export interface AssistantStreamRequest {
  conversationId: string | null;
  text: string;
  context?: { productId?: string | null; cartId?: string | null };
  signal?: AbortSignal;
}

export interface AssistantStreamHandle {
  /** Id de conversación que asigna el servidor (cabecera X-Conversation-Id), si lo informa. */
  conversationId: string | null;
  /** Prueba de la conversación para el flujo en vivo (X-Conversation-Token); solo en memoria. */
  conversationToken: string | null;
  /** Ids de las respuestas que este flujo ya entrega (X-Reply-Ids). */
  replyIds: string[];
  blocks: AsyncGenerator<AssistantBlock>;
}

async function* readBlocks(body: ReadableStream<Uint8Array>): AsyncGenerator<AssistantBlock> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const { blocks, rest } = parseSseBuffer(buffer);
      buffer = rest;
      for (const block of blocks) yield block;
    }
    // Último evento sin línea en blanco final
    const { blocks } = parseSseBuffer(`${buffer}\n\n`);
    for (const block of blocks) yield block;
  } finally {
    reader.releaseLock();
  }
}

export async function openAssistantStream(request: AssistantStreamRequest): Promise<AssistantStreamHandle> {
  const token = getAccessToken();
  const init: RequestInit = {
    method: ASSISTANT_STREAM.method,
    headers: {
      'Content-Type': ASSISTANT_STREAM.contentType,
      Accept: ASSISTANT_STREAM.accept,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      'X-Requested-With': ASSISTANT_STREAM.requestedWith,
    },
    body: JSON.stringify({
      conversationId: request.conversationId,
      text: request.text,
      ...(request.context ? { context: request.context } : {}),
    }),
  };
  if (request.signal) init.signal = request.signal;

  const response = await fetch(`${getBaseUrl()}${ASSISTANT_STREAM.path}`, init);

  if (!response.ok) {
    let code: string = ASSISTANT_STREAM.defaultErrorCode;
    let message = response.statusText;
    let requestId = response.headers.get(ASSISTANT_STREAM.requestIdHeader) ?? '';
    try {
      const raw: unknown = await response.json();
      const parsed = z
        .object({ code: z.string().optional(), message: z.string().optional(), requestId: z.string().optional() })
        .safeParse(raw);
      if (parsed.success) {
        code = parsed.data.code ?? code;
        message = parsed.data.message ?? message;
        requestId = parsed.data.requestId ?? requestId;
      }
    } catch {
      // Respuesta de error sin JSON.
    }
    throw new ApiError(response.status, code, message, requestId);
  }

  const conversationId = response.headers.get(ASSISTANT_STREAM.conversationHeader);
  const conversationToken = response.headers.get(ASSISTANT_STREAM.tokenHeader);
  const replyIds = (response.headers.get(ASSISTANT_STREAM.replyIdsHeader) ?? '').split(',').filter((id) => id !== '');
  if (!response.body) {
    return { conversationId, conversationToken, replyIds, blocks: (async function* () {})() };
  }
  return { conversationId, conversationToken, replyIds, blocks: readBlocks(response.body) };
}
