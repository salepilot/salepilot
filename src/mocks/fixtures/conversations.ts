// @ts-nocheck
import type { Conversation, Message } from '@/shared/api';
import { mockContacts } from './contacts';

const sampleMessages = [
  { sender: 'customer', text: '¡Hola! ¿Tienen envíos contra entrega a Medellín?' },
  { sender: 'bot', text: '¡Hola! Sí, contamos con pago contra entrega en Medellín y todo el Valle de Aburrá.' },
  { sender: 'customer', text: 'Excelente, ¿cuánto tarda en llegar si pido hoy?' },
  { sender: 'agent', text: 'Hola, te habla Mateo. Si pides antes de las 2:00 PM, te llega hoy mismo en la tarde.' },
  { sender: 'customer', text: 'Perfecto, quiero pedir el bolso de mano en color café.' },
  { sender: 'agent', text: 'Con gusto, te comparto el enlace directo con descuento especial para que completes tu pedido.' },
];

export const mockMessagesByConversation: Record<string, Message[]> = {};

export const mockConversations: Conversation[] = Array.from({ length: 60 }).map((_, index) => {
  const id = `conv-${index + 1}`;
  const contact = mockContacts[index % mockContacts.length]!;
  const channels = ['whatsapp', 'instagram', 'web_chat', 'messenger'] as const;
  const channel = channels[index % channels.length]!;

  const statuses = ['open', 'pending', 'closed'] as const;
  const status = statuses[index % statuses.length]!;

  const assignees = [
    { id: 'user-3', name: 'Mateo Giraldo' },
    { id: 'user-4', name: 'Sofía Morales' },
    { id: 'bot', name: 'Bot Asesor IA' },
    undefined,
  ];
  const assignee = status === 'closed' ? undefined : assignees[index % assignees.length];

  const daysAgo = Math.floor(index / 2);
  const updatedAt = new Date(Date.now() - (daysAgo * 3600 * 1000 * 12 + (index % 60) * 60 * 1000)).toISOString();
  const createdAt = new Date(Date.now() - ((daysAgo + 5) * 24 * 3600 * 1000)).toISOString();

  const msgCount = 3 + (index % 4);
  const messages: Message[] = [];
  for (let m = 0; m < msgCount; m++) {
    const template = sampleMessages[m % sampleMessages.length]!;
    const msgTime = new Date(new Date(createdAt).getTime() + m * 15 * 60 * 1000).toISOString();
    messages.push({
      id: `msg-${id}-${m + 1}`,
      conversationId: id,
      sender: template.sender as 'customer' | 'agent' | 'bot',
      senderName: template.sender === 'customer' ? contact.name : (template.sender === 'bot' ? 'SalePilot Bot' : 'Mateo Giraldo'),
      text: template.text,
      createdAt: msgTime,
      status: 'read',
    });
  }

  mockMessagesByConversation[id] = messages;
  const lastMsg = messages[messages.length - 1]!;

  return {
    id,
    contactId: contact.id,
    contactName: contact.name,
    contactPhone: contact.phone,
    channel,
    status,
    unreadCount: index % 5 === 0 ? 2 : 0,
    assigneeId: assignee?.id,
    assigneeName: assignee?.name,
    lastMessage: {
      text: lastMsg.text,
      sender: lastMsg.sender,
      createdAt: lastMsg.createdAt,
    },
    createdAt,
    updatedAt,
  };
});
