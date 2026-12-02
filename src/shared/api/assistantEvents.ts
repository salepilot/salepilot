import { createSseParser } from '../realtime/sseParser';
import { ASSISTANT_STREAM } from './assistantStream.constants';
import { assistantBlockSchema, type AssistantBlock } from './assistantStream';
import { getBaseUrl } from './client';

/** Un flujo que vivió menos que esto no es un cierre limpio del servidor: se reconecta con espera creciente. */
const MIN_HEALTHY_STREAM_MS = 2000;
const BACKOFF_MS = [1000, 2000, 5000, 10000, 30000] as const;

export interface AssistantEventsOptions {
  conversationId: string;
  conversationToken: string;
  /** Ids de respuestas ya entregadas por otra vía (la respuesta al envío): no se repiten. */
  knownIds: Set<string>;
  onBlocks: (blocks: AssistantBlock[], messageId: string) => void;
  signal: AbortSignal;
  /** Solo para pruebas: sustituye la espera entre reintentos. */
  wait?: (ms: number) => Promise<void>;
}

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Flujo en vivo del asesor de la tienda (respuestas del equipo o del bot fuera de un envío). El servidor lo cierra de forma
 * limpia antes del corte de un proxy con límite de duración (Netlify, ~26 s): se reabre al instante con `Last-Event-ID`,
 * sin avisar a la persona. Un cierre prematuro o un error reintenta con espera creciente; un 404 (token vencido) termina.
 */
export const listenAssistantEvents = async (options: AssistantEventsOptions): Promise<void> => {
  const { conversationId, conversationToken, knownIds, onBlocks, signal } = options;
  const wait = options.wait ?? sleep;
  const seen = knownIds;
  let lastEventId: string | null = null;
  let attempts = 0;

  while (!signal.aborted) {
    const startedAt = Date.now();
    try {
      const query = new URLSearchParams({ conversationToken });
      const response = await fetch(
        `${getBaseUrl()}${ASSISTANT_STREAM.eventsPath}/${encodeURIComponent(conversationId)}/events?${query.toString()}`,
        {
          headers: lastEventId === null ? { Accept: ASSISTANT_STREAM.accept } : { Accept: ASSISTANT_STREAM.accept, [ASSISTANT_STREAM.lastEventHeader]: lastEventId },
          signal,
          credentials: 'include',
        },
      );
      if (response.status === 404) return;
      if (response.ok && response.body) {
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        const parse = createSseParser((frame) => {
          if (frame.id !== null) {
            lastEventId = frame.id;
            if (seen.has(frame.id)) return;
          }
          try {
            const block = assistantBlockSchema.safeParse(JSON.parse(frame.data));
            if (block.success) onBlocks([block.data], frame.id ?? '');
          } catch {
            // Evento que no es JSON: se descarta.
          }
        });
        try {
          for (;;) {
            const { done, value } = await reader.read();
            if (done) break;
            parse(decoder.decode(value, { stream: true }));
          }
        } finally {
          reader.releaseLock();
        }
      }
    } catch {
      if (signal.aborted) return;
    }
    if (signal.aborted) return;
    if (Date.now() - startedAt >= MIN_HEALTHY_STREAM_MS) {
      attempts = 0;
      continue;
    }
    await wait(BACKOFF_MS[Math.min(attempts, BACKOFF_MS.length - 1)] ?? 30000);
    attempts += 1;
  }
};
