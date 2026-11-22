import React from 'react';
import { useTranslation } from '@/shared/i18n';
import { IconButton, Icon, ListRowButton } from '@/shared/ui';

interface QuickRepliesProps {
  /** Textos a ofrecer; sin esto se usan los neutros de Conversaciones. */
  replies?: readonly string[] | undefined;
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
      <div className="flex items-center justify-between bg-[var(--color-surface-subtle)] p-3">
        <h3 className="flex items-center gap-2 text-xs font-bold text-[var(--color-text-muted)]">
          <Icon name="MessageSquare" size={14} />
          {t('conversations.quick_replies_title')}
        </h3>
        <IconButton icon={<Icon name="X" size={14} />} variant="ghost" onClick={onClose} aria-label={t('common.close')} />
      </div>
      <ul className="max-h-60 overflow-y-auto scroll-thin">
        {replies.map((reply) => (
          <li key={reply}>
            <ListRowButton onClick={() => onSelect(reply)} className="p-3 text-sm text-[var(--color-text)]">
              {reply}
            </ListRowButton>
          </li>
        ))}
      </ul>
    </div>
  );
};
