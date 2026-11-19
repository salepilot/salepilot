import type { ConversationRecord, ConversationStatus, HandoffReason } from './types.js';

/** PROPUESTA (ajustable): objetivo de primera respuesta de una persona del equipo (decisión del 2026-11-07). */
export const RESPONSE_TARGET_MINUTES = 15;
/** PROPUESTA (ajustable): un turno del bot que no termina en este tiempo se considera caído y otro puede tomar la conversación. */
export const BOT_LOCK_SECONDS = 90;
/** PROPUESTA (ajustable): el trabajo de recuperación retoma un mensaje del cliente que el bot no respondió en este tiempo (turno cortado por un reinicio). */
export const BOT_RECOVER_AFTER_MINUTES = 3;
/** PROPUESTA (ajustable): conversaciones que retoma cada corrida del trabajo. */
export const BOT_RECOVER_BATCH = 50;
/** PROPUESTA (ajustable): una devolución de llamada se agenda hasta con 14 días de anticipación. */
export const CALLBACK_MAX_DAYS_AHEAD = 14;
export const CALLBACK_NOTES_MAX = 500;
/** Ventana de atención de WhatsApp tras el último mensaje del cliente. */
export const WHATSAPP_WINDOW_HOURS = 24;
export const MESSAGE_TEXT_MAX = 4096;
export const PREVIEW_MAX = 120;

/** PROPUESTA (ajustable): un pedido se ata a la conversación abierta de su contacto si hubo actividad en estos días. */
export const ORDER_ORIGIN_WINDOW_DAYS = 7;
/** Duración de la dirección temporal con la que el panel ve un adjunto (como la del RUT). */
export const MEDIA_URL_SECONDS = 300;
/** Decisión 18: los mensajes se conservan 90 días; sus archivos, el mismo plazo. */
export const MEDIA_RETENTION_DAYS = 90;
/** Carpeta privada de los adjuntos entrantes: `{tenantId}/media/`. */
export const MEDIA_FOLDER = 'media';

export const OPEN_STATUSES: readonly ConversationStatus[] = ['bot_active', 'waiting_agent', 'agent_active'];

export const previewOf = (text: string): string => {
  const flat = text.replace(/\s+/g, ' ').trim();
  return flat.length <= PREVIEW_MAX ? flat : `${flat.slice(0, PREVIEW_MAX - 1)}…`;
};

export const windowEndsAt = (channel: ConversationRecord['channel'], lastInboundAt: Date): Date | null =>
  channel === 'whatsapp' ? new Date(lastInboundAt.getTime() + WHATSAPP_WINDOW_HOURS * 3_600_000) : null;

/** Límite de respuesta: solo si una persona debe responder (el bot y las cerradas no cuentan). */
export const responseDueAt = (conversation: ConversationRecord): Date | null =>
  conversation.awaitingReplySince !== null && (conversation.status === 'waiting_agent' || conversation.status === 'agent_active')
    ? new Date(conversation.awaitingReplySince.getTime() + RESPONSE_TARGET_MINUTES * 60_000)
    : null;

/** Motivos que el panel ya conoce (el cliente o el bot pidieron una persona). Los demás viajan como `handoffOrigin`. */
export const requestedReasonOf = (reason: HandoffReason | null): 'keyword' | 'repeated_failure' | 'complaint' | 'customer_request' | null =>
  reason === 'keyword' || reason === 'repeated_failure' || reason === 'complaint' || reason === 'customer_request' ? reason : null;

/** Traspasos sin petición del cliente: fuera del horario del bot, bot en pausa, IA no disponible o una persona que tomó la conversación. */
export const originReasonOf = (reason: HandoffReason | null): 'outside_hours' | 'bot_paused' | 'ai_unavailable' | 'agent_takeover' | null =>
  reason === 'outside_hours' || reason === 'bot_paused' || reason === 'ai_unavailable' || reason === 'agent_takeover' ? reason : null;
