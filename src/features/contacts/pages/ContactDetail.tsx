/* eslint-disable i18next/no-literal-string */
import React, { useEffect, useRef, useState } from 'react';
import { panelPath } from '@/shared/navigation';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { Card, Button, Badge, ErrorState, Skeleton, Icon } from '@/shared/ui';
import { MaskedValue } from '@/shared/ui/molecules';
import { useTranslation } from '@/shared/i18n';
import { formatDate } from '@/shared/i18n/formatters';
import { useSession } from '@/shared/session';
import { can } from '@/shared/permissions';
import { useContact } from '../api/useContacts';
import { useContactChannelLabel } from '../api/useContactChannelLabel';
import { CONTACTS_PATH } from '../api/contacts.constants';
import { TagEditor, NotesEditor, ConsentStatus, DeleteContactDataDialog } from '../components';

export const ContactDetail: React.FC = () => {
  const { t } = useTranslation();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useSession();
  const channelLabel = useContactChannelLabel();
  const { data: contact, isLoading, error, refetch } = useContact(id);
  const [isEraseOpen, setIsEraseOpen] = useState(false);
  const h1Ref = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    h1Ref.current?.focus();
  }, [contact?.id]);

  if (isLoading) {
    return (
      <div role="status" aria-busy="true" className="space-y-6 max-w-4xl mx-auto">
        <span className="sr-only">{t('common.loading')}</span>
        <Skeleton className="h-8 w-48 rounded-xl" />
        <Skeleton className="h-64 w-full rounded-2xl" />
      </div>
    );
  }

  if (error || !contact) {
    return (
      <div className="max-w-4xl mx-auto space-y-4">
        <h1 ref={h1Ref} tabIndex={-1} className="text-xl font-bold text-[var(--color-text)] outline-none">
          {t('contacts.detail.notFoundTitle')}
        </h1>
        <ErrorState
          title={t('contacts.detail.notFoundTitle')}
          message={t('contacts.detail.notFoundDesc')}
          error={error}
          {...(error ? { onRetry: () => void refetch() } : {})}
        />
        <Button variant="outline" onClick={() => navigate(CONTACTS_PATH)}>
          {t('contacts.detail.back')}
        </Button>
      </div>
    );
  }

  // La supresión de datos (Ley 1581) es solo de propietario y administrador; el servidor lo valida.
  const canErase = user?.role === 'owner' || user?.role === 'admin';
  const canEditContact = can(user?.role, 'contacts:write');

  return (
    <div className="space-y-6 max-w-4xl mx-auto pb-20">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" onClick={() => navigate(CONTACTS_PATH)} className="p-2 rounded-xl" aria-label={t('contacts.detail.backAria')}>
            <Icon name="ArrowLeft" size="sm" aria-hidden="true" />
          </Button>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 ref={h1Ref} tabIndex={-1} className="text-2xl font-bold text-[var(--color-text)] outline-none break-words">
                {contact.name}
              </h1>
              <Badge variant="neutral" className="text-xs font-normal">
                {channelLabel(contact.channel)}
              </Badge>
            </div>
            <p className="text-xs text-[var(--color-text-muted)]">{t('contacts.detail.registered', { date: formatDate(contact.createdAt) })}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <Link
            to={panelPath.conversations(contact.phone || contact.name)}
            className="inline-flex items-center gap-2 min-h-11 px-3 text-sm font-medium text-[var(--color-primary)] bg-[var(--color-primary-light)] rounded-xl"
          >
            <Icon name="MessageSquare" size="sm" aria-hidden="true" />
            <span>{t('contacts.detail.goToChat')}</span>
          </Link>

          {canErase && (
            <Button
              variant="danger"
              size="sm"
              onClick={() => setIsEraseOpen(true)}
              className="flex items-center gap-1.5 text-xs"
              aria-label={t('contacts.detail.eraseAria', { name: contact.name })}
            >
              <Icon name="Trash2" size="xs" aria-hidden="true" />
              <span>{t('contacts.detail.erase')}</span>
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-2 space-y-6">
          <Card className="p-5 space-y-4">
            <h2 className="font-semibold text-base text-[var(--color-text)] flex items-center gap-2 border-b border-[var(--color-border)] pb-2">
              <Icon name="User" size="sm" aria-hidden="true" className="text-[var(--color-primary)]" />
              <span>{t('contacts.detail.personalInfo')}</span>
            </h2>

            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div className="space-y-1">
                <dt className="text-xs font-medium text-[var(--color-text-muted)] flex items-center gap-1">
                  <Icon name="Phone" size="xs" aria-hidden="true" />
                  <span>{t('contacts.detail.phone')}</span>
                </dt>
                <dd>
                  <MaskedValue value={contact.phone} type="phone" />
                </dd>
              </div>

              <div className="space-y-1">
                <dt className="text-xs font-medium text-[var(--color-text-muted)] flex items-center gap-1">
                  <Icon name="Mail" size="xs" aria-hidden="true" />
                  <span>{t('contacts.detail.email')}</span>
                </dt>
                <dd>
                  {contact.email ? (
                    <MaskedValue value={contact.email} type="email" />
                  ) : (
                    <span className="text-xs text-[var(--color-text-muted)]">{t('contacts.detail.notRegistered')}</span>
                  )}
                </dd>
              </div>
            </dl>
          </Card>

          <Card className="p-5 space-y-6">
            <TagEditor contact={contact} canEdit={canEditContact} />
            <div className="border-t border-[var(--color-border)] pt-4">
              <NotesEditor contact={contact} canEdit={canEditContact} />
            </div>
          </Card>

          <ConsentStatus />
        </div>

        <div className="space-y-6">
          <Card className="p-5 space-y-4">
            <h2 className="font-semibold text-base text-[var(--color-text)] flex items-center gap-2 border-b border-[var(--color-border)] pb-2">
              <Icon name="ShoppingBag" size="sm" aria-hidden="true" className="text-[var(--color-primary)]" />
              <span>{t('contacts.detail.purchaseHistory')}</span>
            </h2>

            <dl className="bg-[var(--color-surface-subtle)] p-3 rounded-xl border border-[var(--color-border)] flex justify-between items-center gap-3">
              <div>
                <dt className="text-xs text-[var(--color-text-muted)] font-medium">{t('contacts.detail.ordersCount')}</dt>
                <dd className="text-lg font-bold text-[var(--color-text)]">{contact.totalOrders}</dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--color-text-muted)] font-medium">{t('contacts.detail.totalSpent')}</dt>
                <dd className="text-lg font-bold text-[var(--color-primary)]">{contact.totalSpent.formatted}</dd>
              </div>
            </dl>

            <Link
              to={panelPath.orders(contact.name)}
              className="w-full inline-flex items-center justify-center min-h-11 text-xs font-medium text-[var(--color-primary)] bg-[var(--color-primary-light)] rounded-xl"
            >
              {t('contacts.detail.viewOrders')}
            </Link>
          </Card>
        </div>
      </div>

      <DeleteContactDataDialog
        contact={contact}
        isOpen={isEraseOpen}
        onClose={() => setIsEraseOpen(false)}
        onDeleted={() => navigate(CONTACTS_PATH)}
      />
    </div>
  );
};
