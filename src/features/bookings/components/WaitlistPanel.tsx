import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ApiError } from '@/shared/api';
import { AlertBanner, Badge, Button, Card, Dialog, EmptyState, ErrorState, Icon, IconButton, Select, Skeleton } from '@/shared/ui';
import { useTranslation, translateKey } from '@/shared/i18n';
import { formatTime, formatWhen } from '@/shared/commerce/bookingTime';
import { WAITLIST_STATUS_LABEL } from '@/shared/commerce/bookingLabels';
import { panelPath } from '@/shared/navigation';
import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import { useRemoveFromWaitlist, useWaitlistList, type WaitlistEntry, type WaitlistStatus } from '../api/useAgendaData';
import { useBookingSettings } from '../api/useAgendaSetup';

const STATUS_PARAM = 'waitStatus';
const STATUSES: readonly WaitlistStatus[] = ['waiting', 'offered', 'booked', 'expired', 'cancelled'];
const BADGE_VARIANT: Record<WaitlistStatus, 'primary' | 'success' | 'warning' | 'danger' | 'neutral'> = {
  waiting: 'warning',
  offered: 'primary',
  booked: 'success',
  expired: 'neutral',
  cancelled: 'danger',
};

interface WaitlistPanelProps {
  /** Retirar a alguien es una acción de operación; el servidor exige owner, admin o agente. */
  canEdit: boolean;
}

/** Personas esperando un horario lleno. Ofrecer el cupo y vencerlo lo hace el servidor; el panel solo puede retirar a alguien. */
export const WaitlistPanel: React.FC<WaitlistPanelProps> = ({ canEdit }) => {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const status = STATUSES.find((candidate) => candidate === searchParams.get(STATUS_PARAM));
  const settings = useBookingSettings();
  const waitlistEnabled = settings.data?.waitlistEnabled ?? true;
  const { data, isLoading, isError, error, refetch, hasNextPage, fetchNextPage, isFetchingNextPage } = useWaitlistList(status);
  const remove = useRemoveFromWaitlist();
  const [confirming, setConfirming] = useState<WaitlistEntry | null>(null);
  const [notice, setNotice] = useState('');
  const entries = data?.pages.flatMap((page) => page.items) ?? [];

  const setStatus = (value: string) =>
    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        if (value) next.set(STATUS_PARAM, value);
        else next.delete(STATUS_PARAM);
        return next;
      },
      { replace: true },
    );

  const leave = async (entry: WaitlistEntry) => {
    try {
      await remove.mutateAsync(entry.id);
      setConfirming(null);
      setNotice(t('bookingsWaitlist.leftOk'));
    } catch {
      // El error queda en remove.error y se muestra dentro del diálogo.
    }
  };

  const canLeave = (entry: WaitlistEntry): boolean => canEdit && (entry.status === 'waiting' || entry.status === 'offered');

  return (
    <section aria-labelledby="waitlist-title" className="space-y-4">
      <div>
        <h2 id="waitlist-title" className="text-lg font-bold text-[var(--color-text)]">
          {t('bookingsWaitlist.title')}
        </h2>
        <p className="text-sm text-[var(--color-text-muted)]">{t('bookingsWaitlist.subtitle')}</p>
      </div>
      {!canEdit && <AlertBanner variant="info" title={t('bookingsSetup.common.readOnly')} />}
      {!waitlistEnabled && (
        <AlertBanner variant="info" title={t('bookingsWaitlist.disabledTitle')}>
          <p className="text-sm">{t('bookingsWaitlist.disabledDesc')}</p>
        </AlertBanner>
      )}

      <div className="max-w-xs">
        <Select
          value={status ?? ''}
          onChange={(event) => setStatus(event.target.value)}
          aria-label={t('bookingsWaitlist.statusFilter')}
          options={[{ label: t('bookingsWaitlist.allStatuses'), value: '' }, ...STATUSES.map((value) => ({ label: translateKey(WAITLIST_STATUS_LABEL[value]), value }))]}
        />
      </div>

      <p role="status" aria-live="polite" className="text-sm font-medium text-[var(--color-success-text)]">
        {notice}
      </p>

      {isLoading ? (
        <div role="status" aria-busy="true" className="space-y-3">
          <span className="sr-only">{t('common.loading')}</span>
          {[1, 2, 3].map((item) => (
            <Skeleton key={item} className="h-20 w-full rounded-xl" />
          ))}
        </div>
      ) : isError ? (
        <ErrorState error={error} title={t('bookingsWaitlist.loadError')} message={t('bookingsWaitlist.loadErrorDesc')} onRetry={() => void refetch()} />
      ) : entries.length === 0 ? (
        status ? (
          <EmptyState headingLevel="h3" title={t('bookingsWaitlist.emptyFilteredTitle')} description={t('bookingsWaitlist.emptyFilteredDesc')} actionLabel={t('bookings.filters.clear')} actionIcon={<Icon name="FunnelX" size={14} />} onAction={() => setStatus('')} />
        ) : (
          <EmptyState headingLevel="h3" title={t('bookingsWaitlist.emptyTitle')} description={t('bookingsWaitlist.emptyDesc')} />
        )
      ) : (
        <ul className={RESPONSIVE_GRID.entity}>
          {entries.map((entry) => (
            <li key={entry.id}>
              <Card className="flex h-full flex-col justify-between gap-3 p-4">
                <div className="space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="min-w-0 truncate text-sm font-semibold text-[var(--color-text)]" title={entry.contactName}>
                      {entry.contactName}
                    </h3>
                    <Badge variant={BADGE_VARIANT[entry.status]} className="shrink-0 font-medium">
                      {translateKey(WAITLIST_STATUS_LABEL[entry.status])}
                    </Badge>
                  </div>
                  <p className="text-xs text-[var(--color-text-muted)]">{entry.serviceName}</p>
                  {entry.professionalName && (
                    <p className="flex items-center gap-1.5 text-xs text-[var(--color-text-muted)]">
                      <Icon name="UserRound" size={14} className="shrink-0" />
                      <span>{entry.professionalName}</span>
                    </p>
                  )}
                  <p className="flex items-center gap-1.5 text-xs capitalize text-[var(--color-text)]">
                    <Icon name="CalendarClock" size={14} className="shrink-0 text-[var(--color-primary)]" />
                    <span>{formatWhen(entry.startsAt)}</span>
                  </p>
                  {entry.position && (
                    <p className="text-xs text-[var(--color-text-muted)]">
                      {t('bookingsWaitlist.position')}: {entry.position}
                    </p>
                  )}
                  {entry.status === 'offered' && entry.offerExpiresAt && (
                    <p className="text-xs font-medium text-[var(--color-text)]">{t('bookingsWaitlist.offerUntil', { time: formatTime(entry.offerExpiresAt) })}</p>
                  )}
                </div>
                <div className="flex items-center justify-end gap-2">
                  {entry.bookingId && (
                    <Link to={panelPath.booking(entry.bookingId)} className="text-xs font-medium text-[var(--color-primary)] underline underline-offset-2">
                      {t('bookingsWaitlist.viewBooking')}
                    </Link>
                  )}
                  {canLeave(entry) && (
                    <IconButton
                      variant="outline"
                      data-write
                      aria-label={t('bookingsWaitlist.leaveOf', { name: entry.contactName })}
                      title={t('bookingsWaitlist.leaveOf', { name: entry.contactName })}
                      icon={<Icon name="UserMinus" size={16} />}
                      onClick={() => {
                        remove.reset();
                        setConfirming(entry);
                      }}
                    />
                  )}
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}

      {hasNextPage && (
        <div className="flex justify-center">
          <Button variant="outline" onClick={() => void fetchNextPage()} isLoading={isFetchingNextPage}>
            <Icon name="ChevronDown" size={16} />
            <span>{t('bookingsWaitlist.loadMore')}</span>
          </Button>
        </div>
      )}

      {confirming && (
        <Dialog isOpen onClose={() => setConfirming(null)} title={t('bookingsWaitlist.leaveTitle')} description={t('bookingsWaitlist.leaveMessage')} maxWidth="sm" dismissible={false}>
          <div className="space-y-4">
            {remove.error && (
              <AlertBanner
                variant="warning"
                title={remove.error instanceof ApiError && remove.error.code === 'invalid_transition' ? t('bookingsWaitlist.errInvalidTransition') : t('bookingsWaitlist.actionError')}
              >
                {!(remove.error instanceof ApiError && remove.error.code === 'invalid_transition') && <p className="text-sm">{t('bookingsWaitlist.actionErrorDesc')}</p>}
              </AlertBanner>
            )}
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end">
              <Button variant="secondary" onClick={() => setConfirming(null)}>
                <Icon name="X" size={16} />
                <span>{t('bookingsWaitlist.keep')}</span>
              </Button>
              <Button variant="danger" isLoading={remove.isPending} onClick={() => void leave(confirming)}>
                <Icon name="UserMinus" size={16} />
                <span>{t('bookingsWaitlist.leave')}</span>
              </Button>
            </div>
          </div>
        </Dialog>
      )}
    </section>
  );
};
