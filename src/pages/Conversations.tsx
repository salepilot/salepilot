import { useState } from 'react';
import { QuickActions } from '../components/QuickActions';
import { VoiceInputButton } from '../components/VoiceInputButton';
import { AISummaryButton } from '../components/AISummaryButton';
import { ArrowLeft, Send, Lock } from 'lucide-react';
import { Button, Badge } from '../components/ui';
import { useRBAC } from '../hooks/useRBAC';
import { useSubscription } from '../context/SubscriptionContext';
import { PlanUsageCounter } from '../components/PlanUsageCounter';
import { PaymentCheckoutModal } from '../components/PaymentCheckoutModal';

export const Conversations = () => {
  const { role, checkPermission } = useRBAC();
  const [conversations] = useState([
    { 
      id: '1', 
      name: 'Ana García', 
      channel: 'WhatsApp', 
      lastMessage: '¿Cuál es el precio del plan Pro?', 
      time: '10:30 AM', 
      status: 'new', 
      stage: 'Interesado',
      messages: [
        { sender: 'client', text: 'Hola, buen día.' },
        { sender: 'bot', text: '¡Hola! ¿En qué podemos ayudarte hoy?' },
        { sender: 'client', text: '¿Cuál es el precio del plan Pro?' }
      ]
    },
    { 
      id: '2', 
      name: 'Juan Pérez', 
      channel: 'Instagram', 
      lastMessage: 'Gracias por la info', 
      time: '09:15 AM', 
      status: 'read', 
      stage: 'Cerrado',
      messages: [
        { sender: 'client', text: 'Hola, ¿tienen stock?' },
        { sender: 'bot', text: '¡Hola Juan! Sí, tenemos stock disponible.' },
        { sender: 'client', text: 'Gracias por la info' }
      ]
    },
  ]);

  const [activeChatId, setActiveChatId] = useState<string | null>('1');
  const [message, setMessage] = useState('');
  const [summary, setSummary] = useState<string | null>(null);

  const activeChat = conversations.find(c => c.id === activeChatId) || conversations[0];
  const canReply = checkPermission('reply_chats').allowed;
  const { getUsageMetrics } = useSubscription();
  const metrics = getUsageMetrics();
  const [showCheckout, setShowCheckout] = useState(false);

  const getStageVariant = (stage: string): 'success' | 'warning' | 'info' => {
    if (stage === 'Cerrado') return 'success';
    if (stage === 'Interesado') return 'info';
    return 'warning';
  };

  const handleSummarize = () => {
      setSummary(`Resumen para ${activeChat.name}: El cliente consultó sobre ${activeChat.lastMessage}. Etapa actual: ${activeChat.stage}.`);
  };

  const handleSendMessage = () => {
    if (!canReply) {
      alert('Acceso Restringido: Tu cuenta actual solo tiene permisos de lectura.');
      return;
    }
    if (!message.trim()) return;
    activeChat.messages.push({ sender: 'bot', text: message });
    setMessage('');
  };

  return (
    <div className="h-[calc(100vh-6rem)] flex flex-col md:flex-row gap-4 pb-20 md:pb-0">
      {/* Sidebar / List of Conversations (Hidden on mobile when chat is active) */}
      <div className={`w-full md:w-80 bg-white rounded-2xl shadow-sm border border-gray-100 flex flex-col overflow-hidden ${activeChatId && 'hidden md:flex'}`}>
        <div className="p-4 border-b border-gray-100 flex justify-between items-center">
          <div>
            <h1 className="text-xl font-bold">Conversaciones</h1>
            <p className="text-xs text-gray-500">Chats de WhatsApp e Instagram</p>
          </div>
          {role === 'viewer' && (
            <Badge variant="warning" className="text-[10px]">Lectura</Badge>
          )}
        </div>
        <div className="p-2 border-b border-gray-50">
          <input type="text" placeholder="Buscar chat..." className="w-full p-2.5 text-sm rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-primary" />
        </div>
        <div className="p-2 border-b border-gray-100">
          <PlanUsageCounter
            metric={metrics.leads}
            compact={true}
            onUpgrade={() => setShowCheckout(true)}
          />
        </div>
        <PaymentCheckoutModal
          isOpen={showCheckout}
          onClose={() => setShowCheckout(false)}
          targetPlan="pro"
        />
        <div className="flex-1 overflow-y-auto divide-y divide-gray-100">
          {conversations.map(conv => (
            <div 
              key={conv.id} 
              onClick={() => { setActiveChatId(conv.id); setSummary(null); }}
              className="p-4 flex items-center justify-between cursor-pointer hover:bg-gray-50 transition-colors"
            >
              <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-primary text-white flex items-center justify-center font-bold text-sm">
                      {conv.name.charAt(0)}
                  </div>
                  <div>
                      <h3 className="font-semibold text-sm">{conv.name}</h3>
                      <p className="text-xs text-gray-500 truncate w-36">{conv.lastMessage}</p>
                  </div>
              </div>
              <div className="text-right flex flex-col items-end gap-1">
                  <Badge variant={getStageVariant(conv.stage)} className="text-[10px] !px-2 !py-0.5">
                    {conv.stage}
                  </Badge>
                  <p className="text-[10px] text-gray-400">{conv.time}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Active Chat Window (Full screen on mobile when active) */}
      <div className={`flex-1 bg-white rounded-2xl shadow-sm border border-gray-100 flex flex-col overflow-hidden ${!activeChatId && 'hidden md:flex'}`}>
        {/* Chat Header */}
        <div className="p-4 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
          <div className="flex items-center gap-3">
            <button onClick={() => setActiveChatId(null)} className="md:hidden p-1.5 text-gray-600 rounded-lg hover:bg-gray-100">
              <ArrowLeft size={20} />
            </button>
            <div className="w-9 h-9 rounded-full bg-primary text-white flex items-center justify-center font-bold text-sm">
              {activeChat.name.charAt(0)}
            </div>
            <div>
              <h2 className="font-bold text-sm">{activeChat.name}</h2>
              <p className="text-xs text-gray-500">Canal: {activeChat.channel}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden sm:inline-block">
              <Badge variant={getStageVariant(activeChat.stage)}>
                {activeChat.stage}
              </Badge>
            </span>
            <AISummaryButton onSummarize={handleSummarize} />
          </div>
        </div>

        {/* AI Summary Banner */}
        {summary && (
          <div className="bg-indigo-50 border-b border-indigo-100 p-3 text-xs text-indigo-900 flex justify-between items-center">
            <div><span className="font-bold">Resumen IA:</span> {summary}</div>
            <button onClick={() => setSummary(null)} className="text-indigo-500 font-bold px-2">×</button>
          </div>
        )}

        {/* Message Thread */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-gray-50/30">
          {activeChat.messages.map((msg, index) => (
            <div key={index} className={`flex ${msg.sender === 'client' ? 'justify-start' : 'justify-end'}`}>
              <div className={`max-w-[85%] sm:max-w-[75%] p-3 rounded-2xl text-sm ${msg.sender === 'client' ? 'bg-white border border-gray-200 text-gray-800 rounded-bl-none' : 'bg-primary text-white rounded-br-none'}`}>
                {msg.text}
              </div>
            </div>
          ))}
        </div>

        {/* Quick Actions & Input */}
        <div className="border-t border-gray-100">
          {canReply ? (
            <>
              <div className="p-2 bg-indigo-50/50 text-primary text-xs italic px-4">
                Sugerencia IA: "¿Enviar catálogo de 'Suscripción Premium'?"
              </div>
              <QuickActions />
              <div className="p-3 sm:p-4 flex gap-2 items-center">
                <input 
                  type="text" 
                  value={message} 
                  onChange={(e) => setMessage(e.target.value)} 
                  placeholder="Escribe un mensaje..." 
                  className="flex-1 p-2.5 sm:p-3 rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-primary text-sm" 
                  onKeyDown={(e) => { if (e.key === 'Enter') handleSendMessage(); }}
                />
                <VoiceInputButton onResult={(text) => setMessage(prev => prev + ' ' + text)} />
                <Button 
                  variant="primary" 
                  className="!py-2.5 !px-4 text-sm"
                  onClick={handleSendMessage}
                >
                  <Send size={16} />
                  <span className="hidden sm:inline">Enviar</span>
                </Button>
              </div>
            </>
          ) : (
            <div className="p-4 bg-gray-50 text-center flex items-center justify-center gap-2 text-xs text-gray-500">
              <Lock size={14} className="text-amber-500" />
              <span>Modo Solo Lectura (Viewer): Solo Administradores y Managers pueden responder chats.</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
