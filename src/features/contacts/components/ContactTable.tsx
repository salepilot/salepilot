import React from 'react';
import { panelPath } from '@/shared/navigation';
import { Link } from 'react-router-dom';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell, Badge, Icon, LinkButton, Checkbox } from '@/shared/ui';
import { MaskedValue } from '@/shared/ui/molecules';
import { useTranslation } from '@/shared/i18n';
import type { ContactViewModel } from '../api/mappers';
import { contactDetailPath } from '../api/contacts.constants';

interface ContactTableProps {
  contacts: ContactViewModel[];
  /** Solo se muestra la columna de selección cuando la persona puede editar contactos. */
  selectable?: boolean;
  selectedIds?: string[];
  onToggle?: (id: string) => void;
  onToggleAll?: () => void;
}

const NAME_LINK_CLASSES =
  'font-semibold text-[var(--color-text)] underline-offset-2 hover:text-[var(--color-primary)] hover:underline rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[var(--color-primary)]';

export const ContactTable: React.FC<ContactTableProps> = ({
  contacts,
  selectable = false,
  selectedIds = [],
  onToggle,
  onToggleAll,
}) => {
  const { t } = useTranslation();
  const allSelected = contacts.length > 0 && contacts.every((contact) => selectedIds.includes(contact.id));

  return (
    <Table>
      <TableHeader>
        <TableRow>
          {selectable && (
            <TableHead className="w-14">
              <Checkbox
                checked={allSelected}
                onChange={() => onToggleAll?.()}
                aria-label={t('contacts.bulk.selectAll', { count: contacts.length })}
              />
            </TableHead>
          )}
          <TableHead>{t('contacts.table.name')}</TableHead>
          <TableHead>{t('contacts.table.phone')}</TableHead>
          <TableHead>{t('contacts.table.email')}</TableHead>
          <TableHead>{t('contacts.table.tags')}</TableHead>
          <TableHead>{t('contacts.table.orders')}</TableHead>
          <TableHead>{t('contacts.table.spent')}</TableHead>
          <TableHead className="text-right">
            {t('contacts.table.actions')}
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {contacts.map((contact) => (
          <TableRow key={contact.id}>
            {selectable && (
              <TableCell>
                <Checkbox
                  checked={selectedIds.includes(contact.id)}
                  onChange={() => onToggle?.(contact.id)}
                  aria-label={t('contacts.bulk.selectAria', { name: contact.name })}
                />
              </TableCell>
            )}
            <TableCell>
              <Link to={contactDetailPath(contact.id)} className={NAME_LINK_CLASSES}>
                {contact.name}
              </Link>
            </TableCell>
            <TableCell>
              <MaskedValue value={contact.phone} type="phone" label={t('contacts.a11y.phoneOf', { name: contact.name })} />
            </TableCell>
            <TableCell>
              {contact.email ? (
                <MaskedValue value={contact.email} type="email" label={t('contacts.a11y.emailOf', { name: contact.name })} />
              ) : (
                <span className="text-xs text-[var(--color-text-muted)]">{t('contacts.detail.notRegistered')}</span>
              )}
            </TableCell>
            <TableCell>
              <div className="flex flex-wrap gap-1 max-w-48">
                {contact.tags.length > 0 ? (
                  contact.tags.map((tag) => (
                    <Badge key={tag} variant="neutral" className="text-[11px] py-0 px-1.5 font-normal">
                      {tag}
                    </Badge>
                  ))
                ) : (
                  <span className="text-xs text-[var(--color-text-muted)]">{t('contacts.table.noTags')}</span>
                )}
              </div>
            </TableCell>
            <TableCell className="text-xs">{contact.totalOrders}</TableCell>
            <TableCell className="font-bold text-[var(--color-text)]">{contact.totalSpent.formatted}</TableCell>
            <TableCell className="text-right">
              <div className="flex items-center justify-end gap-2">
                <Link
                  to={panelPath.conversations(contact.phone || contact.name)}
                  className="inline-flex items-center justify-center min-h-11 min-w-11 text-[var(--color-text-muted)] rounded-lg transition-colors hover:bg-[var(--color-surface-subtle)] hover:text-[var(--color-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[var(--color-primary)]"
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
                  <span>{t('contacts.table.viewDetail')}</span>
                  <Icon name="ChevronRight" size={14} />
                </LinkButton>
              </div>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
};
