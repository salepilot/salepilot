import type { components } from '@salepilot/contract';
import { formatCop } from '../../../shared/money.js';
import { formatWhen, toBogotaIso } from '../domain/time.js';
import type { AgendaSettings, BookingRecord, BookingStatus, WaitlistRecord } from '../domain/types.js';
import type { BookingDeps, BookingSeller } from './ports.js';

/** Avisos de la agenda: tiempo real, hilo de la conversación y correo. Ningún texto escrito por quien reserva sale por correo. */

type BookingKind = components['schemas']['MessageBookingEvent']['kind'];
type WaitlistKind = components['schemas']['MessageWaitlistEvent']['kind'];

const STATUS_TEXT: Readonly<Record<BookingStatus, string>> = {
  pending_payment: 'pendiente de pago',
  pending_confirmation: 'pendiente de confirmación',
  confirmed: 'confirmada',
  completed: 'completada',
  no_show: 'sin asistencia',
  cancelled: 'cancelada',
  expired: 'vencida',
};

export const announceBooking = async (
  deps: BookingDeps,
  record: BookingRecord,
  kind: BookingKind,
  previousStatus: BookingStatus | null,
): Promise<void> => {
  const startsAt = toBogotaIso(record.startsAt.getTime());
  deps.notices.event(record.tenantId, {
    type: kind === 'created' ? 'booking.created' : 'booking.updated',
    data: {
      bookingId: record.id,
      bookingNumber: record.bookingNumber,
      contactId: record.contactId,
      conversationId: record.conversationId,
      kind,
      status: record.status,
      startsAt,
      occurredAt: deps.clock.now().toISOString(),
    },
  });
  if (record.conversationId === null) return;
  await deps.notices.conversation(record.tenantId, record.conversationId, {
    type: 'booking_event',
    text: `Reserva ${record.bookingNumber} ${STATUS_TEXT[record.status]}: ${record.serviceName}, ${formatWhen(record.startsAt)}.`,
    bookingEvent: {
      bookingId: record.id,
      bookingNumber: record.bookingNumber,
      kind,
      status: record.status,
      previousStatus,
      serviceName: record.serviceName,
      startsAt,
    },
  });
};

export const announceWaitlist = async (deps: BookingDeps, entry: WaitlistRecord, kind: WaitlistKind): Promise<void> => {
  const startsAt = toBogotaIso(entry.startsAt.getTime());
  const offerExpiresAt = entry.offerExpiresAt ? toBogotaIso(entry.offerExpiresAt.getTime()) : null;
  deps.notices.event(entry.tenantId, {
    type: 'waitlist.updated',
    data: {
      waitlistId: entry.id,
      contactId: entry.contactId,
      conversationId: entry.conversationId,
      status: entry.status,
      startsAt,
      occurredAt: deps.clock.now().toISOString(),
    },
  });
  if (entry.conversationId === null) return;
  await deps.notices.conversation(entry.tenantId, entry.conversationId, {
    type: 'waitlist_event',
    text: `Lista de espera de ${entry.serviceName}, ${formatWhen(entry.startsAt)}.`,
    waitlistEvent: {
      waitlistId: entry.id,
      kind,
      status: entry.status,
      serviceName: entry.serviceName,
      startsAt,
      offerExpiresAt,
      bookingId: entry.bookingId,
    },
  });
};

const sellerLines = (seller: BookingSeller): string =>
  [
    `${seller.businessName}${seller.companyName ? ` (${seller.companyName})` : ''}`,
    seller.nit ? `NIT: ${seller.nit}` : '',
    seller.address,
    seller.phone ? `Teléfono: ${seller.phone}` : '',
    seller.supportEmail ? `Atención: ${seller.supportEmail}` : '',
  ]
    .filter((line) => line !== '')
    .join('\n');

const linkTo = (storeUrl: string, path: string, token: string): string => `${storeUrl.replace(/\/+$/, '')}/${path}?token=${encodeURIComponent(token)}`;

/** Acuse de recibo de la reserva: qué, cuándo, cuánto, plazos y datos del vendedor (Ley 1480). */
export const mailBooking = (
  deps: BookingDeps,
  settings: AgendaSettings,
  records: readonly BookingRecord[],
  reason: 'created' | 'confirmed' | 'rescheduled' | 'cancelled',
): void => {
  const first = records[0];
  if (!first?.contactEmail) return;
  const subjects = {
    created: `Recibimos tu reserva ${first.bookingNumber}`,
    confirmed: `Tu reserva ${first.bookingNumber} está confirmada`,
    rescheduled: `Cambió el horario de tu reserva ${first.bookingNumber}`,
    cancelled: `Se canceló tu reserva ${first.bookingNumber}`,
  } as const;
  const token = deps.access.tokenFor('booking', first.id);
  deps.notices.mail(first.tenantId, {
    to: first.contactEmail,
    subject: subjects[reason],
    text: ({ seller, storeUrl }) =>
      [
        subjects[reason],
        '',
        `Servicio: ${first.serviceName}`,
        ...records.map((record) => `Fecha: ${formatWhen(record.startsAt)} (${record.bookingNumber})`),
        `Personas: ${first.participants}`,
        `Estado: ${STATUS_TEXT[first.status]}`,
        ...(first.paymentMode === 'none'
          ? ['Este servicio no se cobra por la tienda.']
          : [
              `Valor por cita, impuestos incluidos: ${formatCop(first.totalCop)} (impuestos: ${formatCop(first.taxAmountCop)})`,
              `A pagar en el lugar: ${formatCop(first.balanceCop)}`,
            ]),
        `Puedes cancelar hasta ${settings.cancellationWindowHours} horas antes del inicio.`,
        '',
        `Consulta o gestiona tu reserva: ${linkTo(storeUrl, `reservas/${first.id}`, token)}`,
        '',
        sellerLines(seller),
      ].join('\n'),
  });
};

export const mailWaitlist = (deps: BookingDeps, entry: WaitlistRecord, reason: 'joined' | 'offered'): void => {
  if (!entry.contactEmail) return;
  const subject = reason === 'joined' ? 'Estás en la lista de espera' : 'Se liberó un cupo para ti';
  const token = deps.access.tokenFor('waitlist', entry.id);
  deps.notices.mail(entry.tenantId, {
    to: entry.contactEmail,
    subject,
    text: ({ seller, storeUrl }) =>
      [
        subject,
        '',
        `Servicio: ${entry.serviceName}`,
        `Fecha: ${formatWhen(entry.startsAt)}`,
        reason === 'offered' && entry.offerExpiresAt
          ? `Acéptalo antes de ${formatWhen(entry.offerExpiresAt)}; después se ofrece a la siguiente persona.`
          : 'Te avisaremos si se libera un cupo. Entrar a la lista no reserva ni retiene el horario.',
        '',
        `Consulta tu lugar: ${linkTo(storeUrl, `espera/${entry.id}`, token)}`,
        '',
        sellerLines(seller),
      ].join('\n'),
  });
};
