import type { components } from '@/shared/api';

type ConversationDto = components['schemas']['Conversation'];
type MessageDto = components['schemas']['Message'];

export type MessageDeliveryStatus = 'sending' | 'sent' | 'delivered' | 'read' | 'failed';

export interface MessageViewModel {
  id: string;
  conversationId: string;
  author: MessageDto['author'];
  type: MessageDto['type'];
  text: string;
  mediaUrl: string | null;
  /** Datos del aviso de sistema de un pedido; solo en mensajes `order_event`. */
  orderEvent?: components['schemas']['MessageOrderEvent'] | null | undefined;
  /** Datos del aviso de sistema de una reserva; solo en mensajes `booking_event`. */
  bookingEvent?: components['schemas']['MessageBookingEvent'] | null | undefined;
  /** Datos del aviso de sistema de la lista de espera; solo en mensajes `waitlist_event`. */
  waitlistEvent?: components['schemas']['MessageWaitlistEvent'] | null | undefined;
  /** Fuentes reales de la tienda usadas por el bot; solo en mensajes `author: bot`. */
  sources: components['schemas']['BotSource'][];
  /** Confianza 0–100 de la respuesta del bot; `null` si el servidor no la envía. */
  confidence: number | null;
  /** Solo mensajes salientes traen estado; `sending` es local (aún sin respuesta del servidor). */
  status: MessageDeliveryStatus | null;
  createdAt: Date;
}

export interface ConversationViewModel {
  id: string;
  contactId: string;
  contactName: string;
  contactPhone: string;
  channel: ConversationDto['channel'];
  status: ConversationDto['status'];
  assigneeId: string | null;
  unreadCount: number;
  lastMessagePreview: string;
  lastMessageDirection: ConversationDto['lastMessageDirection'];
  lastMessageAt: Date;
  handoffReason: ConversationDto['handoffReason'] | null;
  /** Pidió una persona fuera del horario del equipo: sigue con el bot y queda pendiente para el equipo. */
  handoffDeferred: boolean;
  /** El bot ofrece agendar una devolución de llamada para este traspaso diferido. */
  callbackAvailable: boolean;
  /** Momento en que se agendó la devolución; `null` si no se ha solicitado. */
  callbackRequestedAt: Date | null;
  /** Fecha y hora preferida para la llamada; `null` si no se ha solicitado. */
  callbackPreferredAt: Date | null;
  /** Fin de la ventana de 24 h de WhatsApp; lo calcula el servidor, no el reloj del navegador. */
  whatsappWindowEndsAt: Date | null;
  /** Límite para que el equipo responda el último mensaje del cliente; lo calcula el servidor. `null` si no hay respuesta pendiente de una persona. */
  responseDueAt: Date | null;
  tags: string[];
}

const mapDeliveryStatus = (status: MessageDto['deliveryStatus']): MessageDeliveryStatus | null => {
  if (!status) return null;
  return status === 'pending' ? 'sending' : status;
};

export const mapMessageDtoToViewModel = (dto: MessageDto): MessageViewModel => ({
  id: dto.id,
  conversationId: dto.conversationId,
  author: dto.author,
  type: dto.type,
  text: dto.content,
  mediaUrl: dto.mediaUrl ?? null,
  orderEvent: dto.orderEvent ?? null,
  bookingEvent: dto.bookingEvent ?? null,
  waitlistEvent: dto.waitlistEvent ?? null,
  sources: dto.sources ?? [],
  confidence: dto.confidence ?? null,
  status: mapDeliveryStatus(dto.deliveryStatus),
  createdAt: new Date(dto.createdAt),
});

export const mapConversationDtoToViewModel = (dto: ConversationDto): ConversationViewModel => ({
  id: dto.id,
  contactId: dto.contactId,
  contactName: dto.contactName,
  contactPhone: dto.contactPhone,
  channel: dto.channel,
  status: dto.status,
  assigneeId: dto.assigneeId ?? null,
  unreadCount: dto.unreadCount,
  lastMessagePreview: dto.lastMessagePreview,
  lastMessageDirection: dto.lastMessageDirection,
  lastMessageAt: new Date(dto.lastMessageAt),
  handoffReason: dto.handoffReason ?? null,
  handoffDeferred: dto.handoffDeferred ?? false,
  callbackAvailable: dto.callbackAvailable ?? false,
  callbackRequestedAt: dto.callbackRequestedAt ? new Date(dto.callbackRequestedAt) : null,
  callbackPreferredAt: dto.callbackPreferredAt ? new Date(dto.callbackPreferredAt) : null,
  whatsappWindowEndsAt: dto.whatsappWindowEndsAt ? new Date(dto.whatsappWindowEndsAt) : null,
  responseDueAt: dto.responseDueAt ? new Date(dto.responseDueAt) : null,
  tags: dto.tags,
});
