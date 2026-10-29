export interface MessageFixture {
  id: string;
  conversationId: string;
  sender: 'client' | 'bot' | 'agent';
  author: 'client' | 'bot' | 'agent';
  text: string;
  timestamp: string;
  createdAt: string;
}

export interface ConversationFixture {
  id: string;
  contactId: string;
  contactName: string;
  channel: 'whatsapp' | 'instagram';
  status: 'bot_active' | 'waiting_agent' | 'agent_active' | 'closed';
  assignee?: string;
  assigneeId?: string;
  unreadCount: number;
  lastMessageAt: string;
  lastActivityAt: string;
  messages: MessageFixture[];
}

export const conversationsFixture: ConversationFixture[] = Array.from({ length: 60 }, (_, index) => {
  const id = `conv_${1000 + index}`;
  const contactId = `con_${5000 + (index % 40)}`;
  const statuses: Array<'bot_active' | 'waiting_agent' | 'agent_active' | 'closed'> = [
    'bot_active',
    'waiting_agent',
    'agent_active',
    'closed',
  ];
  const status = statuses[index % statuses.length] ?? 'bot_active';
  const now = Date.now();
  const time1 = new Date(now - index * 600000 - 300000).toISOString();
  const time2 = new Date(now - index * 600000 - 150000).toISOString();
  const lastTime = new Date(now - index * 600000).toISOString();

  const messages: MessageFixture[] = [
    {
      id: `msg_${id}_1`,
      conversationId: id,
      sender: 'client',
      author: 'client',
      text: 'Hola, ¿tienen disponibilidad de este producto en color negro?',
      timestamp: time1,
      createdAt: time1,
    },
    {
      id: `msg_${id}_2`,
      conversationId: id,
      sender: 'bot',
      author: 'bot',
      text: '¡Hola! Sí, tenemos stock disponible para envío inmediato en Medellín y todo el país.',
      timestamp: time2,
      createdAt: time2,
    },
  ];

  return {
    id,
    contactId,
    contactName: `Cliente ${index + 1}`,
    channel: index % 2 === 0 ? 'whatsapp' : 'instagram',
    status,
    assignee: status === 'agent_active' ? 'usr_12345' : undefined,
    assigneeId: status === 'agent_active' ? 'usr_12345' : undefined,
    unreadCount: index % 2 === 0 ? 1 : 0,
    lastMessageAt: lastTime,
    lastActivityAt: lastTime,
    messages,
  };
});
