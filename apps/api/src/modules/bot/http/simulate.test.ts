import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from '../../../testing/harness.js';
import { newBotScenario, type BotScenario } from '../../../testing/botFixtures.js';
import type { SimBotOutput } from '../../../testing/llmSim.js';

type Json = Record<string, unknown>;

const answer = (reply: string, extra: Partial<SimBotOutput> = {}): SimBotOutput => ({ reply, action: 'answer', productIds: [], policies: [], confidence: 90, ...extra });

/** Cuerpo de `simulateBotReply`: la configuración que se está probando, sin guardar. */
const request = (overrides: Json = {}, messages: Json[] = [{ author: 'customer', text: '¿Tienen el producto de prueba?' }]): Json => ({
  draft: {
    botName: 'Asistente en prueba',
    tone: 'cercano',
    language: 'es-CO',
    welcomeMessage: 'Hola desde el borrador.',
    shippingPolicy: 'Envío en 3 días hábiles.',
    returnPolicy: '',
    outsideHoursMessage: 'Fuera de horario (borrador).',
    businessHoursEnabled: false,
    autoHandoffEnabled: true,
    maxUnansweredMessages: 3,
    handoffTriggers: ['humano', 'jefe'],
    handoffMessage: 'Te paso con una persona (borrador).',
    handoffHoursEnabled: false,
    outsideHandoffMessage: 'Sin equipo ahora (borrador).',
    forbiddenTopics: [],
    maxDiscountPercentage: 0,
    ...overrides,
  },
  messages,
  outsideHours: false,
  outsideHandoffHours: false,
});

describe('bot: simulador (simulateBotReply) y sugerencias con IA', { timeout: 240_000 }, () => {
  let h: Harness;
  let s: BotScenario;
  beforeAll(async () => {
    h = await startHarness();
  });
  afterAll(async () => {
    await h.stop();
  });
  beforeEach(async () => {
    h.llm.reset();
    s = await newBotScenario(h);
  });

  const simulate = (body: Json, role: 'owner' | 'admin' | 'agent' | 'viewer' = 'owner') => h.api(s.tenant, role, 'POST', '/bot-config/simulate', body);
  const usage = async (): Promise<number> => Number(Object(Object((await h.api(s.tenant, 'owner', 'GET', '/billing/entitlements')).body)['usage'])['ai_tokens']);
  const count = (collection: string) => h.mongo.db.collection(collection).countDocuments({ tenantId: s.tenant.tenantId });

  describe('simulateBotReply', () => {
    it('responde con la configuración SIN guardar y datos reales de la tienda; no guarda nada, no escribe a clientes y descuenta ai_tokens', async () => {
      const published = (await h.api(s.tenant, 'owner', 'GET', '/bot-config')).body;
      const conversationsBefore = await count('conversations');
      const messagesBefore = await count('messages');
      h.llm.queue.push(answer('Sí, lo tenemos.', { productIds: [s.store.productId], policies: ['shipping'], confidence: 91 }));
      const reply = await simulate(request());
      expect(reply.status).toBe(200);
      expect(String(reply.body['text'])).toContain('Sí, lo tenemos.');
      expect(String(reply.body['text'])).toContain('119.000');
      expect(reply.body).toMatchObject({ handoff: false, deferredHandoff: false });
      expect(reply.body['sources']).toEqual([
        { type: 'product', id: s.store.productId, label: 'Producto de prueba' },
        { type: 'policy', id: 'shipping_policy', label: 'Política de envío' },
      ]);
      // El prompt usa el borrador que se prueba (nombre y política), no lo publicado.
      expect(h.llm.calls[0]?.system).toContain('Asistente en prueba');
      expect(h.llm.calls[0]?.system).toContain('Envío en 3 días hábiles.');
      expect(h.llm.calls[0]?.system).toContain(s.store.productId);
      // Sin efectos: la configuración publicada y el borrador siguen igual; no hay conversaciones ni mensajes nuevos ni envíos a Meta.
      expect((await h.api(s.tenant, 'owner', 'GET', '/bot-config')).body).toEqual(published);
      expect(await count('conversations')).toBe(conversationsBefore);
      expect(await count('messages')).toBe(messagesBefore);
      expect(h.meta.sent).toHaveLength(0);
      expect(await usage()).toBe(500);
    });

    it('prueba las reglas del borrador: palabra de traspaso, traspaso diferido, fuera de horario y tema prohibido, sin llamar al modelo', async () => {
      expect((await simulate(request({}, [{ author: 'customer', text: 'quiero hablar con el jefe' }]))).body).toMatchObject({ text: 'Te paso con una persona (borrador).', handoff: true, deferredHandoff: false, sources: [] });
      const deferred = await simulate({ ...request({ handoffHoursEnabled: true }, [{ author: 'customer', text: 'un humano por favor' }]), outsideHandoffHours: true });
      expect(deferred.body).toMatchObject({ text: 'Sin equipo ahora (borrador).', handoff: false, deferredHandoff: true });
      const closed = await simulate({ ...request({ businessHoursEnabled: true }), outsideHours: true });
      expect(closed.body).toMatchObject({ text: 'Fuera de horario (borrador).', handoff: true });
      expect((await simulate(request({ forbiddenTopics: ['politica'] }, [{ author: 'customer', text: 'hablemos de política' }]))).body).toMatchObject({ handoff: false });
      expect(h.llm.calls).toHaveLength(0);
      expect(await usage()).toBe(0);
    });

    it('las banderas de fuera de horario solo cuentan si el horario está activado en lo que se prueba', async () => {
      h.llm.queue.push(answer('Claro.'));
      const reply = await simulate({ ...request({ businessHoursEnabled: false, handoffHoursEnabled: false }), outsideHours: true, outsideHandoffHours: true });
      expect(reply.body).toMatchObject({ handoff: false, deferredHandoff: false });
      expect(h.llm.calls).toHaveLength(1);
    });

    it('la conversación de prueba cuenta los mensajes sin entender para el traspaso por maxUnansweredMessages', async () => {
      h.llm.queue.push({ reply: '', action: 'unsure', productIds: [], policies: [], confidence: 5 });
      const history = [
        { author: 'customer', text: 'uno' },
        { author: 'bot', text: 'No entendí tu mensaje, ¿me lo cuentas de otra forma?' },
        { author: 'customer', text: 'dos' },
      ];
      const reply = await simulate(request({ maxUnansweredMessages: 2 }, history));
      expect(reply.body).toMatchObject({ handoff: true, text: 'Te paso con una persona (borrador).' });
    });

    it('valida la entrada: el último mensaje debe ser del cliente; el borrador pasa por las mismas reglas de forma que al guardar', async () => {
      expect((await simulate(request({}, [{ author: 'customer', text: 'hola' }, { author: 'bot', text: 'hola' }]))).status).toBe(422);
      expect((await simulate(request({}, [{ author: 'customer', text: '   ' }]))).status).toBe(422);
      const invalid = await simulate(request({ botName: 'x'.repeat(200) }));
      expect(invalid.status).toBe(422);
      expect(JSON.stringify(invalid.body['details'])).toContain('draft.botName');
      expect([400, 422]).toContain((await simulate({ draft: {}, messages: [], outsideHours: false, outsideHandoffHours: false })).status);
    });

    it('solo owner y admin; el negocio sale del token', async () => {
      h.llm.queue.push(answer('Claro.'), answer('Claro.'));
      expect((await simulate(request(), 'admin')).status).toBe(200);
      for (const role of ['agent', 'viewer'] as const) expect((await simulate(request(), role)).status, role).toBe(403);
      expect((await h.call('POST', '/bot-config/simulate', request())).status).toBe(401);
    });

    it('exige la función del plan y respeta el límite ai_tokens (402) sin llamar al modelo', async () => {
      await h.setAiUsage(s.tenant.tenantId, 1_000_000);
      const limited = await simulate(request());
      expect([limited.status, limited.body['code']]).toEqual([402, 'plan_limit_reached']);
      expect(Object(limited.body['details'])).toMatchObject({ metric: 'ai_tokens', planLimit: 1_000_000 });
      await h.mongo.db.collection('subscriptions').updateOne({ tenantId: s.tenant.tenantId }, { $set: { status: 'trialing', trialEndsAt: new Date(h.clock.now().getTime() - 1000) } });
      expect((await simulate(request())).body['code']).toBe('trial_expired');
      expect(h.llm.calls).toHaveLength(0);
    });

    it('responde 502 provider_error cuando el modelo falla y no descuenta nada', async () => {
      h.llm.queue.push({ status: 503 });
      const failed = await simulate(request());
      expect([failed.status, failed.body['code']]).toEqual([502, 'provider_error']);
      expect(await usage()).toBe(0);
      h.llm.queue.push({ raw: 'no es json' }, { raw: 'tampoco' });
      expect((await simulate(request())).status).toBe(502);
    });

    it('limita las pruebas seguidas: 429 con Retry-After', async () => {
      h.llm.fallback = () => answer('Claro.');
      const statuses: number[] = [];
      let last = await simulate(request());
      statuses.push(last.status);
      for (let i = 0; i < 12; i += 1) {
        last = await simulate(request());
        statuses.push(last.status);
      }
      expect(statuses.slice(0, 10).every((status) => status === 200)).toBe(true);
      expect(statuses).toContain(429);
      expect(last.headers['retry-after']).toBeDefined();
    });
  });

  describe('sugerencias de tono y mensajes', () => {
    const suggest = (prompt = 'Un bot cercano para una tienda de ropa', role: 'owner' | 'agent' = 'owner') => h.api(s.tenant, role, 'POST', '/bot-config/suggestions', { prompt });
    const aiOutput = (items: Json[]): { raw: string } => ({ raw: JSON.stringify({ items }) });

    it('con la IA: propuestas del modelo (solo tono y mensajes), cobra ai_tokens y no guarda nada', async () => {
      const before = (await h.api(s.tenant, 'owner', 'GET', '/bot-config/draft')).body;
      h.llm.queue.push(aiOutput([{ title: 'Cálido', description: 'Trato cercano.', values: { tone: 'cercano', welcomeMessage: '¡Hola! ¿Qué buscas hoy?', handoffMessage: 'Te comunico con alguien del equipo.' } }]));
      const response = await suggest();
      expect(response.status).toBe(200);
      expect(response.body['items']).toEqual([
        { id: 'sug_ai_1', title: 'Cálido', description: 'Trato cercano.', values: { tone: 'cercano', welcomeMessage: '¡Hola! ¿Qué buscas hoy?', handoffMessage: 'Te comunico con alguien del equipo.' } },
      ]);
      expect(await usage()).toBe(500);
      expect((await h.api(s.tenant, 'owner', 'GET', '/bot-config/draft')).body).toEqual(before);
      // La descripción de la persona viaja como mensaje, nunca en las instrucciones del sistema.
      expect(h.llm.calls[0]?.system).not.toContain('tienda de ropa');
      expect(h.llm.calls[0]?.messages).toEqual([{ role: 'user', text: 'Un bot cercano para una tienda de ropa' }]);
    });

    it('descarta mensajes con descuentos, precios, plazos o enlaces: la IA no decide políticas', async () => {
      h.llm.queue.push(aiOutput([{ title: 'Con ofertas', description: 'x', values: { welcomeMessage: 'Hoy 30% de descuento en todo', handoffMessage: 'Compra en https://x.example', outsideHoursMessage: 'Cuesta $5.000', outsideHandoffMessage: 'Estamos aquí para ayudarte.' } }]));
      const response = await suggest();
      expect(response.body['items']).toEqual([{ id: 'sug_ai_1', title: 'Con ofertas', description: 'x', values: { outsideHandoffMessage: 'Estamos aquí para ayudarte.' } }]);
    });

    it.each([
      ['el proveedor cae', { status: 503 }],
      ['la salida no cumple el esquema', { raw: JSON.stringify({ items: [] }) }],
      ['la salida no es JSON', { raw: 'hola' }],
      ['solo trae mensajes no aceptables', aiOutput([{ title: 'x', description: 'x', values: { welcomeMessage: '50% de descuento' } }])],
    ])('si %s, cae a las propuestas curadas', async (_label, failure) => {
      h.llm.queue.push(failure);
      const response = await suggest();
      expect(response.status).toBe(200);
      const ids = (response.body['items'] as Json[]).map((item) => String(item['id']));
      expect(ids.length).toBeGreaterThan(0);
      expect(ids.every((id) => !id.startsWith('sug_ai_'))).toBe(true);
    });

    it('respeta el 402: cupo agotado o prueba vencida; agent no puede pedir sugerencias', async () => {
      await h.setAiUsage(s.tenant.tenantId, 1_000_000);
      const limited = await suggest();
      expect([limited.status, limited.body['code']]).toEqual([402, 'plan_limit_reached']);
      expect(h.llm.calls).toHaveLength(0);
      await h.mongo.db.collection('subscriptions').updateOne({ tenantId: s.tenant.tenantId }, { $set: { status: 'trialing', trialEndsAt: new Date(h.clock.now().getTime() - 1000) } });
      expect((await suggest()).body['code']).toBe('trial_expired');
      expect((await suggest('algo', 'agent')).status).toBe(403);
    });
  });
});

describe('bot sin modelo configurado (sin GEMINI_API_KEY)', { timeout: 120_000 }, () => {
  let h: Harness;
  beforeAll(async () => {
    h = await startHarness({ llm: false });
  });
  afterAll(async () => {
    await h.stop();
  });

  it('no se simula: el simulador responde 502, las sugerencias usan las curadas y el bot no atiende', async () => {
    const s = await newBotScenario(h);
    const simulated = await h.api(s.tenant, 'owner', 'POST', '/bot-config/simulate', request());
    expect([simulated.status, simulated.body['code']]).toEqual([502, 'provider_error']);
    const suggestions = await h.api(s.tenant, 'owner', 'POST', '/bot-config/suggestions', { prompt: 'cercano y amable' });
    expect(suggestions.status).toBe(200);
    expect((suggestions.body['items'] as Json[]).every((item) => !String(item['id']).startsWith('sug_ai_'))).toBe(true);
    expect(h.llm.calls).toHaveLength(0);
    const status = await h.api(s.tenant, 'owner', 'GET', '/bot/status');
    expect(status.body).toMatchObject({ status: 'active' });
  });
});
