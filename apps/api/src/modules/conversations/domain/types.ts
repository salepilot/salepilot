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
  | 'waitlist_event';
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
  createdAt: Date;
}
