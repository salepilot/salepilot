import React from 'react';
import { panelPath } from '@/shared/navigation';
import { Link } from 'react-router-dom';
import { ChevronRight, MessageSquare, Tag } from 'lucide-react';
import { Card, Badge } from '@/shared/ui';
import { MaskedValue } from '@/shared/ui/molecules';
import { useTranslation } from '@/shared/i18n';
import type { ContactViewModel } from '../api/mappers';
import { contactDetailPath } from '../api/contacts.constants';
import { useContactChannelLabel } from '../api/useContactChannelLabel';

interface ContactCardProps {
  contact: ContactViewModel;
}

export const ContactCard: React.FC<ContactCardProps> = ({ contact }) => {
  const { t } = useTranslation();
  const channelLabel = useContactChannelLabel();

  return (
    <Card className="p-4 flex flex-col justify-between space-y-3">
      <div className="flex justify-between items-start gap-2">
        <div className="min-w-0">
          <h3 className="font-semibold text-[var(--color-text)] text-sm break-words">{contact.name}</h3>
          <span className="text-xs text-[var(--color-text-muted)]">{channelLabel(contact.channel)}</span>
        </div>
        <Badge variant="neutral" className="text-xs shrink-0">
          {t(contact.totalOrders === 1 ? 'contacts.card.orders_one' : 'contacts.card.orders_other', { count: contact.totalOrders })}
        </Badge>
      </div>

      <dl className="space-y-1 text-xs">
        <div className="flex items-center gap-2">
          <dt className="text-[var(--color-text-muted)] w-16 shrink-0">{t('contacts.card.phone')}</dt>
          <dd>
            <MaskedValue value={contact.phone} type="phone" />
          </dd>
        </div>
        {contact.email && (
          <div className="flex items-center gap-2">
            <dt className="text-[var(--color-text-muted)] w-16 shrink-0">{t('contacts.card.email')}</dt>
            <dd className="min-w-0">
              <MaskedValue value={contact.email} type="email" />
            </dd>
          </div>
        )}
      </dl>

      {contact.tags.length > 0 && (
        <ul className="flex flex-wrap gap-1 items-center pt-1" aria-label={t('contacts.tags.title')}>
          <Tag size={12} aria-hidden="true" className="text-[var(--color-text-subtle)]" />
          {contact.tags.map((tag) => (
            <li key={tag}>
              <Badge variant="neutral" className="text-[11px] font-normal">
                {tag}
              </Badge>
            </li>
          ))}
        </ul>
      )}

      <div className="flex justify-between items-center pt-2 border-t border-[var(--color-border)] gap-2">
        <div>
          <span className="text-xs text-[var(--color-text-muted)] block">{t('contacts.card.spent')}</span>
          <span className="font-bold text-sm text-[var(--color-text)]">{contact.totalSpent.formatted}</span>
        </div>

        <div className="flex items-center gap-2">
          <Link
            to={panelPath.conversations(contact.phone)}
            className="inline-flex items-center justify-center min-h-11 min-w-11 text-[var(--color-text-muted)] rounded-lg bg-[var(--color-surface-subtle)]"
            aria-label={t('contacts.table.viewChatAria', { name: contact.name })}
          >
            <MessageSquare size={16} aria-hidden="true" />
          </Link>

          <Link
            to={contactDetailPath(contact.id)}
            className="inline-flex items-center justify-center gap-1 min-h-11 px-3 text-xs font-medium rounded-xl border border-[var(--color-border-strong)] text-[var(--color-text)]"
            aria-label={t('contacts.table.viewDetailAria', { name: contact.name })}
          >
            <span>{t('contacts.card.detail')}</span>
            <ChevronRight size={14} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </Card>
  );
};
