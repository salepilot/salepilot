import React, { useState } from 'react';
import { Send, RotateCcw, Bot, User as UserIcon, AlertCircle, Sparkles } from 'lucide-react';
import { Button, Input, Badge } from '@/shared/ui';
import type { BotConfigFormValues } from '../model/validation';

interface BotSimulatorProps {
  config: BotConfigFormValues;
  onClose?: () => void;
}

interface SimulatedMessage {
  id: string;
  sender: 'user' | 'bot';
  text: string;
  timestamp: string;
  isHandoff?: boolean;
}

export const BotSimulator: React.FC<BotSimulatorProps> = ({ config }) => {
  const [messages, setMessages] = useState<SimulatedMessage[]>([
    {
      id: 'init_welcome',
      sender: 'bot',
      text: config.welcomeMessage || '¡Hola! ¿En qué puedo ayudarte hoy?',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ]);
  const [inputText, setInputText] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [failCount, setFailCount] = useState(0);

  const handleReset = () => {
    setMessages([
      {
        id: `msg_${Date.now()}`,
        sender: 'bot',
        text: config.welcomeMessage || '¡Hola! ¿En qué puedo ayudarte hoy?',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ]);
    setFailCount(0);
    setInputText('');
  };

  const generateBotResponse = (userMsg: string) => {
    const lower = userMsg.toLowerCase().trim();
    const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    // 1. Check handoff triggers
    const triggerMatch = config.handoffTriggers.some(
      (t) => t.trim() && lower.includes(t.toLowerCase().trim())
    );
    if (triggerMatch) {
      return {
        text: config.handoffMessage || 'Traspasando con un asesor humano...',
        isHandoff: true,
      };
    }

    // 2. Check forbidden topics
    const forbiddenMatch = config.forbiddenTopics.some(
      (t) => t.trim() && lower.includes(t.toLowerCase().trim())
    );
    if (forbiddenMatch) {
      return {
        text: 'Lo siento, no puedo tratar ese tema según nuestras políticas de atención.',
      };
    }

    // 3. Discount request
    if (lower.includes('descuento') || lower.includes('rebaja') || lower.includes('precio')) {
      return {
        text: `Podemos ofrecerte un descuento máximo de hasta el ${config.maxDiscountPercentage}% en compras seleccionadas. ¿Te gustaría ver el catálogo?`,
      };
    }

    // 4. Shipping policy query
    if (lower.includes('envío') || lower.includes('despacho') || lower.includes('entrega')) {
      return {
        text: config.shippingPolicy || 'Envíos a todo Colombia en 2-4 días hábiles.',
      };
    }

    // 5. Return policy query
    if (lower.includes('devolución') || lower.includes('cambio') || lower.includes('garantía')) {
      return {
        text: config.returnPolicy || 'Devoluciones permitidas hasta 30 días calendario.',
      };
    }

    // 6. Check quick reply shortcuts or matching text
    const quickReplyMatch = config.quickReplies.find(
      (qr) => lower.includes(qr.shortcut.toLowerCase()) || lower.includes(qr.text.toLowerCase().substring(0, 10))
    );
    if (quickReplyMatch) {
      return { text: quickReplyMatch.text };
    }

    // 7. Fallback count check
    const newFailCount = failCount + 1;
    setFailCount(newFailCount);
    if (config.autoHandoffEnabled && newFailCount >= config.maxUnansweredMessages) {
      return {
        text: `${config.handoffMessage} (Se superó el límite de ${config.maxUnansweredMessages} intentos sin entender).`,
        isHandoff: true,
      };
    }

    return {
      text: `Entiendo tu consulta sobre "${userMsg}". Como bot en tono ${config.tone}, estoy configurado para ayudarte con nuestro catálogo y servicios.`,
    };
  };

  const handleSend = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const text = inputText.trim();
    if (!text || isTyping) return;

    const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const userMsg: SimulatedMessage = {
      id: `usr_${Date.now()}`,
      sender: 'user',
      text,
      timestamp: timeStr,
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputText('');
    setIsTyping(true);

    setTimeout(() => {
      const resp = generateBotResponse(text);
      const botMsg: SimulatedMessage = {
        id: `bot_${Date.now()}`,
        sender: 'bot',
        text: resp.text,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        isHandoff: resp.isHandoff,
      };
      setMessages((prev) => [...prev, botMsg]);
      setIsTyping(false);
    }, 600);
  };

  return (
    <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-3xl shadow-sm flex flex-col h-[560px] max-w-full overflow-hidden">
      {/* Header */}
      <div className="p-4 bg-[var(--color-text)] text-white flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full bg-indigo-500/20 text-indigo-300 flex items-center justify-center">
            <Bot size={18} />
          </div>
          <div>
            <h3 className="font-bold text-sm leading-tight flex items-center gap-1.5">
              <span>Simulador de Bot</span>
              <Badge variant="info" className="text-[10px] py-0 px-1.5 bg-indigo-500/30 text-indigo-200 border-none">
                Pruebas Aisladas
              </Badge>
            </h3>
            <p className="text-xs text-[var(--color-text-subtle)]">Tono: <span className="capitalize">{config.tone}</span> · Max desc: {config.maxDiscountPercentage}%</p>
          </div>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleReset}
          className="text-[var(--color-text-subtle)] border-gray-700 hover:bg-gray-800 hover:text-white text-xs gap-1 py-1"
          aria-label="Reiniciar simulador"
        >
          <RotateCcw size={13} />
          <span>Reiniciar</span>
        </Button>
      </div>

      {/* Notice Banner */}
      <div className="bg-indigo-50 px-4 py-2 border-b border-indigo-100 flex items-center gap-2 text-xs text-indigo-800">
        <Sparkles size={14} className="shrink-0 text-indigo-600" />
        <span>Entorno aislado. No envía mensajes a clientes reales ni consume cuotas de API.</span>
      </div>

      {/* Chat messages */}
      <div className="flex-1 p-4 overflow-y-auto space-y-3 bg-[var(--color-surface-subtle)]/50">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`flex flex-col ${m.sender === 'user' ? 'items-end' : 'items-start'}`}
          >
            <div className="flex items-center gap-1.5 mb-1">
              {m.sender === 'bot' ? (
                <Bot size={12} className="text-indigo-600" />
              ) : (
                <UserIcon size={12} className="text-[var(--color-text-muted)]" />
              )}
              <span className="text-[11px] font-semibold text-[var(--color-text-muted)]">
                {m.sender === 'bot' ? config.botName || 'Bot' : 'Tú (Cliente)'}
              </span>
              <span className="text-[10px] text-[var(--color-text-subtle)]">{m.timestamp}</span>
            </div>

            <div
              className={`p-3 rounded-2xl max-w-[85%] text-sm leading-relaxed shadow-xs ${
                m.sender === 'user'
                  ? 'bg-primary text-white rounded-tr-none'
                  : m.isHandoff
                  ? 'bg-amber-100 text-[var(--color-warning-text)] border border-amber-300 rounded-tl-none font-medium'
                  : 'bg-[var(--color-surface)] text-[var(--color-text)] border border-[var(--color-border)] rounded-tl-none'
              }`}
            >
              {m.isHandoff && (
                <div className="flex items-center gap-1 text-xs text-[var(--color-warning-text)] font-bold mb-1">
                  <AlertCircle size={13} />
                  <span>Traspaso a Humano Activado</span>
                </div>
              )}
              <p>{m.text}</p>
            </div>
          </div>
        ))}

        {isTyping && (
          <div className="flex items-center gap-2 text-xs text-[var(--color-text-subtle)] font-medium pl-2">
            <Bot size={14} className="animate-pulse text-indigo-500" />
            <span>{config.botName || 'Bot'} está escribiendo respuesta...</span>
          </div>
        )}
      </div>

      {/* Quick Suggestions */}
      {config.quickReplies.length > 0 && (
        <div className="p-2 bg-[var(--color-surface)] border-t border-[var(--color-border)] flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          <span className="text-[10px] font-bold text-[var(--color-text-subtle)] uppercase tracking-wider shrink-0 px-1">Atajos:</span>
          {config.quickReplies.map((qr) => (
            <button
              key={qr.id}
              type="button"
              onClick={() => {
                setInputText(qr.shortcut);
              }}
              className="text-xs font-mono bg-[var(--color-surface-subtle)] hover:bg-indigo-50 hover:text-indigo-700 px-2.5 py-1 rounded-lg border border-[var(--color-border)] shrink-0 transition-colors"
            >
              {qr.shortcut}
            </button>
          ))}
        </div>
      )}

      {/* Input area */}
      <form onSubmit={handleSend} className="p-3 bg-[var(--color-surface)] border-t border-[var(--color-border)] flex items-center gap-2 shrink-0">
        <Input
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          placeholder="Escribe un mensaje de prueba..."
          className="flex-1 text-xs"
          aria-label="Mensaje para el simulador de bot"
        />
        <Button
          type="submit"
          variant="primary"
          size="sm"
          disabled={!inputText.trim() || isTyping}
          className="shrink-0 text-xs px-3"
          aria-label="Enviar mensaje simulado"
        >
          <Send size={14} />
        </Button>
      </form>
    </div>
  );
};
