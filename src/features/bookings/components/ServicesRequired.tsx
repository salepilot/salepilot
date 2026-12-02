import React, { useEffect, useRef } from 'react';
import { EmptyState, ErrorState, Icon, Skeleton } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { useBookingActivation, useSaveBookingActivation } from '@/shared/commerce';
import { useSession } from '@/shared/session';
import { SETUP_WRITE_ROLES } from '../model/setup.constants';

const SKELETON_BLOCKS = 2;

/**
 * La agenda solo existe para negocios que venden servicios (el servidor lo decide: `GET /bookings/activation`).
 * Si no es el caso, en lugar de la pantalla se explica por qué y quien puede (propietario o administración) la activa
 * desde aquí mismo; el resto ve a quién pedírselo.
 */
export const ServicesRequired: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { t } = useTranslation();
  const { user } = useSession();
  const { data, isLoading, error, refetch } = useBookingActivation();
  const save = useSaveBookingActivation();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const isOff = data?.sellsServices === false;
  const canActivate = SETUP_WRITE_ROLES.includes(user?.role ?? '');

  // Foco al título cuando la pantalla es solo este aviso.
  useEffect(() => {
    if (isOff) headingRef.current?.focus({ preventScroll: true });
  }, [isOff]);

  if (isLoading) {
    return (
      <div role="status" aria-busy="true" className="space-y-4">
        <span className="sr-only">{t('common.loading')}</span>
        {Array.from({ length: SKELETON_BLOCKS }, (_, index) => (
          <Skeleton key={index} className="h-32 w-full rounded-2xl" />
        ))}
      </div>
    );
  }

  if (error || !data) {
    return (
      <ErrorState
        title={t('bookingsActivation.loadError')}
        message={t('bookingsActivation.loadErrorMessage')}
        error={error}
        onRetry={() => void refetch()}
      />
    );
  }

  if (!isOff) return <>{children}</>;

  return (
    <div className="space-y-4">
      <EmptyState
        headingLevel="h1"
        headingRef={headingRef}
        icon={<Icon name="CalendarDays" size={24} />}
        title={t('bookingsActivation.offTitle')}
        description={canActivate ? t('bookingsActivation.offMessage') : t('bookingsActivation.offMessageReadOnly')}
        {...(canActivate
          ? { actionLabel: t('bookingsActivation.enable'), actionIcon: <Icon name="CalendarDays" size={16} />, onAction: () => save.mutate(true) }
          : {})}
      />
      {save.error && <ErrorState title={t('bookingsActivation.saveError')} message={t('bookingsActivation.saveErrorMessage')} error={save.error} />}
    </div>
  );
};
