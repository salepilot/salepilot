import React from 'react';
import { Send, PhoneCall, CheckCheck, Sparkles, Lock, Bot } from 'lucide-react';
import { Button, Badge } from '@/shared/ui';
import { VoiceInputButton } from './VoiceInputButton';
import { AISummaryButton } from './AISummaryButton';
import type { Conversation } from './ChatList';

interface MessageThreadProps {
  activeChat: Conversation;
  messagesEndRef: React.RefObject<HTMLDivElement | null>;
  message: string;
  onMessageChange: (val: string) => void;
  onSendMessage: () => void;
  canReply: boolean;
  summary: string | null;
  onSummarize: () => void;
  onShowCheckout: () => void;
}

export const MessageThread: React.FC<MessageThreadProps> = ({
  activeChat,
  messagesEndRef,
  message,
  onMessageChange,
  onSendMessage,
  canReply,
  summary,
  onSummarize,
  onShowCheckout,
}) => {
  return (
    <div className="flex-1 flex flex-col bg-slate-50/50">
      {/* Active Chat Header */}
      <div className="p-4 bg-white border-b border-gray-100 flex items-center justify-between shadow-xs z-10">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-primary to-indigo-600 text-white font-bold flex items-center justify-center shadow-sm">
            {activeChat.name.charAt(0)}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-bold text-gray-900 text-sm sm:text-base">{activeChat.name}</h2>
              <Badge variant="info">{activeChat.channel}</Badge>
            </div>
            <p className="text-xs text-gray-500 flex items-center gap-1">
              <PhoneCall size={12} /> {activeChat.phone}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <AISummaryButton onSummarize={onSummarize} />
          {!canReply && (
            <div className="hidden sm:flex items-center gap-1.5 bg-amber-50 text-amber-800 text-xs px-3 py-1.5 rounded-xl border border-amber-200">
              <Lock size={13} />
              <span>Solo Lectura</span>
            </div>
          )}
        </div>
      </div>

      {/* AI Summary Banner if present */}
      {summary && (
        <div className="m-4 p-3.5 bg-gradient-to-r from-indigo-900 to-primary text-white rounded-2xl shadow-md flex items-start gap-3 animate-fade-in">
          <div className="p-2 bg-white/10 rounded-xl shrink-0 mt-0.5">
            <Sparkles size={18} className="text-amber-300" />
          </div>
          <div className="flex-1 text-xs leading-relaxed">
            <strong className="block font-semibold mb-0.5 text-amber-200">Análisis Inteligente de Leads:</strong>
            {summary}
          </div>
          <button 
            onClick={onShowCheckout}
            className="text-[11px] font-semibold bg-white text-primary px-3 py-1.5 rounded-xl shadow-xs hover:bg-gray-100 shrink-0"
          >
            Sincronizar Odoo
          </button>
        </div>
      )}

      {/* Messages Stream */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
        <div className="text-center my-2">
          <span className="text-[11px] bg-gray-200/70 text-gray-600 px-3 py-1 rounded-full font-medium">
            Historial cifrado de conversación con bot autónomo
          </span>
        </div>

        {activeChat.messages.map((msg, idx) => {
          const isClient = msg.sender === 'client';
          const isBot = msg.sender === 'bot';
          return (
            <div key={idx} className={`flex ${isClient ? 'justify-start' : 'justify-end'}`}>
              <div className={`max-w-[80%] sm:max-w-md rounded-2xl px-4 py-3 shadow-xs ${
                isClient 
                  ? 'bg-white text-gray-900 border border-gray-100 rounded-bl-xs' 
                  : isBot
                    ? 'bg-indigo-50 text-indigo-950 border border-indigo-100 rounded-br-xs'
                    : 'bg-primary text-white rounded-br-xs'
              }`}>
                {isBot && (
                  <div className="flex items-center gap-1.5 text-[10px] font-semibold text-primary mb-1">
                    <Bot size={12} />
                    <span>Bot SalePilot AI</span>
                  </div>
                )}
                <p className="text-sm leading-relaxed">{msg.text}</p>
                <div className={`flex items-center justify-end gap-1.5 mt-1 text-[10px] ${isClient ? 'text-gray-400' : isBot ? 'text-indigo-400' : 'text-indigo-100'}`}>
                  <span>{msg.timestamp}</span>
                  {!isClient && <CheckCheck size={13} />}
                </div>
              </div>
            </div>
          );
        })}
        <div ref={messagesEndRef} />
      </div>

      {/* Message Input Box */}
      <div className="p-4 bg-white border-t border-gray-100">
        {!canReply ? (
          <div className="p-3 bg-amber-50 border border-amber-200 rounded-2xl flex items-center justify-between text-xs text-amber-900">
            <span className="flex items-center gap-2">
              <Lock size={15} />
              Tu plan actual tiene privilegios de lectura en el chat en vivo. Actualiza a Pro para responder.
            </span>
            <Button size="sm" onClick={onShowCheckout}>
              Actualizar Plan
            </Button>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <VoiceInputButton onResult={(text) => onMessageChange(message ? `${message} ${text}` : text)} />
            <input 
              type="text"
              placeholder="Escribe un mensaje al cliente..."
              value={message}
              onChange={(e) => onMessageChange(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && onSendMessage()}
              className="flex-1 px-4 py-3 text-sm rounded-xl border border-gray-200 focus:outline-hidden focus:ring-2 focus:ring-primary/20 bg-gray-50"
            />
            <Button onClick={onSendMessage} className="px-4 py-3">
              <Send size={18} />
            </Button>
          </div>
        )}
      </div>
    </div>
  );
};
