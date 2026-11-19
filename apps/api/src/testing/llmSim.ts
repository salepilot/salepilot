import { createServer, type Server } from 'node:http';

/** Lo que el simulador recibió en una llamada (cuerpo ya leído). */
export interface LlmSimCall {
  model: string;
  apiKey: string | null;
  system: string;
  messages: Array<{ role: string; text: string }>;
  maxOutputTokens: number | null;
}

/** Salida del bot como la pide el servidor: el simulador la envuelve en la forma de Gemini. */
export interface SimBotOutput {
  reply: string;
  action: 'answer' | 'unsure' | 'handoff' | 'complaint';
  productIds: string[];
  policies: Array<'shipping' | 'returns'>;
  confidence: number;
}

/** Qué responde la siguiente llamada: salida válida, texto crudo (para probar salidas inválidas) o un fallo del proveedor. */
export type SimReply = SimBotOutput | { raw: string } | { status: number } | { blocked: true } | { hangMs: number };

/** Gemini simulado por HTTP local (`generateContent`). Nada sale a la red. */
export interface LlmSim {
  url: string;
  apiKey: string;
  calls: LlmSimCall[];
  /** Tokens que informa cada respuesta (entrada y salida). */
  usage: { input: number; output: number };
  /** Respuestas en cola: cada llamada consume una; con la cola vacía se usa `fallback`. */
  queue: SimReply[];
  fallback: (call: LlmSimCall) => SimReply;
  reset(): void;
  stop(): Promise<void>;
}

const DEFAULT_OUTPUT: SimBotOutput = { reply: 'Claro, con gusto te ayudo.', action: 'answer', productIds: [], policies: [], confidence: 90 };

export const startLlmSim = async (): Promise<LlmSim> => {
  const sim: LlmSim = {
    url: '',
    apiKey: 'gem_test_clave_simulada',
    calls: [],
    usage: { input: 400, output: 100 },
    queue: [],
    fallback: () => DEFAULT_OUTPUT,
    reset: () => {
      sim.calls.length = 0;
      sim.queue.length = 0;
      sim.usage = { input: 400, output: 100 };
      sim.fallback = () => DEFAULT_OUTPUT;
    },
    stop: async () => undefined,
  };

  const server: Server = createServer((request, response) => {
    const chunks: Buffer[] = [];
    request.on('data', (chunk: Buffer) => chunks.push(chunk));
    request.on('end', () => {
      const send = (status: number, body: unknown): void => {
        response.writeHead(status, { 'content-type': 'application/json' });
        response.end(JSON.stringify(body));
      };
      const match = /^\/models\/([^/:]+):generateContent$/.exec(request.url ?? '');
      if (request.method !== 'POST' || match?.[1] === undefined) return send(404, {});
      const key = request.headers['x-goog-api-key'];
      if (key !== sim.apiKey) return send(403, { error: { message: 'API key not valid' } });

      let parsed: unknown;
      try {
        parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
      } catch {
        return send(400, {});
      }
      const body = typeof parsed === 'object' && parsed !== null ? parsed : {};
      const system = readSystem(body);
      const call: LlmSimCall = { model: decodeURIComponent(match[1]), apiKey: typeof key === 'string' ? key : null, system, messages: readMessages(body), maxOutputTokens: readMaxTokens(body) };
      sim.calls.push(call);

      const next = sim.queue.shift() ?? sim.fallback(call);
      if ('status' in next) return send(next.status, { error: { message: 'simulado' } });
      if ('blocked' in next) return send(200, { promptFeedback: { blockReason: 'SAFETY' } });
      if ('hangMs' in next) {
        setTimeout(() => send(200, wrap(JSON.stringify(DEFAULT_OUTPUT), sim.usage)), next.hangMs);
        return;
      }
      return send(200, wrap('raw' in next ? next.raw : JSON.stringify(next), sim.usage));
    });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (address === null || typeof address === 'string') throw new Error('El Gemini simulado no abrió un puerto.');
  sim.url = `http://127.0.0.1:${address.port}`;
  sim.stop = () => new Promise<void>((resolve) => server.close(() => resolve()));
  return sim;
};

const wrap = (text: string, usage: { input: number; output: number }): unknown => ({
  candidates: [{ content: { role: 'model', parts: [{ text }] }, finishReason: 'STOP' }],
  usageMetadata: { promptTokenCount: usage.input, candidatesTokenCount: usage.output, totalTokenCount: usage.input + usage.output },
});

const asRecord = (value: unknown): Record<string, unknown> => (typeof value === 'object' && value !== null && !Array.isArray(value) ? Object.fromEntries(Object.entries(value)) : {});

const textOfParts = (value: unknown): string => {
  const parts = asRecord(value)['parts'];
  return Array.isArray(parts) ? parts.map((part) => String(asRecord(part)['text'] ?? '')).join('') : '';
};

const readSystem = (body: object): string => textOfParts(asRecord(body)['systemInstruction']);

const readMessages = (body: object): Array<{ role: string; text: string }> => {
  const contents = asRecord(body)['contents'];
  return Array.isArray(contents) ? contents.map((entry) => ({ role: String(asRecord(entry)['role'] ?? ''), text: textOfParts(entry) })) : [];
};

const readMaxTokens = (body: object): number | null => {
  const value = asRecord(asRecord(body)['generationConfig'])['maxOutputTokens'];
  return typeof value === 'number' ? value : null;
};
