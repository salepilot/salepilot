import { useState, useRef, useEffect } from 'react';
import { useRBAC, useSubscription } from '@/shared/entitlements';
import { PaymentCheckoutModal } from '@/shared/ui';
import { formatTimeBogota } from '@/shared/lib/formatters';
import { leadSchema } from '@/shared/lib/validation';
import { ChatList, type Conversation } from '../components/ChatList';
import { MessageThread } from '../components/MessageThread';
import { NewLeadModal } from '../components/NewLeadModal';

export const Conversations = () => {
  const { checkPermission } = useRBAC();
  const { getUsageMetrics } = useSubscription();
  const metrics = getUsageMetrics();

  const [conversations, setConversations] = useState<Conversation[]>([
    { 
      id: '1', 
      name: 'Ana García', 
      phone: '+57 300 1234567',
      channel: 'WhatsApp', 
      lastMessage: '¿Cuál es el precio del plan Pro?', 
      time: '10:30 AM', 
      status: 'new', 
      stage: 'Interesado',
      messages: [
        { sender: 'client', text: 'Hola, buen día. Necesito información de los bots.', timestamp: '10:28 AM' },
        { sender: 'bot', text: '¡Hola Ana! Con gusto. Nuestros bots de WhatsApp automatizan ventas 24/7.', timestamp: '10:29 AM', status: 'read' },
        { sender: 'client', text: '¿Cuál es el precio del plan Pro?', timestamp: '10:30 AM' }
      ]
    },
    { 
      id: '2', 
      name: 'Juan Pérez', 
      phone: '+57 310 9876543',
      channel: 'WhatsApp', 
      lastMessage: 'Muchas gracias por la asesoría', 
      time: '09:15 AM', 
      status: 'read', 
      stage: 'Cerrado',
      messages: [
        { sender: 'client', text: 'Hola, ¿tienen stock disponible para envío imediato?', timestamp: '09:10 AM' },
        { sender: 'bot', text: '¡Hola Juan! Sí, tenemos stock disponible en bodegas de Bogotá y Medellín.', timestamp: '09:12 AM', status: 'read' },
        { sender: 'client', text: 'Muchas gracias por la asesoría', timestamp: '09:15 AM' }
      ]
    },
    { 
      id: '3', 
      name: 'María Alejandra Torres', 
      phone: '+57 320 5551122',
      channel: 'WhatsApp', 
      lastMessage: 'Quiero agendar una demo con Odoo ERP', 
      time: 'Ayer', 
      status: 'urgent', 
      stage: 'Negociación',
      messages: [
        { sender: 'client', text: 'Quiero agendar una demo con Odoo ERP para mi ferretería.', timestamp: 'Ayer 4:20 PM' },
        { sender: 'bot', text: 'Hola María. Claro que sí, nuestro conector Odoo sincroniza inventarios y pedidos automáticamente.', timestamp: 'Ayer 4:21 PM', status: 'read' }
      ]
    }
  ]);

  const [activeChatId, setActiveChatId] = useState<string | null>('1');
  const [message, setMessage] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [stageFilter, setStageFilter] = useState<string>('todos');
  const [summary, setSummary] = useState<string | null>(null);
  const [showCheckout, setShowCheckout] = useState(false);
  const [showNewLeadModal, setShowNewLeadModal] = useState(false);
  const [newLeadError, setNewLeadError] = useState<string | null>(null);

  const [newLeadForm, setNewLeadForm] = useState<{
    name: string;
    phone: string;
    channel: 'WhatsApp' | 'Instagram' | 'Web';
    notes: string;
  }>({
    name: '',
    phone: '',
    channel: 'WhatsApp',
    notes: '',
  });

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const activeChat = conversations.find(c => c.id === activeChatId) || conversations[0];
  const canReply = checkPermission('reply_chats').allowed;

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeChat?.messages]);

  const getStageVariant = (stage: string): 'success' | 'warning' | 'info' => {
    if (stage === 'Cerrado') return 'success';
    if (stage === 'Interesado' || stage === 'Negociación') return 'info';
    return 'warning';
  };

  const handleSummarize = () => {
    if (!activeChat) return;
    setSummary(`Resumen de IA (WhatsApp): El cliente ${activeChat.name} está en etapa [${activeChat.stage}]. Última consulta: "${activeChat.lastMessage}". Intención de compra alta detectada.`);
  };

  const handleSendMessage = () => {
    if (!canReply) {
      alert('Acceso Restringido: Tu cuenta actual solo tiene permisos de lectura.');
      return;
    }
    if (!message.trim() || !activeChatId) return;

    const currentTime = formatTimeBogota(new Date());
    const updatedConversations = conversations.map(c => {
      if (c.id === activeChatId) {
        return {
          ...c,
          lastMessage: message,
          time: currentTime,
          messages: [
            ...c.messages,
            { sender: 'agent' as const, text: message, timestamp: currentTime, status: 'sent' as const }
          ]
        };
      }
      return c;
    });

    setConversations(updatedConversations);
    setMessage('');
  };

  const handleCreateLead = (e: React.FormEvent) => {
    e.preventDefault();
    setNewLeadError(null);
    const validation = leadSchema.safeParse(newLeadForm);
    if (!validation.success) {
      setNewLeadError(validation.error.issues[0]?.message || 'Error de validación');
      return;
    }

    const newConv: Conversation = {
      id: Date.now().toString(),
      name: newLeadForm.name,
      phone: newLeadForm.phone,
      channel: newLeadForm.channel,
      lastMessage: newLeadForm.notes || 'Nuevo lead creado desde panel',
      time: 'Ahora',
      status: 'new',
      stage: 'Contacto',
      messages: [
        { sender: 'bot', text: `¡Hola ${newLeadForm.name}! Bienvenido a nuestro canal de WhatsApp. ¿Cómo podemos apoyarte hoy?`, timestamp: 'Ahora' }
      ]
    };

    setConversations([newConv, ...conversations]);
    setActiveChatId(newConv.id);
    setShowNewLeadModal(false);
    setNewLeadForm({ name: '', phone: '', channel: 'WhatsApp', notes: '' });
  };

  return (
    <div className="h-[calc(100vh-4rem)] flex flex-col lg:flex-row bg-white rounded-2xl border border-gray-100 shadow-xs overflow-hidden">
      {/* Chat List Sidebar */}
      <ChatList 
        conversations={conversations}
        activeChatId={activeChatId}
        onSelectChat={(id) => { setActiveChatId(id); setSummary(null); }}
        searchTerm={searchTerm}
        onSearchChange={setSearchTerm}
        stageFilter={stageFilter}
        onStageFilterChange={setStageFilter}
        onNewLeadClick={() => setShowNewLeadModal(true)}
        getStageVariant={getStageVariant}
      />

      {/* Active Message Thread */}
      {activeChat ? (
        <MessageThread 
          activeChat={activeChat}
          messagesEndRef={messagesEndRef}
          message={message}
          onMessageChange={setMessage}
          onSendMessage={handleSendMessage}
          canReply={canReply}
          summary={summary}
          onSummarize={handleSummarize}
          onShowCheckout={() => setShowCheckout(true)}
        />
      ) : (
        <div className="flex-1 flex items-center justify-center bg-gray-50 text-gray-400 text-sm">
          Selecciona una conversación para comenzar
        </div>
      )}

      {/* New Lead Modal */}
      <NewLeadModal 
        isOpen={showNewLeadModal}
        onClose={() => setShowNewLeadModal(false)}
        form={newLeadForm}
        onFormChange={setNewLeadForm}
        onSubmit={handleCreateLead}
        error={newLeadError}
      />

      <PaymentCheckoutModal 
        isOpen={showCheckout}
        onClose={() => setShowCheckout(false)}
        targetPlan={metrics.leads.canUpgrade ? 'pro' : 'business'}
      />
    </div>
  );
};
