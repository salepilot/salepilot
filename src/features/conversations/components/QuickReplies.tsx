import React from 'react';
import { useTranslation } from '@/shared/i18n';
import { MessageSquare, X } from 'lucide-react';
import { IconButton } from '@/shared/ui';

interface QuickRepliesProps {
  onSelect: (text: string) => void;
  onClose: () => void;
}

export const QuickReplies: React.FC<QuickRepliesProps> = ({ onSelect, onClose }) => {
  const { t } = useTranslation();

  const replies = [
    { id: '1', text: t('conversations.replies.greeting') },
    { id: '2', text: t('conversations.replies.thanks') },
    { id: '3', text: t('conversations.replies.demo') },
    { id: '4', text: t('conversations.replies.prices') },
    { id: '5', text: t('conversations.replies.waiting') },
    { id: '6', text: t('conversations.replies.closing') },
  ];

  return (
    <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl shadow-xl overflow-hidden flex flex-col animate-in fade-in zoom-in duration-200">
      <div className="p-3 bg-[var(--color-surface-subtle)] border-b border-[var(--color-border)] flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs font-bold text-[var(--color-text-muted)] uppercase tracking-tight">
          <MessageSquare size={14} className="text-primary" />
          {t('conversations.quick_replies_title')}
        </div>
        <IconButton icon={<X size={14} />} variant="ghost" onClick={onClose} className="h-6 w-6 p-0" />
      </div>
      <div className="max-h-60 overflow-y-auto divide-y divide-gray-50 no-scrollbar">
        {replies.map((reply) => (
          <button
            key={reply.id}
            onClick={() => onSelect(reply.text)}
            className="w-full p-3 text-left text-sm hover:bg-primary/5 transition-colors text-[var(--color-text)] active:bg-primary/10"
          >
            {reply.text}
          </button>
        ))}
      </div>
    </div>
  );
};
