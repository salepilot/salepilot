import React from 'react';
import { Icon, TextLink } from '@/shared/ui';
import { formatDateTime, useTranslation, translateKey } from '@/shared/i18n';
import { LOCALE } from '@/shared/i18n/format.constants';
import { formatTime, formatWhen } from '@/shared/commerce/bookingTime';
import { BOOKING_STATUS_LABEL } from '@/shared/commerce/bookingLabels';
import { panelPath } from '@/shared/navigation';
import type { MessageViewModel } from '../api/mappers';

/** Separador visual entre el enlace y la hora; no se lee en voz alta. */
const SEPARATOR = '·';

const NOTICE_FRAME =
  'flex max-w-full flex-wrap items-center justify-center gap-x-2 gap-y-1 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2 text-xs text-[var(--color-text-muted)]';

interface NoticeProps {
  message: MessageViewModel;
}

const Timestamp: React.FC<NoticeProps> = ({ message }) => (
  <time dateTime={message.createdAt.toISOString()}>{formatDateTime(message.createdAt, { dateStyle: undefined, timeStyle: 'short' })}</time>
);

/**
 * Aviso de sistema de una reserva dentro del chat. Se dibuja con los campos estructurados del servidor; el asistente
 * no confirma reservas, esto solo refleja el estado real.
 */
export const BookingEventNotice: React.FC<NoticeProps> = ({ message }) => {
  const { t } = useTranslation();
  const event = message.bookingEvent;
  if (!event) return null;

  const status = translateKey(BOOKING_STATUS_LABEL[event.status]).toLocaleLowerCase(LOCALE);
  const previous = event.previousStatus ? translateKey(BOOKING_STATUS_LABEL[event.previousStatus]).toLocaleLowerCase(LOCALE) : null;
  const when = formatWhen(event.startsAt);

  const text =
    event.kind === 'created'
      ? t('conversations.bookingEvent.created', { number: event.bookingNumber, service: event.serviceName, when })
      : event.kind === 'rescheduled'
        ? t('conversations.bookingEvent.rescheduled', { number: event.bookingNumber, when })
        : previous
          ? t('conversations.bookingEvent.statusChanged', { number: event.bookingNumber, from: previous, to: status })
          : t('conversations.bookingEvent.statusNow', { number: event.bookingNumber, to: status });

  return (
    <div className="mb-4 flex w-full justify-center px-2">
      <div className={NOTICE_FRAME}>
        <Icon name="CalendarCheck" size={14} className="shrink-0 text-[var(--color-primary)]" />
        <span className="font-medium text-[var(--color-text)]">{text}</span>
        <TextLink to={panelPath.booking(event.bookingId)} className="text-xs">
          {t('conversations.bookingEvent.open')}
        </TextLink>
        <span aria-hidden="true">{SEPARATOR}</span>
        <Timestamp message={message} />
      </div>
    </div>
  );
};

/** Aviso de sistema de la lista de espera: quién entró, a quién se le ofreció un cupo y cómo terminó. */
export const WaitlistEventNotice: React.FC<NoticeProps> = ({ message }) => {
  const { t } = useTranslation();
  const event = message.waitlistEvent;
  if (!event) return null;

  const params = { service: event.serviceName, when: formatWhen(event.startsAt) };
  const text =
    event.kind === 'joined'
      ? t('conversations.waitlistEvent.joined', params)
      : event.kind === 'offered'
        ? t('conversations.waitlistEvent.offered', { ...params, time: event.offerExpiresAt ? formatTime(event.offerExpiresAt) : '' })
        : event.kind === 'offer_expired'
          ? t('conversations.waitlistEvent.offerExpired', params)
          : event.kind === 'booked'
            ? t('conversations.waitlistEvent.booked', params)
            : t('conversations.waitlistEvent.cancelled', params);

  return (
    <div className="mb-4 flex w-full justify-center px-2">
      <div className={NOTICE_FRAME}>
        <Icon name="Hourglass" size={14} className="shrink-0 text-[var(--color-primary)]" />
        <span className="font-medium text-[var(--color-text)]">{text}</span>
        {event.kind === 'booked' && event.bookingId && (
          <TextLink to={panelPath.booking(event.bookingId)} className="text-xs">
            {t('conversations.waitlistEvent.open')}
          </TextLink>
        )}
        <span aria-hidden="true">{SEPARATOR}</span>
        <Timestamp message={message} />
      </div>
    </div>
  );
};
