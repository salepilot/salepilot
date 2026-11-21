import React from 'react';
import { panelPath } from '@/shared/navigation';
import { Link } from 'react-router-dom';
import { Card, Badge, Icon, LinkButton, Checkbox, MoneyText } from '@/shared/ui';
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
  /** Control único de privacidad compartido con la lista. */
  showData?: boolean;
}

const NAME_LINK_CLASSES =
  'font-semibold text-[var(--color-text)] text-sm break-words underline-offset-2 hover:text-[var(--color-primary)] hover:underline rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[var(--color-primary)]';

export const ContactCard: React.FC<ContactCardProps> = ({
  contact,
  selectable = false,
  selected = false,
  onToggle,
  showData = false,
}) => {
  const { t } = useTranslation();
  const channelLabel = useContactChannelLabel();
  const chatLabel = t('contacts.table.searchChatAria', { name: contact.name });

  return (
    <Card
      className={`p-4 flex flex-col justify-between gap-3 h-full ${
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

      <dl className="space-y-2 text-xs">
        <div>
          <dt className="text-[11px] font-medium text-[var(--color-text-muted)]">{t('contacts.card.phone')}</dt>
          <dd className="text-[var(--color-text)]">
            <MaskedValue value={contact.phone} type="phone" visible={showData} showToggle={false} />
          </dd>
        </div>
        {contact.email && (
          <div>
            <dt className="text-[11px] font-medium text-[var(--color-text-muted)]">{t('contacts.card.email')}</dt>
            <dd className="text-[var(--color-text)]">
              <MaskedValue value={contact.email} type="email" visible={showData} showToggle={false} />
            </dd>
          </div>
        )}
      </dl>

      {contact.tags.length > 0 && (
        <div className="flex flex-wrap items-center gap-1">
          <Icon name="Tag" size={12} className="text-[var(--color-text-subtle)]" aria-hidden />
          <ul className="flex flex-wrap gap-1 items-center" aria-label={t('contacts.tags.title')}>
          {contact.tags.map((tag) => (
            <li key={tag}>
              <Badge variant="neutral" className="text-[11px] font-normal">
                {tag}
              </Badge>
            </li>
          ))}
          </ul>
        </div>
      )}

      <div className="space-y-2 pt-3">
        <div className="min-w-0">
          <span className="block text-[11px] text-[var(--color-text-muted)]">{t('contacts.card.spent')}</span>
          <MoneyText amount={contact.totalSpent.amount} mode="compact" size="md" className="font-bold" />
        </div>

        <div className="flex items-center justify-end gap-2">
          <LinkButton to={panelPath.conversationsOfContact(contact.id)} variant="outline" size="md" aria-label={chatLabel} title={chatLabel}>
            <Icon name="MessageSquare" size={16} />
          </LinkButton>
        </div>
      </div>
    </Card>
  );
};
