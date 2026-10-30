import React from 'react';
import { panelPath } from '@/shared/navigation';
import { Link } from 'react-router-dom';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell, Badge, Icon, LinkButton, Checkbox, Tooltip, SortableTableHead } from '@/shared/ui';
import { MaskedValue } from '@/shared/ui/molecules';
import { useTranslation } from '@/shared/i18n';
import { useTableSort } from '@/shared/hooks';
import type { ContactViewModel } from '../api/mappers';
import { contactDetailPath } from '../api/contacts.constants';

interface ContactTableProps {
  contacts: ContactViewModel[];
  /** Solo se muestra la columna de selección cuando la persona puede editar contactos. */
  selectable?: boolean;
  selectedIds?: string[];
  onToggle?: (id: string) => void;
  onToggleAll?: () => void;
  /** Control único de privacidad: la tabla no repite un botón por celda. */
  showData?: boolean;
}

const NAME_LINK_CLASSES =
  'font-semibold text-[var(--color-text)] underline-offset-2 hover:text-[var(--color-primary)] hover:underline rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[var(--color-primary)]';

/** Claves de orden (identificadores, no texto visible). */
const SORT_KEYS = { name: 'name', purchase: 'purchase' } as const;

export const ContactTable: React.FC<ContactTableProps> = ({
  contacts,
  selectable = false,
  selectedIds = [],
  onToggle,
  onToggleAll,
  showData = false,
}) => {
  const { t } = useTranslation();
  const allSelected = contacts.length > 0 && contacts.every((contact) => selectedIds.includes(contact.id));
  const { toggleSort, ariaSort, sortRows } = useTableSort();
  const sortedContacts = sortRows(contacts, {
    [SORT_KEYS.name]: (contact) => contact.name,
    [SORT_KEYS.purchase]: (contact) => contact.totalSpent.amount,
  });

  return (
    <Table density="compact">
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
          <SortableTableHead sort={ariaSort(SORT_KEYS.name)} onToggle={() => toggleSort(SORT_KEYS.name)}>
            {t('contacts.table.name')}
          </SortableTableHead>
          <TableHead>{t('contacts.table.phone')}</TableHead>
          <TableHead>{t('contacts.table.email')}</TableHead>
          <TableHead>{t('contacts.table.tags')}</TableHead>
          <SortableTableHead sort={ariaSort(SORT_KEYS.purchase)} onToggle={() => toggleSort(SORT_KEYS.purchase)}>
            {t('contacts.table.purchase')}
          </SortableTableHead>
          <TableHead className="text-right">
            {t('contacts.table.actions')}
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {sortedContacts.map((contact) => (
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
            <TableCell className="min-w-40">
              <Link to={contactDetailPath(contact.id)} className={NAME_LINK_CLASSES}>
                {contact.name}
              </Link>
            </TableCell>
            <TableCell>
              <MaskedValue value={contact.phone} type="phone" visible={showData} showToggle={false} />
            </TableCell>
            <TableCell>
              {contact.email ? (
                <MaskedValue value={contact.email} type="email" visible={showData} showToggle={false} />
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
            <TableCell>
              <span className="block font-bold text-[var(--color-text)]">{contact.totalSpent.formatted}</span>
              <span className="block text-[11px] text-[var(--color-text-muted)]">
                {t(contact.totalOrders === 1 ? 'contacts.card.orders_one' : 'contacts.card.orders_other', {
                  count: contact.totalOrders,
                })}
              </span>
            </TableCell>
            <TableCell className="text-right">
              <div className="flex items-center justify-end gap-2">
                <Tooltip content={t('contacts.table.searchChatAria', { name: contact.name })}>
                  <LinkButton
                    to={panelPath.conversations(contact.phone || contact.name)}
                    variant="outline"
                    size="md"
                    aria-label={t('contacts.table.searchChatAria', { name: contact.name })}
                  >
                    <Icon name="MessageSquare" size={16} />
                  </LinkButton>
                </Tooltip>
                <Tooltip content={t('contacts.table.viewDetailAria', { name: contact.name })}>
                  <LinkButton
                    to={contactDetailPath(contact.id)}
                    variant="outline"
                    size="md"
                    aria-label={t('contacts.table.viewDetailAria', { name: contact.name })}
                  >
                    <Icon name="Eye" size={16} />
                  </LinkButton>
                </Tooltip>
              </div>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
};
