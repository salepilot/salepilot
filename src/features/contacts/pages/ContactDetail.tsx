import React, { useEffect, useRef, useState } from 'react';
import { panelPath, useBackNavigation } from '@/shared/navigation';
import { useParams, useNavigate } from 'react-router-dom';
import { useRBAC } from '@/shared/entitlements';
import { Card, Button, Badge, ErrorState, Skeleton, Icon, DetailHeader, LinkButton } from '@/shared/ui';
import { MaskedValue } from '@/shared/ui/molecules';
import { useTranslation } from '@/shared/i18n';
import { PAGE_WIDTH_CLASSES, RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import { formatDate } from '@/shared/i18n/formatters';
import { useSession } from '@/shared/session';
import { useSellsServices } from '@/shared/commerce';
import { can } from '@/shared/permissions';
import { ApiError } from '@/shared/api';
import { useContact } from '../api/useContacts';
import { useContactChannelLabel } from '../api/useContactChannelLabel';
import { CONTACTS_PATH } from '../api/contacts.constants';
import { TagEditor, NotesEditor, ConsentStatus, DeleteContactDataDialog } from '../components';

export const ContactDetail: React.FC = () => {
  const { t } = useTranslation();
  const sellsServices = useSellsServices();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { goBack } = useBackNavigation();
  const { user } = useSession();
  const channelLabel = useContactChannelLabel();
  const { data: contact, isLoading, error, refetch } = useContact(id);
  const [isEraseOpen, setIsEraseOpen] = useState(false);
  // Ocultar el dato es experiencia; el servidor decide qué datos entrega según el rol.
  const canSeeFullPii = useRBAC().checkPermission('see_full_pii').allowed;
  const h1Ref = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    h1Ref.current?.focus({ preventScroll: true });
  }, [contact?.id]);

  /** Título propio por contacto: la ruta dinámica no está en el mapa de títulos. */
  useEffect(() => {
    if (!contact?.name) return;
    document.title = t('contacts.detail.documentTitle', { name: contact.name, app: t('common.appName') });
  }, [contact?.name, t]);

  if (isLoading) {
    return (
      <div role="status" aria-busy="true" className={`${PAGE_WIDTH_CLASSES.detail} space-y-6`}>
        <span className="sr-only">{t('common.loading')}</span>
        <DetailHeader isLoading title="" backFallback={CONTACTS_PATH} backLabel={t('contacts.detail.backAria')} />
        <div className={RESPONSIVE_GRID.split}>
          <Skeleton className="h-64 w-full rounded-2xl lg:col-span-2" />
          <Skeleton className="h-48 w-full rounded-2xl" />
        </div>
      </div>
    );
  }

  if (error || !contact) {
    // Solo un 404 significa que el contacto no existe; un fallo de red o del servidor no.
    const isNotFound = !contact && (!error || (error instanceof ApiError && error.status === 404));
    const title = isNotFound ? t('contacts.detail.notFoundTitle') : t('contacts.detail.loadErrorTitle');
    const description = isNotFound ? t('contacts.detail.notFoundDesc') : t('contacts.detail.loadErrorDesc');

    return (
      <div className={`${PAGE_WIDTH_CLASSES.detail} space-y-4`}>
        <h1 ref={h1Ref} tabIndex={-1} className="text-xl font-bold text-[var(--color-text)] outline-none">
          {title}
        </h1>
        <ErrorState message={description} error={error} {...(error ? { onRetry: () => void refetch() } : {})} />
        <Button variant="outline" onClick={() => goBack(CONTACTS_PATH)}>
          <Icon name="ArrowLeft" size={16} />
          <span>{t('contacts.detail.back')}</span>
        </Button>
      </div>
    );
  }

  // La supresión de datos (Ley 1581) es solo de propietario y administrador; el servidor lo valida.
  const canErase = can(user?.role, 'data:manage');
  const canEditContact = can(user?.role, 'contacts:write');

  return (
    <div className={`${PAGE_WIDTH_CLASSES.detail} space-y-6 pb-20`}>
      <DetailHeader
        headingRef={h1Ref}
        title={contact.name}
        backFallback={CONTACTS_PATH}
        backLabel={t('contacts.detail.backAria')}
        badges={
          <Badge variant="neutral" className="text-xs font-normal">
            {channelLabel(contact.channel)}
          </Badge>
        }
        subtitle={t('contacts.detail.registered', { date: formatDate(contact.createdAt) })}
        actions={
          <>
            <LinkButton
              to={panelPath.conversations(contact.phone || contact.name)}
              variant="primary"
              size="md"
              className="text-sm"
            >
              <Icon name="MessageSquare" size={16} />
              <span>{t('contacts.detail.goToChat')}</span>
            </LinkButton>

            {canErase && (
              <Button
                variant="danger"
                size="sm"
                onClick={() => setIsEraseOpen(true)}
                className="flex items-center gap-1.5 text-xs"
                aria-label={t('contacts.detail.eraseAria', { name: contact.name })}
              >
                <Icon name="Trash2" size={14} />
                <span>{t('contacts.detail.erase')}</span>
              </Button>
            )}
          </>
        }
      />

      <div className={RESPONSIVE_GRID.split}>
        <div className="lg:col-span-2 space-y-6">
          <Card className="p-5 space-y-4">
            <h2 className="font-semibold text-base text-[var(--color-text)] flex items-center gap-2 pb-2">
              <Icon name="User" size={18} className="text-[var(--color-primary)]" />
              <span>{t('contacts.detail.personalInfo')}</span>
            </h2>

            <dl className={`${RESPONSIVE_GRID.form} text-sm`}>
              <div className="space-y-1">
                <dt className="text-xs font-medium text-[var(--color-text-muted)] flex items-center gap-1">
                  <Icon name="Phone" size={12} />
                  <span>{t('contacts.detail.phone')}</span>
                </dt>
                <dd>
                  <MaskedValue
                    value={contact.phone}
                    type="phone"
                    label={t('contacts.a11y.phoneOf', { name: contact.name })}
                    copyable
                    revealable={canSeeFullPii}
                  />
                </dd>
              </div>

              <div className="space-y-1">
                <dt className="text-xs font-medium text-[var(--color-text-muted)] flex items-center gap-1">
                  <Icon name="Mail" size={12} />
                  <span>{t('contacts.detail.email')}</span>
                </dt>
                <dd>
                  {contact.email ? (
                    <MaskedValue
                      value={contact.email}
                      type="email"
                      label={t('contacts.a11y.emailOf', { name: contact.name })}
                      copyable
                      revealable={canSeeFullPii}
                    />
                  ) : (
                    <span className="text-xs text-[var(--color-text-muted)]">{t('contacts.detail.notRegistered')}</span>
                  )}
                </dd>
              </div>
            </dl>
          </Card>

          <Card className="p-5 space-y-6">
            <TagEditor contact={contact} canEdit={canEditContact} />
            <div>
              <NotesEditor contact={contact} canEdit={canEditContact} />
            </div>
          </Card>

          <ConsentStatus />
        </div>

        <div className="space-y-6">
          <Card className="p-5 space-y-4">
            <h2 className="font-semibold text-base text-[var(--color-text)] flex items-center gap-2 pb-2">
              <Icon name="ShoppingBag" size={18} className="text-[var(--color-primary)]" />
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

            <LinkButton
              to={panelPath.ordersOfContact(contact.id)}
              variant="outline"
              size="sm"
              fullWidth
              aria-label={t('contacts.detail.viewOrdersAria', { name: contact.name })}
            >
              <Icon name="Search" size={14} />
              <span>{t('contacts.detail.viewOrders')}</span>
            </LinkButton>
            <p className="text-[11px] text-[var(--color-text-muted)] leading-snug">{t('contacts.detail.searchHint')}</p>
            {sellsServices && (
              <LinkButton
                to={panelPath.bookingsOfContact(contact.id)}
                variant="outline"
                size="sm"
                fullWidth
                aria-label={t('contacts.detail.viewBookingsAria', { name: contact.name })}
              >
                <Icon name="CalendarDays" size={14} />
                <span>{t('contacts.detail.viewBookings')}</span>
              </LinkButton>
            )}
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
