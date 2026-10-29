import React from 'react';
import { useTranslation } from '@/shared/i18n';
import { MessageSquare, X } from 'lucide-react';
import { IconButton } from '@/shared/ui';

interface QuickRepliesProps {
  /** Textos a ofrecer; sin esto se usan los neutros de Conversaciones. */
  replies?: readonly string[];
  onSelect: (text: string) => void;
  onClose: () => void;
}

export const QuickReplies: React.FC<QuickRepliesProps> = ({ replies: customReplies, onSelect, onClose }) => {
  const { t } = useTranslation();

  // Textos neutros: no prometen precios, planes ni ofertas que no estén en el catálogo.
  const replies = customReplies ?? [
    t('conversations.replies.greeting'),
    t('conversations.replies.thanks'),
    t('conversations.replies.info'),
    t('conversations.replies.product'),
    t('conversations.replies.waiting'),
    t('conversations.replies.closing'),
  ];

  return (
    <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl shadow-xl overflow-hidden flex flex-col">
      <div className="p-3 bg-[var(--color-surface-subtle)] border-b border-[var(--color-border)] flex items-center justify-between">
        <h3 className="flex items-center gap-2 text-xs font-bold text-[var(--color-text-muted)]">
          <MessageSquare size={14} aria-hidden="true" />
          {t('conversations.quick_replies_title')}
        </h3>
        <IconButton icon={<X size={14} aria-hidden="true" />} variant="ghost" onClick={onClose} aria-label={t('common.close')} />
      </div>
      <ul className="max-h-60 overflow-y-auto scroll-thin divide-y divide-[var(--color-border)]">
        {replies.map((reply) => (
          <li key={reply}>
            <button type="button" onClick={() => onSelect(reply)} className="w-full p-3 min-h-11 text-left text-sm text-[var(--color-text)] hover:bg-[var(--color-surface-subtle)]">
              {reply}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
};
