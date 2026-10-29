import React from 'react';
import { panelPath } from '@/shared/navigation';
import { Link } from 'react-router-dom';
import { ChevronRight, MessageSquare } from 'lucide-react';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell, Badge } from '@/shared/ui';
import { MaskedValue } from '@/shared/ui/molecules';
import { useTranslation } from '@/shared/i18n';
import type { ContactViewModel } from '../api/mappers';
import { contactDetailPath } from '../api/contacts.constants';

interface ContactTableProps {
  contacts: ContactViewModel[];
}

export const ContactTable: React.FC<ContactTableProps> = ({ contacts }) => {
  const { t } = useTranslation();

  return (
    <Table>
      <TableHeader>
        <TableRow>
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
            <TableCell className="font-semibold text-[var(--color-text)]">{contact.name}</TableCell>
            <TableCell>
              <MaskedValue value={contact.phone} type="phone" />
            </TableCell>
            <TableCell>
              {contact.email ? (
                <MaskedValue value={contact.email} type="email" />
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
                  to={panelPath.conversations(contact.phone)}
                  className="inline-flex items-center justify-center min-h-11 min-w-11 text-[var(--color-text-muted)] rounded-lg"
                  aria-label={t('contacts.table.viewChatAria', { name: contact.name })}
                >
                  <MessageSquare size={16} aria-hidden="true" />
                </Link>
                <Link
                  to={contactDetailPath(contact.id)}
                  className="inline-flex items-center justify-center gap-1 min-h-11 px-3 text-xs font-medium rounded-xl border border-[var(--color-border-strong)] text-[var(--color-text)]"
                  aria-label={t('contacts.table.viewDetailAria', { name: contact.name })}
                >
                  <span>{t('contacts.table.viewDetail')}</span>
                  <ChevronRight size={14} aria-hidden="true" />
                </Link>
              </div>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
};
