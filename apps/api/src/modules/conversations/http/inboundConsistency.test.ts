import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from '../../../testing/harness.js';
import { customerSays, newBotScenario, type BotScenario } from '../../../testing/botFixtures.js';
import { newId } from '../../../shared/ids.js';

describe('mensajes entrantes: ninguno se pierde ni se aplica dos veces', { timeout: 240_000 }, () => {
  let h: Harness;
  beforeAll(async () => {
    h = await startHarness();
  });
  afterAll(async () => {
    await h.stop();
  });
  beforeEach(() => {
    h.llm.reset();
    h.meta.reset();
    h.setBotResponder(true);
  });

  const send = (s: BotScenario, input: { id: string; from: string; text: string; at: Date }) =>
    h.metaWebhook({
      object: 'whatsapp_business_account',
      entry: [
        {
          id: 'waba_1',
          changes: [
            {
              field: 'messages',
              value: {
                messaging_product: 'whatsapp',
                metadata: { display_phone_number: '573001112233', phone_number_id: s.phoneId },
                contacts: [{ profile: { name: 'Ana' }, wa_id: input.from }],
                messages: [{ id: input.id, from: input.from, timestamp: String(Math.floor(input.at.getTime() / 1000)), type: 'text', text: { body: input.text } }],
              },
            },
          ],
        },
      ],
    });
  const conversationsOf = (s: BotScenario) => h.mongo.db.collection('conversations').find({ tenantId: s.tenant.tenantId }).toArray();
  const messagesFrom = (s: BotScenario, author: string) => h.mongo.db.collection('messages').find({ tenantId: s.tenant.tenantId, author }).toArray();

  it('el mensaje que llega mientras el bot piensa se responde en la vuelta siguiente', async () => {
    const s = await newBotScenario(h);
    // La primera respuesta tarda lo bastante para que entre otro mensaje, sin pasar el tiempo límite del modelo.
    h.llm.queue.push({ hangMs: 500 },{ reply: 'También tenemos gorras.', action: 'answer', productIds: [], policies: [], confidence: 90 });
    await customerSays(h, s, { text: 'Hola, quiero camisetas', from: '573100000101' });
    const turn = h.flushBot();
    while (h.llm.calls.length === 0) await new Promise((resolve) => setTimeout(resolve, 20));

    await customerSays(h, s, { text: '¿y gorras?', from: '573100000101' });
    await turn;
    await h.flushBot();

    expect(h.llm.calls).toHaveLength(2);
    expect(h.llm.calls[1]?.messages.at(-1)?.text).toContain('gorras');
    expect(await messagesFrom(s, 'bot')).toHaveLength(2);
  });

  it('si los efectos de un mensaje quedaron a medias, el reintento del proveedor los completa una sola vez', async () => {
    const s = await newBotScenario(h);
    h.setBotResponder(false);
    const input = { id: newId('wamid'), from: '573100000102', text: 'Hola, una duda', at: h.clock.now() };
    await send(s, input);
    // Como si el proceso se hubiera caído después de guardar el mensaje y antes de actualizar la conversación.
    await h.mongo.db.collection('conversations').updateMany({ tenantId: s.tenant.tenantId }, { $set: { appliedMessageIds: [], unreadCount: 0, inboundSeq: 0 } });

    await send(s, input);
    await send(s, input);

    expect(await conversationsOf(s)).toMatchObject([{ unreadCount: 1, inboundSeq: 1 }]);
    expect(await messagesFrom(s, 'customer')).toHaveLength(1);
  });

  it('dos primeros mensajes simultáneos quedan en una sola conversación', async () => {
    const s = await newBotScenario(h);
    h.setBotResponder(false);
    const from = '573100000103';

    await Promise.all(['uno', 'dos', 'tres'].map((text) => send(s, { id: newId('wamid'), from, text, at: h.clock.now() })));

    expect(await conversationsOf(s)).toHaveLength(1);
    expect(await messagesFrom(s, 'customer')).toHaveLength(3);
    expect(await conversationsOf(s)).toMatchObject([{ unreadCount: 3 }]);
  });

  it('un mensaje que llega tarde cuenta como pendiente sin retroceder la bandeja ni la ventana de respuesta', async () => {
    const s = await newBotScenario(h);
    h.setBotResponder(false);
    const from = '573100000104';
    await send(s, { id: newId('wamid'), from, text: '$el último', at: h.clock.now() });
    const [before] = await conversationsOf(s);

    await send(s, { id: newId('wamid'), from, text: 'uno de ayer', at: new Date(h.clock.now().getTime() - 20 * 3_600_000) });

    const [after] = await conversationsOf(s);
    expect(after).toMatchObject({ unreadCount: 2, lastMessagePreview: '$el último' });
    expect(after?.['lastMessageAt']).toEqual(before?.['lastMessageAt']);
    expect(after?.['whatsappWindowEndsAt']).toEqual(before?.['whatsappWindowEndsAt']);
  });
});
