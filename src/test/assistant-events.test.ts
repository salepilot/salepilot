import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { listenAssistantEvents } from '@/shared/api';
import { server } from '@/mocks/server';

const encoder = new TextEncoder();
const block = (id: string, text: string): string => `id: ${id}\ndata: ${JSON.stringify({ type: 'AssistantTextBlock', text })}\n\n`;

describe('Flujo en vivo del asesor de la tienda', () => {
  it('reabre sin esperar tras un cierre limpio, con Last-Event-ID, y no repite lo ya entregado', async () => {
    const requests: Array<{ lastEventId: string | null; token: string | null }> = [];
    server.use(
      http.get('/api/v1/store/assistant/conversations/:id/events', ({ request }) => {
        requests.push({ lastEventId: request.headers.get('last-event-id'), token: new URL(request.url).searchParams.get('conversationToken') });
        const first = requests.length === 1;
        const body = new ReadableStream<Uint8Array>({
          start(controller) {
            controller.enqueue(encoder.encode(first ? `${block('m1', 'ya entregado')}${block('m2', 'del equipo')}` : block('m3', 'tras reabrir')));
            // Un flujo sano vive más que el mínimo y el servidor lo cierra limpio (vida máxima).
            if (first) setTimeout(() => controller.close(), 2100);
          },
        });
        return new HttpResponse(body, { headers: { 'Content-Type': 'text/event-stream' } });
      }),
    );
    const received: string[] = [];
    const controller = new AbortController();
    const done = listenAssistantEvents({
      conversationId: 'conv_1',
      conversationToken: 'cvt_abc',
      knownIds: new Set(['m1']),
      signal: controller.signal,
      onBlocks: (blocks) => blocks.forEach((item) => item.type === 'AssistantTextBlock' && received.push(item.text)),
    });
    await new Promise<void>((resolve) => {
      const timer = setInterval(() => {
        if (received.includes('tras reabrir')) {
          clearInterval(timer);
          resolve();
        }
      }, 50);
    });
    controller.abort();
    await done;

    expect(received).toEqual(['del equipo', 'tras reabrir']);
    expect(requests[0]).toEqual({ lastEventId: null, token: 'cvt_abc' });
    expect(requests[1]?.lastEventId).toBe('m2');
  }, 10_000);

  it('un 404 (token vencido) termina sin reintentar', async () => {
    let calls = 0;
    server.use(
      http.get('/api/v1/store/assistant/conversations/:id/events', () => {
        calls += 1;
        return new HttpResponse(null, { status: 404 });
      }),
    );
    await listenAssistantEvents({ conversationId: 'conv_1', conversationToken: 'x', knownIds: new Set(), signal: new AbortController().signal, onBlocks: () => undefined });
    expect(calls).toBe(1);
  });
});
