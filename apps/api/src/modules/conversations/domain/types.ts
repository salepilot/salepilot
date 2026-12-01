import type { components } from '@salepilot/contract';

export type ConversationStatus = 'bot_active' | 'waiting_agent' | 'agent_active' | 'closed';
export type ConversationChannel = 'whatsapp' | 'instagram' | 'messenger' | 'webchat' | 'store_assistant';
export type MessageDirection = 'inbound' | 'outbound';
export type MessageAuthor = 'customer' | 'bot' | 'agent' | 'system';
export type MessageType =
  | 'text'
  | 'image'
  | 'audio'
  | 'video'
  | 'document'
  | 'location'
  | 'interactive_buttons'
  | 'interactive_list'
  | 'template'
  | 'order_event'
  | 'booking_event'
  | 'waitlist_event'
  | 'bot_paused';
/** Por qué una conversación pasó (o quedó pendiente de pasar) a una persona (el mismo catálogo del contrato). */
export type HandoffReason = 'keyword' | 'repeated_failure' | 'complaint' | 'customer_request' | 'outside_hours' | 'bot_paused' | 'ai_unavailable' | 'agent_takeover';
export type DeliveryStatus = 'pending' | 'sent' | 'delivered' | 'read' | 'failed';

/** Una conversación por persona y canal mientras esté abierta; al cerrarla, un mensaje nuevo abre otra. */
export interface ConversationRecord {
  id: string;
  tenantId: string;
  contactId: string;
  /** Copia del contacto para listar sin cruzar colecciones; al suprimir al contacto se anonimiza. */
  contactName: string;
  contactPhone: string;
  searchText: string;
  channel: ConversationChannel;
  /** Canal conectado por el que entró (varios números o páginas del mismo tipo); `null` en webchat y en conversaciones anteriores. */
  channelId: string | null;
  status: ConversationStatus;
  assigneeId: string | null;
  unreadCount: number;
  lastMessageAt: Date;
  lastMessagePreview: string;
  lastMessageDirection: MessageDirection;
  /** Hora del mensaje del cliente que espera respuesta de una persona; `null` si nadie espera. */
  awaitingReplySince: Date | null;
  /** Fin de la ventana de 24 horas de WhatsApp (último mensaje entrante + 24 h). */
  whatsappWindowEndsAt: Date | null;
  tags: string[];
  /** Registro del traspaso (B16): motivo y momento; `null` mientras nunca hubo uno. */
  handoffReason: HandoffReason | null;
  handoffRequestedAt: Date | null;
  /** El cliente pidió una persona fuera del horario del equipo: la conversación sigue con el bot y queda pendiente para cuando abra el equipo. */
  handoffDeferred: boolean;
  /** Al diferir el traspaso, el negocio ofrecía devolución de llamada (`callbackEnabled` publicado en ese momento). */
  callbackOffered: boolean;
  callbackRequestedAt: Date | null;
  callbackPreferredAt: Date | null;
  /** Mensajes seguidos del cliente que el bot no pudo responder (respuesta de respaldo). */
  botUnanswered: number;
  /** Candado del bot: un solo turno a la vez por conversación; se vence solo si el proceso muere. */
  botLockedAt: Date | null;
  /** Mensajes del cliente registrados y hasta cuál leyó el bot: así no se pierde el que llega mientras responde. */
  inboundSeq: number;
  botSeenSeq: number;
  /** Hay algo del cliente que el bot todavía no leyó. */
  botPending: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface MessageRecord {
  id: string;
  tenantId: string;
  conversationId: string;
  direction: MessageDirection;
  author: MessageAuthor;
  type: MessageType;
  content: string;
  mediaUrl: string | null;
  deliveryStatus: DeliveryStatus | null;
  failureCode: string | null;
  /** Id del mensaje en el proveedor; con él un reintento del webhook no duplica nada. */
  providerMessageId: string | null;
  /** Solo en avisos del sistema de la agenda: lo que pasó con la reserva o la lista de espera, calculado por el servidor. */
  bookingEvent?: components['schemas']['MessageBookingEvent'];
  waitlistEvent?: components['schemas']['MessageWaitlistEvent'];
  /** Solo en mensajes del bot: los datos reales de la tienda con que respondió y su confianza (0 a 100). */
  sources?: Array<{ type: 'product' | 'policy'; id: string; label: string }>;
  confidence?: number | null;
  createdAt: Date;
}
