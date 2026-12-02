import type { components } from '@/shared/api';
import { amountsFor, type CreateResult } from './domain';
import type { BookingRecord, BookingState, WaitlistRecord } from './state';
import { HOUR_MS, toBogotaIso } from './time';
import { db } from '../db';

type Schemas = components['schemas'];

const CANCELLABLE: readonly string[] = ['pending_payment', 'pending_confirmation', 'confirmed'];
const RESCHEDULABLE: readonly string[] = ['pending_confirmation', 'confirmed'];

/** La reserva del panel: sin los campos que solo conoce el servidor. */
export const toPanelBooking = (record: BookingRecord): Schemas['Booking'] => {
  const copy: Record<string, unknown> = { ...record };
  delete copy['accessToken'];
  delete copy['holdExpiresAt'];
  delete copy['createdAtMs'];
  return copy as Schemas['Booking'];
};

export interface BookingWindow {
  canCancel: boolean;
  cancelDeadlineMs: number;
  canReschedule: boolean;
  rescheduleDeadlineMs: number;
  reschedulesRemaining: number;
}

/** Lo que el servidor decide sobre plazos; la tienda solo lo muestra. */
export const windowOf = (state: BookingState, record: BookingRecord, now: number): BookingWindow => {
  const startMs = Date.parse(record.startsAt);
  const { cancellationWindowHours, rescheduleWindowHours, maxReschedulesPerBooking } = state.settings;
  const cancelDeadlineMs = startMs - cancellationWindowHours * HOUR_MS;
  const rescheduleDeadlineMs = startMs - rescheduleWindowHours * HOUR_MS;
  return {
    canCancel: CANCELLABLE.includes(record.status) && now <= cancelDeadlineMs,
    cancelDeadlineMs,
    canReschedule: RESCHEDULABLE.includes(record.status) && maxReschedulesPerBooking > 0 && record.rescheduleCount < maxReschedulesPerBooking && now <= rescheduleDeadlineMs,
    rescheduleDeadlineMs,
    reschedulesRemaining: Math.max(0, maxReschedulesPerBooking - record.rescheduleCount),
  };
};

export const toStoreBooking = (state: BookingState, record: BookingRecord, now: number): Schemas['StoreBooking'] => {
  const window = windowOf(state, record, now);
  return {
    id: record.id,
    bookingNumber: record.bookingNumber,
    status: record.status,
    serviceName: record.serviceName,
    serviceSlug: db.products.find((product) => product.id === record.productId)?.slug ?? '',
    startsAt: record.startsAt,
    endsAt: record.endsAt,
    participants: record.participants,
    professionalName: record.professionalName,
    totalCop: record.totalCop,
    depositCop: record.depositCop,
    balanceCop: record.balanceCop,
    paymentMode: record.paymentMode,
    paymentStatus: record.paymentStatus,
    canCancel: window.canCancel,
    cancelDeadline: window.canCancel ? toBogotaIso(window.cancelDeadlineMs) : null,
    canReschedule: window.canReschedule,
    rescheduleDeadline: window.canReschedule ? toBogotaIso(window.rescheduleDeadlineMs) : null,
    reschedulesRemaining: window.reschedulesRemaining,
    seriesId: record.seriesId,
    seriesIndex: record.seriesIndex,
    seriesTotal: record.seriesTotal,
    notes: record.notes,
    venue: record.venue ?? null,
    createdAt: record.createdAt,
  };
};

export const storeCreatedOf = (state: BookingState, result: Pick<CreateResult, 'records' | 'seriesId' | 'paymentUrl'>, now: number): Schemas['StoreBookingCreated'] => {
  const [first] = result.records;
  if (!first) throw new Error('Reserva sin ocurrencias');
  const bookings = result.records.map((record) => toStoreBooking(state, record, now));
  const firstBooking = bookings[0];
  if (!firstBooking) throw new Error('Reserva sin ocurrencias');
  return {
    booking: firstBooking,
    series:
      result.seriesId && first.seriesTotal
        ? { id: result.seriesId, frequency: seriesFrequency(state, first), occurrences: first.seriesTotal, bookings }
        : null,
    bookingAccessToken: first.accessToken,
    paymentUrl: result.paymentUrl,
  };
};

/** La frecuencia se deduce de la distancia entre las dos primeras ocurrencias de la serie. */
const seriesFrequency = (state: BookingState, first: BookingRecord): 'weekly' | 'biweekly' => {
  const second = state.bookings.find((booking) => booking.seriesId === first.seriesId && booking.seriesIndex === 2);
  if (!second) return 'weekly';
  return Date.parse(second.startsAt) - Date.parse(first.startsAt) >= 14 * 24 * HOUR_MS ? 'biweekly' : 'weekly';
};

/** Lugar en la fila para el mismo horario; `null` si ya no espera. */
export const positionOf = (state: BookingState, entry: WaitlistRecord): number | null => {
  if (entry.status !== 'waiting' && entry.status !== 'offered') return null;
  const line = state.waitlist
    .filter((candidate) => candidate.productId === entry.productId && candidate.startsAt === entry.startsAt && (candidate.status === 'waiting' || candidate.status === 'offered'))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  return line.findIndex((candidate) => candidate.id === entry.id) + 1 || null;
};

export const toPanelWaitlist = (state: BookingState, entry: WaitlistRecord): Schemas['WaitlistEntry'] => {
  const copy: Record<string, unknown> = { ...entry, position: positionOf(state, entry) };
  delete copy['accessToken'];
  return copy as Schemas['WaitlistEntry'];
};

export const toStoreWaitlist = (state: BookingState, entry: WaitlistRecord): Schemas['StoreWaitlistEntry'] => ({
  id: entry.id,
  status: entry.status,
  serviceName: entry.serviceName,
  startsAt: entry.startsAt,
  endsAt: entry.endsAt,
  participants: entry.participants,
  professionalName: entry.professionalName,
  position: positionOf(state, entry),
  offerExpiresAt: entry.offerExpiresAt,
  bookingId: entry.bookingId,
  createdAt: entry.createdAt,
});

export const quoteOf = (state: BookingState, productId: string, participants: number): Schemas['StoreQuote'] | null => {
  const product = db.products.find((candidate) => candidate.id === productId);
  const config = state.services[productId];
  if (!product || !config) return null;
  const amounts = amountsFor(config, product.priceCop, participants);
  return { participants, ...amounts };
};
