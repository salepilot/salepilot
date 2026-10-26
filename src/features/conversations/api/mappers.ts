import type { Conversation, Message } from '@/shared/api';

export interface MessageViewModel {
  id: string;
  conversationId: string;
  sender: 'customer' | 'agent' | 'bot';
  senderName: string;
  text: string;
  createdAt: Date;
  status?: 'sending' | 'sent' | 'delivered' | 'read' | 'failed' | undefined;
  type?: 'text' | 'image' | 'audio' | 'video' | 'location' | 'interactive' | undefined;
  mediaUrl?: string | undefined;
  metadata?: any;
}

export interface ConversationViewModel {
  id: string;
  contactId: string;
  contactName: string;
  contactPhone: string;
  channel: 'whatsapp' | 'instagram' | 'messenger' | 'web_chat';
  status: 'open' | 'pending' | 'closed';
  unreadCount?: number | undefined;
  assigneeId?: string | undefined;
  assigneeName?: string | undefined;
  lastMessage?: {
    text: string;
    sender: 'customer' | 'agent' | 'bot';
    createdAt: Date;
  } | undefined;
  createdAt: Date;
  updatedAt: Date;
}

export const mapMessageDtoToViewModel = (dto: Message): MessageViewModel => {
  const d = dto as any;
  const authorMap: Record<string, MessageViewModel['sender']> = {
    customer: 'customer',
    agent: 'agent',
    bot: 'bot',
    system: 'bot',
  };

  return {
    id: dto.id,
    conversationId: dto.conversationId,
    sender: authorMap[d.author as string] || 'customer',
    senderName: d.senderName || d.author || 'Desconocido',
    text: d.text || d.content || '',
    createdAt: new Date(dto.createdAt),
    status: d.status,
    type: d.type || 'text',
    mediaUrl: d.mediaUrl,
    metadata: d.metadata,
  };
};

export const mapConversationDtoToViewModel = (dto: Conversation): ConversationViewModel => {
  const d = dto as any;
  const statusMap: Record<string, ConversationViewModel['status']> = {
    closed: 'closed',
    bot_active: 'open',
    waiting_agent: 'pending',
    agent_active: 'open',
  };

  const channelMap: Record<string, ConversationViewModel['channel']> = {
    whatsapp: 'whatsapp',
    instagram: 'instagram',
    messenger: 'messenger',
    webchat: 'web_chat',
    web_chat: 'web_chat',
    store_assistant: 'web_chat',
  };

  return {
    id: dto.id,
    contactId: d.contactId || '',
    contactName: d.contactName || 'Desconocido',
    contactPhone: d.contactPhone || '',
    channel: channelMap[d.channel as string] || 'whatsapp',
    status: statusMap[d.status as string] || 'open',
    ...(d.unreadCount !== undefined ? { unreadCount: d.unreadCount } : {}),
    ...(d.assigneeId ? { assigneeId: d.assigneeId } : {}),
    ...(d.assigneeName ? { assigneeName: d.assigneeName } : {}),
    ...(d.lastMessageAt
      ? {
          lastMessage: {
            text: d.lastMessageText || 'Mensaje...',
            sender: 'customer',
            createdAt: new Date(d.lastMessageAt),
          },
        }
      : {}),
    createdAt: new Date(d.createdAt || Date.now()),
    updatedAt: new Date(d.updatedAt || Date.now()),
  };
};
