import type { ConversationRecord, ConversationStatus } from './types.js';

/** PROPUESTA (ajustable): objetivo de primera respuesta de una persona del equipo (decisión del 2026-11-07). */
export const RESPONSE_TARGET_MINUTES = 15;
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
