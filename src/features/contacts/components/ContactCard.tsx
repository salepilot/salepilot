import React from 'react';
import { panelPath } from '@/shared/navigation';
import { Link } from 'react-router-dom';
import { Card, Badge, Icon, LinkButton, Checkbox } from '@/shared/ui';
import { MaskedValue } from '@/shared/ui/molecules';
import { useTranslation } from '@/shared/i18n';
import type { ContactViewModel } from '../api/mappers';
import { contactDetailPath } from '../api/contacts.constants';
import { useContactChannelLabel } from '../api/useContactChannelLabel';

interface ContactCardProps {
  contact: ContactViewModel;
  selectable?: boolean;
  selected?: boolean;
  onToggle?: (id: string) => void;
}

const NAME_LINK_CLASSES =
  'font-semibold text-[var(--color-text)] text-sm break-words underline-offset-2 hover:text-[var(--color-primary)] hover:underline rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[var(--color-primary)]';

export const ContactCard: React.FC<ContactCardProps> = ({
  contact,
  selectable = false,
  selected = false,
  onToggle,
}) => {
  const { t } = useTranslation();
  const channelLabel = useContactChannelLabel();

  return (
    <Card
      className={`p-4 flex flex-col justify-between space-y-3 h-full ${
        selected ? 'ring-2 ring-[var(--color-primary)]' : ''
      }`}
    >
      <div className="flex justify-between items-start gap-2">
        <div className="min-w-0">
          <h2 className="m-0">
            <Link to={contactDetailPath(contact.id)} className={NAME_LINK_CLASSES}>
              {contact.name}
            </Link>
          </h2>
          <span className="text-xs text-[var(--color-text-muted)]">{channelLabel(contact.channel)}</span>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Badge variant="neutral" className="text-xs">
            {t(contact.totalOrders === 1 ? 'contacts.card.orders_one' : 'contacts.card.orders_other', { count: contact.totalOrders })}
          </Badge>
          {selectable && (
            <Checkbox
              checked={selected}
              onChange={() => onToggle?.(contact.id)}
              aria-label={t('contacts.bulk.selectAria', { name: contact.name })}
            />
          )}
        </div>
      </div>

      <dl className="space-y-1 text-xs">
        <div className="flex items-center gap-2">
          <dt className="text-[var(--color-text-muted)] w-16 shrink-0">{t('contacts.card.phone')}</dt>
          <dd>
            <MaskedValue value={contact.phone} type="phone" label={t('contacts.a11y.phoneOf', { name: contact.name })} />
          </dd>
        </div>
        {contact.email && (
          <div className="flex items-center gap-2">
            <dt className="text-[var(--color-text-muted)] w-16 shrink-0">{t('contacts.card.email')}</dt>
            <dd className="min-w-0">
              <MaskedValue value={contact.email} type="email" label={t('contacts.a11y.emailOf', { name: contact.name })} />
            </dd>
          </div>
        )}
      </dl>

      {contact.tags.length > 0 && (
        <ul className="flex flex-wrap gap-1 items-center pt-1" aria-label={t('contacts.tags.title')}>
          <Icon name="Tag" size={12} className="text-[var(--color-text-subtle)]" />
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
            to={panelPath.conversations(contact.phone || contact.name)}
            className="inline-flex items-center justify-center min-h-11 min-w-11 text-[var(--color-text-muted)] rounded-lg bg-[var(--color-surface-subtle)] transition-colors hover:text-[var(--color-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[var(--color-primary)]"
            aria-label={t('contacts.table.searchChatAria', { name: contact.name })}
            title={t('contacts.table.searchChatAria', { name: contact.name })}
          >
            <Icon name="MessageSquare" size={16} />
          </Link>

          <LinkButton
            to={contactDetailPath(contact.id)}
            variant="outline"
            size="sm"
            aria-label={t('contacts.table.viewDetailAria', { name: contact.name })}
          >
            <span>{t('contacts.card.detail')}</span>
            <Icon name="ChevronRight" size={14} />
          </LinkButton>
        </div>
      </div>
    </Card>
  );
};
