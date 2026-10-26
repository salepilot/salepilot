import React from 'react';
import { useTranslation } from 'react-i18next';
import { MessageSquare, X } from 'lucide-react';
import { IconButton } from '@/shared/ui';

interface QuickRepliesProps {
  onSelect: (text: string) => void;
  onClose: () => void;
}

export const QuickReplies: React.FC<QuickRepliesProps> = ({ onSelect, onClose }) => {
  const { t } = useTranslation();

  const replies = [
    { id: '1', text: t('conversations.replies.greeting', '¡Hola! ¿En qué puedo ayudarte hoy?') },
    { id: '2', text: t('conversations.replies.thanks', '¡Muchas gracias por contactarnos!') },
    { id: '3', text: t('conversations.replies.demo', 'Claro que sí, con gusto podemos agendar una demostración.') },
    { id: '4', text: t('conversations.replies.prices', 'Nuestros planes inician desde $99.000 COP al mes. ¿Te gustaría conocer el Pro?') },
    { id: '5', text: t('conversations.replies.waiting', 'Dame un momento por favor mientras consulto esa información.') },
    { id: '6', text: t('conversations.replies.closing', '¿Hay algo más en lo que pueda apoyarte antes de cerrar este chat?') },
  ];

  return (
    <div className="bg-white border border-gray-100 rounded-2xl shadow-xl overflow-hidden flex flex-col animate-in fade-in zoom-in duration-200">
      <div className="p-3 bg-gray-50 border-b border-gray-100 flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs font-bold text-gray-500 uppercase tracking-tight">
          <MessageSquare size={14} className="text-primary" />
          {t('conversations.quick_replies_title', 'Respuestas rápidas')}
        </div>
        <IconButton icon={<X size={14} />} variant="ghost" onClick={onClose} className="h-6 w-6 p-0" />
      </div>
      <div className="max-h-60 overflow-y-auto divide-y divide-gray-50 no-scrollbar">
        {replies.map((reply) => (
          <button
            key={reply.id}
            onClick={() => onSelect(reply.text)}
            className="w-full p-3 text-left text-sm hover:bg-primary/5 transition-colors text-gray-700 active:bg-primary/10"
          >
            {reply.text}
          </button>
        ))}
      </div>
    </div>
  );
};
