import React from 'react';
import { AlertBanner, Card, ErrorState, LinkButton, Icon, Skeleton, Switch } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { ApiError } from '@/shared/api';
import { useBookingActivation, useSaveBookingActivation } from '@/shared/commerce';
import { panelPath } from '@/shared/navigation';

const OPEN_BOOKINGS_CODE = 'open_bookings_exist';

interface ServicesSectionProps {
  /** Propietario y administración declaran si el negocio vende servicios; el resto lo ve. */
  canEdit: boolean;
}

/** Declara si el negocio vende servicios con cita: de ello depende que exista la agenda (el servidor lo hace valer). */
export const ServicesSection: React.FC<ServicesSectionProps> = ({ canEdit }) => {
  const { t } = useTranslation();
  const { data, isLoading, error, refetch } = useBookingActivation();
  const save = useSaveBookingActivation();

  if (isLoading) {
    return (
      <div role="status" aria-busy="true">
        <span className="sr-only">{t('common.loading')}</span>
        <Skeleton className="h-24 w-full rounded-2xl" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <ErrorState
        title={t('storeSettings.services.loadError')}
        message={t('storeSettings.services.loadErrorMessage')}
        error={error}
        onRetry={() => void refetch()}
      />
    );
  }

  const openBookings =
    save.error instanceof ApiError && save.error.code === OPEN_BOOKINGS_CODE && typeof save.error.details?.['count'] === 'number' ? save.error.details['count'] : null;

  return (
    <Card className="max-w-2xl space-y-3">
      <div className="space-y-1">
        <h2 className="text-base font-bold text-[var(--color-text)]">{t('storeSettings.services.title')}</h2>
        <p className="text-xs text-[var(--color-text-muted)]">{t('storeSettings.services.subtitle')}</p>
      </div>
      {!canEdit && <AlertBanner variant="info" title={t('storeSettings.services.readOnly')} />}
      <Switch
        label={t('storeSettings.services.toggle')}
        description={t('storeSettings.services.toggleDescription')}
        checked={data.sellsServices}
        disabled={!canEdit || save.isPending}
        onChange={(event) => save.mutate(event.target.checked)}
      />
      {openBookings !== null ? (
        <div className="space-y-2">
          <AlertBanner variant="warning" title={t('storeSettings.services.openBookings', { count: openBookings })} />
          <LinkButton to={panelPath.bookings()} variant="outline" size="sm">
            <Icon name="CalendarDays" size={14} />
            <span>{t('storeSettings.services.goToAgenda')}</span>
          </LinkButton>
        </div>
      ) : (
        save.error && <ErrorState title={t('storeSettings.services.saveError')} message={t('storeSettings.services.saveErrorMessage')} error={save.error} />
      )}
    </Card>
  );
};
