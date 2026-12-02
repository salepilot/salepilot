import type { components } from '@salepilot/contract';
import { windowOf } from '../domain/rules.js';
import { toBogotaIso } from '../domain/time.js';
import type { AgendaSettings, BookingRecord, ProfessionalRecord, WaitlistRecord } from '../domain/types.js';
import type { BookingDeps } from './ports.js';

type Schemas = components['schemas'];

const iso = (at: Date): string => toBogotaIso(at.getTime());

export const toPanelBooking = (record: BookingRecord): Schemas['Booking'] => ({
  id: record.id,
  bookingNumber: record.bookingNumber,
  status: record.status,
  productId: record.productId,
  serviceName: record.serviceName,
  startsAt: iso(record.startsAt),
  endsAt: iso(record.endsAt),
  participants: record.participants,
  contactId: record.contactId,
  contactName: record.contactName,
  contactPhone: record.contactPhone,
  notes: record.notes,
  venue: record.venue ?? null,
  source: record.source,
  conversationId: record.conversationId,
  totalCop: record.totalCop,
  paymentMode: record.paymentMode,
  paymentStatus: record.paymentStatus,
  professionalId: record.professionalId,
  professionalName: record.professionalName,
  seriesId: record.seriesId,
  seriesIndex: record.seriesIndex,
  seriesTotal: record.seriesTotal,
  rescheduleCount: record.rescheduleCount,
  depositCop: record.depositCop,
  balanceCop: record.balanceCop,
  refundedCop: record.refundedCop,
  cancelledBy: record.cancelledBy,
  cancelReason: record.cancelReason,
  createdAt: record.createdAt.toISOString(),
  updatedAt: record.updatedAt.toISOString(),
});

export const toStoreBooking = (settings: AgendaSettings, record: BookingRecord, now: Date): Schemas['StoreBooking'] => {
  const window = windowOf(settings, record, now);
  return {
    id: record.id,
    bookingNumber: record.bookingNumber,
    status: record.status,
    serviceName: record.serviceName,
    serviceSlug: record.productSlug,
    startsAt: iso(record.startsAt),
    endsAt: iso(record.endsAt),
    participants: record.participants,
    professionalName: record.professionalName,
    totalCop: record.totalCop,
    depositCop: record.depositCop,
    balanceCop: record.balanceCop,
    paymentMode: record.paymentMode,
    paymentStatus: record.paymentStatus,
    canCancel: window.canCancel,
    cancelDeadline: window.canCancel ? iso(window.cancelDeadline) : null,
    canReschedule: window.canReschedule,
    rescheduleDeadline: window.canReschedule ? iso(window.rescheduleDeadline) : null,
    reschedulesRemaining: window.reschedulesRemaining,
    seriesId: record.seriesId,
    seriesIndex: record.seriesIndex,
    seriesTotal: record.seriesTotal,
    notes: record.notes,
    venue: record.venue ?? null,
    createdAt: record.createdAt.toISOString(),
  };
};

export const toStoreCreated = (
  deps: BookingDeps,
  settings: AgendaSettings,
  records: readonly BookingRecord[],
  now: Date,
): Schemas['StoreBookingCreated'] => {
  const sorted = [...records].sort((a, b) => (a.seriesIndex ?? 0) - (b.seriesIndex ?? 0));
  const first = sorted[0];
  if (!first) throw new Error('Reserva sin ocurrencias.');
  const bookings = sorted.map((record) => toStoreBooking(settings, record, now));
  return {
    booking: toStoreBooking(settings, first, now),
    series:
      first.seriesId !== null && first.seriesFrequency !== null && first.seriesTotal !== null
        ? { id: first.seriesId, frequency: first.seriesFrequency, occurrences: first.seriesTotal, bookings }
        : null,
    bookingAccessToken: deps.access.tokenFor('booking', first.id),
    // Sin cobro en línea de reservas no hay pasarela a la que enviar a la persona.
    paymentUrl: null,
  };
};

/** Lugar en la fila para ese horario; `null` si ya no espera. `line` son las entradas activas por orden de llegada. */
export const positionIn = (line: readonly WaitlistRecord[], entry: WaitlistRecord): number | null => {
  if (entry.status !== 'waiting' && entry.status !== 'offered') return null;
  const same = line.filter((item) => item.productId === entry.productId && item.startsAt.getTime() === entry.startsAt.getTime());
  const index = same.findIndex((item) => item.id === entry.id);
  return index < 0 ? null : index + 1;
};

export const toPanelWaitlist = (line: readonly WaitlistRecord[], entry: WaitlistRecord): Schemas['WaitlistEntry'] => ({
  id: entry.id,
  status: entry.status,
  productId: entry.productId,
  serviceName: entry.serviceName,
  startsAt: iso(entry.startsAt),
  endsAt: iso(entry.endsAt),
  participants: entry.participants,
  professionalId: entry.professionalId,
  professionalName: entry.professionalName,
  contactId: entry.contactId,
  contactName: entry.contactName,
  contactPhone: entry.contactPhone,
  position: positionIn(line, entry),
  offerExpiresAt: entry.offerExpiresAt ? iso(entry.offerExpiresAt) : null,
  bookingId: entry.bookingId,
  conversationId: entry.conversationId,
  createdAt: entry.createdAt.toISOString(),
  updatedAt: entry.updatedAt.toISOString(),
});

export const toStoreWaitlist = (line: readonly WaitlistRecord[], entry: WaitlistRecord): Schemas['StoreWaitlistEntry'] => ({
  id: entry.id,
  status: entry.status,
  serviceName: entry.serviceName,
  startsAt: iso(entry.startsAt),
  endsAt: iso(entry.endsAt),
  participants: entry.participants,
  professionalName: entry.professionalName,
  position: positionIn(line, entry),
  offerExpiresAt: entry.offerExpiresAt ? iso(entry.offerExpiresAt) : null,
  bookingId: entry.bookingId,
  createdAt: entry.createdAt.toISOString(),
});

export const toProfessional = (record: ProfessionalRecord): Schemas['BookingProfessional'] => ({
  id: record.id,
  name: record.name,
  isActive: record.isActive,
  weeklyHours: record.weeklyHours,
  closures: record.closures,
  createdAt: record.createdAt.toISOString(),
});
