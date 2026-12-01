import { newId } from '../shared/ids.js';
import type { Harness, TestTenant } from './harness.js';

/**
 * Apoyos de las pruebas del bot: un negocio con tienda, un canal de WhatsApp conectado, el bot publicado y activo, y clientes que escriben
 * por el webhook de Meta (el mismo camino que en producción). El modelo es el Gemini simulado del banco común.
 */

export interface BotScenario {
  tenant: TestTenant;
  store: Awaited<ReturnType<Harness['newStore']>>;
  /** `phone_number_id` del canal conectado. */
  phoneId: string;
}

type Json = Record<string, unknown>;

/** Configuración publicada de un negocio de prueba (con los textos que las pruebas esperan), más los cambios que pida la prueba. */
export const publishBot = async (h: Harness, tenant: TestTenant, changes: Json = {}): Promise<void> => {
  const current = await h.api(tenant, 'owner', 'GET', '/bot-config');
  const result = await h.api(tenant, 'owner', 'PUT', '/bot-config', {
    ...current.body,
    botName: 'Asistente de Prueba',
    welcomeMessage: '¡Hola! Soy el asistente de la tienda.',
    defaultFallbackMessage: 'No entendí tu mensaje, ¿me lo cuentas de otra forma?',
    maxUnansweredMessages: 2,
    handoffTriggers: ['humano', 'asesor'],
    handoffMessage: 'Te paso con una persona del equipo.',
    outsideHandoffMessage: 'El equipo no está disponible ahora; mientras tanto te ayudo yo.',
    outsideHoursMessage: 'Estamos fuera de horario; te escribimos al abrir.',
    forbiddenTopics: ['politica'],
    shippingPolicy: 'Envío gratis en compras superiores a $150.000.',
    returnPolicy: 'Tienes 5 días para devolver el producto sin uso.',
    ...changes,
  });
  if (result.status !== 200) throw new Error(`No se publicó el bot de prueba: ${result.raw}`);
};

/** Negocio listo: tienda con un producto, WhatsApp conectado, bot publicado y activo, y el modelo simulado «disponible». */
export const newBotScenario = async (h: Harness, changes: Json = {}): Promise<BotScenario> => {
  const tenant = await h.newTenant({ users: true });
  const store = await h.newStore(tenant, { stock: 5, priceCop: 119_000 });
  const phoneId = newId('pn');
  const connected = await h.connectChannel(tenant, { type: 'whatsapp', grant: { externalId: phoneId } });
  if (connected.channelId === null) throw new Error('No se conectó el canal de prueba.');
  await publishBot(h, tenant, changes);
  const status = await h.api(tenant, 'owner', 'PUT', '/bot/status', { status: 'active' });
  if (status.status !== 200) throw new Error(`No se activó el bot: ${status.raw}`);
  h.setBotResponder(true);
  return { tenant, store, phoneId };
};

export interface CustomerMessage {
  text: string;
  /** Teléfono del cliente (por omisión, uno fijo). Cada cliente distinto abre su propia conversación. */
  from?: string;
  name?: string;
}

/** Un cliente escribe por WhatsApp (webhook firmado). Devuelve el documento de la conversación. */
export const customerSays = async (h: Harness, scenario: Pick<BotScenario, 'tenant' | 'phoneId'>, message: CustomerMessage): Promise<Json> => {
  const from = message.from ?? '573157778899';
  h.clock.advanceMinutes(1);
  const result = await h.metaWebhook({
    object: 'whatsapp_business_account',
    entry: [
      {
        id: 'waba_1',
        changes: [
          {
            field: 'messages',
            value: {
              messaging_product: 'whatsapp',
              metadata: { display_phone_number: '573001112233', phone_number_id: scenario.phoneId },
              contacts: [{ profile: { name: message.name ?? 'Ana' }, wa_id: from }],
              messages: [{ id: newId('wamid'), from, timestamp: String(Math.floor(h.clock.now().getTime() / 1000)), type: 'text', text: { body: message.text } }],
            },
          },
        ],
      },
    ],
  });
  if (result.status !== 200) throw new Error(`El webhook respondió ${result.status}`);
  const docs = await h.mongo.db.collection('conversations').find({ tenantId: scenario.tenant.tenantId, contactPhone: { $in: [from, `+${from}`] } }).sort({ createdAt: -1 }).limit(1).toArray();
  const doc = docs[0];
  if (!doc) throw new Error('No se creó la conversación.');
  return Object.fromEntries(Object.entries(doc));
};

/** Mensajes de una conversación leídos por la API del panel, del más antiguo al más nuevo. */
export const messagesOf = async (h: Harness, tenant: TestTenant, conversationId: string): Promise<Json[]> => {
  const page = await h.api(tenant, 'viewer', 'GET', `/conversations/${conversationId}/messages?limit=100`);
  const items = page.body['items'];
  return Array.isArray(items) ? items.map((item) => Object.fromEntries(Object.entries(Object(item)))) : [];
};

/** La conversación como la ve el panel. */
export const conversationView = async (h: Harness, tenant: TestTenant, conversationId: string): Promise<Json> =>
  (await h.api(tenant, 'viewer', 'GET', `/conversations/${conversationId}`)).body;

/** Día de la semana (0 = domingo) y fecha local de Bogotá de un instante. */
export const bogotaDay = (at: Date): { dayOfWeek: number; date: string } => {
  const shifted = new Date(at.getTime() - 5 * 3_600_000);
  return { dayOfWeek: shifted.getUTCDay(), date: shifted.toISOString().slice(0, 10) };
};

/** Horario del equipo que NO incluye el momento actual: solo atiende mañana de 08:00 a 09:00 (hora de Bogotá). */
export const teamOpensTomorrow = (now: Date): Json => ({
  enabled: true,
  timezone: 'America/Bogota',
  schedule: [{ dayOfWeek: (bogotaDay(now).dayOfWeek + 1) % 7, startTime: '08:00', endTime: '09:00' }],
  exceptions: [],
  channels: [],
});
