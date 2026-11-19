import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { LlmError, type LlmRequest } from '../../shared/llm/llmPort.js';
import { startLlmSim, type LlmSim } from '../../testing/llmSim.js';
import { createFetchHttpClient } from '../http/fetchHttpClient.js';
import { createGeminiAdapter, createUnconfiguredLlm } from './geminiAdapter.js';

const request: LlmRequest = { system: 'Eres un bot.', messages: [{ role: 'user', text: 'hola' }], maxOutputTokens: 321, temperature: 0.3 };
const reply = { reply: 'Hola', action: 'answer' as const, productIds: [], policies: [], confidence: 90 };

describe('adaptador de Gemini (contra el simulado por HTTP local)', () => {
  let sim: LlmSim;
  beforeAll(async () => {
    sim = await startLlmSim();
  });
  afterAll(async () => {
    await sim.stop();
  });
  beforeEach(() => {
    sim.reset();
  });

  const adapter = (overrides: { apiKey?: string; timeoutMs?: number; retries?: number; baseUrl?: string } = {}) =>
    createGeminiAdapter({
      apiKey: overrides.apiKey ?? sim.apiKey,
      baseUrl: overrides.baseUrl ?? sim.url,
      model: 'gemini-prueba',
      timeoutMs: overrides.timeoutMs ?? 2000,
      retries: overrides.retries ?? 0,
      http: createFetchHttpClient({ provider: 'Gemini', defaultTimeoutMs: 2000, defaultRetries: 0 }),
    });

  it('envía el sistema, los mensajes y el tope de salida; la llave viaja en la cabecera; informa los tokens', async () => {
    sim.queue.push(reply);
    const result = await adapter().generate(request);
    expect(JSON.parse(result.text)).toEqual(reply);
    expect(result).toMatchObject({ inputTokens: 400, outputTokens: 100, totalTokens: 500 });
    expect(sim.calls[0]).toMatchObject({ model: 'gemini-prueba', apiKey: sim.apiKey, system: 'Eres un bot.', maxOutputTokens: 321, messages: [{ role: 'user', text: 'hola' }] });
  });

  it('la llave no viaja en la dirección ni se filtra en el error', async () => {
    const wrong = adapter({ apiKey: 'llave-equivocada-secreta' });
    const error = await wrong.generate(request).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(LlmError);
    expect(String(error)).not.toContain('llave-equivocada-secreta');
    expect((error as LlmError).kind).toBe('provider_error');
  });

  it.each([
    ['503 del proveedor', { status: 503 }, 'provider_error'],
    ['429 del proveedor', { status: 429 }, 'provider_error'],
    ['bloqueo de seguridad', { blocked: true as const }, 'blocked'],
    ['respuesta vacía', { raw: '' }, 'invalid_response'],
  ])('mapea %s a %s', async (_label, failure, kind) => {
    sim.queue.push(failure);
    await expect(adapter().generate(request)).rejects.toMatchObject({ kind });
  });

  it('un proveedor que no responde a tiempo termina en timeout', async () => {
    sim.queue.push({ hangMs: 1500 });
    await expect(adapter({ timeoutMs: 300 }).generate(request)).rejects.toMatchObject({ kind: 'timeout' });
  });

  it('sin servidor al otro lado, falla como proveedor y no se cuelga', async () => {
    await expect(adapter({ baseUrl: 'http://127.0.0.1:1' }).generate(request)).rejects.toMatchObject({ kind: 'provider_error' });
  });

  it('acota la entrada: sin mensajes o con demasiado texto ni siquiera sale a la red', async () => {
    await expect(adapter().generate({ ...request, messages: [] })).rejects.toBeInstanceOf(LlmError);
    await expect(adapter().generate({ ...request, system: 'x'.repeat(30_000) })).rejects.toBeInstanceOf(LlmError);
    expect(sim.calls).toHaveLength(0);
  });

  it('con reintentos, un 503 pasajero se recupera (generar texto no tiene efectos)', async () => {
    sim.queue.push({ status: 503 }, reply);
    const flaky = createGeminiAdapter({
      apiKey: sim.apiKey,
      baseUrl: sim.url,
      model: 'gemini-prueba',
      timeoutMs: 2000,
      retries: 1,
      http: createFetchHttpClient({ provider: 'Gemini', defaultTimeoutMs: 2000, defaultRetries: 0, sleep: async () => undefined }),
    });
    const result = await flaky.generate(request);
    expect(JSON.parse(result.text)).toEqual(reply);
    expect(sim.calls).toHaveLength(2);
  });

  it('sin GEMINI_API_KEY no está disponible, no sale a la red y responde unavailable', async () => {
    const off = createUnconfiguredLlm();
    expect(off.available()).toBe(false);
    await expect(off.generate(request)).rejects.toMatchObject({ kind: 'unavailable' });
    expect(adapter().available()).toBe(true);
    expect(sim.calls).toHaveLength(0);
  });
});
