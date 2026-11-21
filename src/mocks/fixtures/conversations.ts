import type { components } from '@/shared/api';
import { contactsFixture } from './contacts';

/** Conversaciones y mensajes tal como los define el contrato (api/openapi.yaml). */
export type ConversationFixture = components['schemas']['Conversation'];
export type MessageFixture = components['schemas']['Message'];

/** Persona con sesión en los mocks (ver POST /auth/login). */
const CURRENT_AGENT_ID = 'usr_12345';
const STATUSES: ConversationFixture['status'][] = ['bot_active', 'waiting_agent', 'agent_active', 'closed'];
/** Solo los canales que existen en el mock de canales (WhatsApp e Instagram), para que bandeja y Canales coincidan. */
const CHANNELS: ConversationFixture['channel'][] = ['whatsapp', 'instagram'];

/** Conversaciones por día: reparte las 60 en 12 días para que las métricas del dashboard tengan periodo anterior. */
const CONVERSATIONS_PER_DAY = 5;
const MINUTES_PER_DAY = 1440;
/** Minutos hacia atrás de una conversación: el orden por índice se conserva (más reciente primero). */
const ageMinutes = (index: number) => (index % CONVERSATIONS_PER_DAY) * 10 + Math.floor(index / CONVERSATIONS_PER_DAY) * MINUTES_PER_DAY;

/** Preguntas típicas de una juguetería: edad, regalo, stock y envío. */
const QUESTIONS = [
  '¿Este juguete sirve para un niño de 4 años?',
  'Busco un regalo para una niña de 6 años, ¿qué me recomiendan?',
  '¿Tienen disponible el set de bloques de madera?',
  '¿Hacen envíos a Envigado y Sabaneta? ¿Cuánto demora?',
  '¿La pista de carreras trae pilas incluidas?',
  'Quiero cambiar un peluche que me llegó, ¿cómo lo hago?',
] as const;
const REPLIES = [
  'Sí, está recomendado desde los 3 años. ¿Te cuento más detalles?',
  'Con gusto. ¿Cuál es tu presupuesto aproximado?',
  'Sí tenemos unidades disponibles. ¿Te comparto el enlace?',
  'Enviamos a todo el Valle de Aburrá; el plazo lo ves antes de pagar.',
  'Te confirmo con un asesor y te respondo enseguida.',
  'Claro, te explico el proceso de cambio.',
] as const;

/** Fuentes del bot por respuesta (patrón de citas): solo las que citan catálogo o política llevan fuente. */
const REPLY_SOURCES: { sources?: components['schemas']['BotSource'][]; confidence?: number }[] = [
  { sources: [{ type: 'product', id: 'prd_blocks', label: 'Set de bloques de madera' }], confidence: 95 },
  {},
  { sources: [{ type: 'product', id: 'prd_race', label: 'Pista de carreras' }], confidence: 96 },
  { sources: [{ type: 'policy', id: 'shipping', label: 'Política de envíos' }], confidence: 94 },
  {},
  { sources: [{ type: 'policy', id: 'returns', label: 'Política de cambios y devoluciones' }], confidence: 94 },
];

const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60000).toISOString();

const buildMessages = (id: string, index: number): MessageFixture[] => {
  const inbound: MessageFixture = {
    id: `msg_${id}_inbound`,
    conversationId: id,
    direction: 'inbound',
    author: 'customer',
    type: 'text',
    content: QUESTIONS[index % QUESTIONS.length] ?? '',
    deliveryStatus: null,
    createdAt: minutesAgo(ageMinutes(index) + (index % 2 === 0 ? 3 : 5)),
  };
  const replyIndex = index % REPLIES.length;
  const replySource = REPLY_SOURCES[replyIndex];
  const outbound: MessageFixture = {
    id: `msg_${id}_outbound`,
    conversationId: id,
    direction: 'outbound',
    author: 'bot',
    type: 'text',
    content: REPLIES[replyIndex] ?? '',
    deliveryStatus: 'read',
    ...(replySource?.sources?.length ? { sources: replySource.sources, confidence: replySource.confidence ?? null } : {}),
    createdAt: minutesAgo(ageMinutes(index) + (index % 2 === 0 ? 5 : 3)),
  };

  // El último mensaje alterna por bloques de 4: así las conversaciones asignadas a la misma persona
  // (índices 2, 6, 10…) incluyen entrantes pendientes y salientes ya respondidos.
  return Math.floor(index / 4) % 2 === 0 ? [outbound, inbound] : [inbound, outbound];
};

/** PROPUESTA (ajustable): objetivo de primera respuesta del equipo, en minutos. Ver docs/backend/decisiones.md. */
const RESPONSE_TARGET_MINUTES = 15;

const build = () => {
  const messages: Record<string, MessageFixture[]> = {};
  const conversations: ConversationFixture[] = Array.from({ length: 60 }, (_, index) => {
    const id = `conv_${1000 + index}`;
    const contact = contactsFixture[index % contactsFixture.length];
    const status = STATUSES[index % STATUSES.length] ?? 'bot_active';
    const channel = CHANNELS[index % CHANNELS.length] ?? 'whatsapp';
    const list = buildMessages(id, index);
    messages[id] = list;
    const last = list[list.length - 1];
    // Objetivo de primera respuesta (lo calcula el servidor): solo corre cuando una persona debe contestar.
    const awaitsPerson = (status === 'waiting_agent' || status === 'agent_active') && last?.direction === 'inbound';
    const responseDueAt = awaitsPerson && last ? new Date(new Date(last.createdAt).getTime() + RESPONSE_TARGET_MINUTES * 60_000).toISOString() : null;
    // La ventana de 24 h de WhatsApp solo sigue abierta en las conversaciones de hoy (salvo una de cada ocho).
    const windowOpen = index % 8 !== 0 && index < CONVERSATIONS_PER_DAY;
    const windowEnds = channel === 'whatsapp' ? new Date(Date.now() + (windowOpen ? 1 : -1) * 3600000 * 5).toISOString() : null;
    return {
      id,
      contactId: contact?.id ?? 'con_5000',
      contactName: contact?.fullName ?? 'Contacto',
      contactPhone: contact?.phone ?? '',
      channel,
      status,
      assigneeId: status === 'agent_active' ? CURRENT_AGENT_ID : null,
      unreadCount: index % 2 === 0 ? 1 : 0,
      lastMessageAt: last?.createdAt ?? minutesAgo(ageMinutes(index)),
      lastMessagePreview: last?.content ?? '',
      lastMessageDirection: last?.direction ?? 'inbound',
      handoffReason: status === 'waiting_agent' ? 'customer_request' : null,
      // Una conversación activa del bot conserva una solicitud de persona fuera del horario del equipo.
      handoffDeferred: status === 'bot_active' && index === 4,
      callbackAvailable: status === 'bot_active' && index === 4,
      callbackRequestedAt: null,
      callbackPreferredAt: null,
      whatsappWindowEndsAt: windowEnds,
      responseDueAt,
      tags: contact?.tags ?? [],
    };
  });
  return { conversations, messages };
};

const built = build();
export const conversationsFixture: ConversationFixture[] = built.conversations;
export const conversationMessagesFixture: Record<string, MessageFixture[]> = built.messages;
