import type { components } from '@salepilot/contract';
import type { TranslationKey } from '../i18n/types';

type Schemas = components['schemas'];

/** Etiqueta de cada estado de una reserva, compartida por la agenda y los avisos del chat. */
export const BOOKING_STATUS_LABEL: Readonly<Record<Schemas['BookingStatus'], TranslationKey>> = {
  pending_payment: 'bookings.status.pending_payment',
  pending_confirmation: 'bookings.status.pending_confirmation',
  confirmed: 'bookings.status.confirmed',
  completed: 'bookings.status.completed',
  no_show: 'bookings.status.no_show',
  cancelled: 'bookings.status.cancelled',
  expired: 'bookings.status.expired',
};

/** Forma de cobro configurada para el servicio. */
export const BOOKING_PAYMENT_MODE_LABEL: Readonly<Record<Schemas['BookingPaymentMode'], TranslationKey>> = {
  none: 'bookingsSetup.services.payment.none',
  on_site: 'bookingsSetup.services.payment.on_site',
  online: 'bookingsSetup.services.payment.online',
  deposit: 'bookingsSetup.services.payment.deposit',
};

export const BOOKING_PAYMENT_LABEL: Readonly<Record<Schemas['BookingPaymentStatus'], TranslationKey>> = {
  not_required: 'bookings.payment.not_required',
  pending: 'bookings.payment.pending',
  deposit_pending: 'bookings.payment.deposit_pending',
  deposit_paid: 'bookings.payment.deposit_paid',
  paid: 'bookings.payment.paid',
  pay_on_site: 'bookings.payment.pay_on_site',
  failed: 'bookings.payment.failed',
  expired: 'bookings.payment.expired',
  partially_refunded: 'bookings.payment.partially_refunded',
  refunded: 'bookings.payment.refunded',
};

export const BOOKING_SOURCE_LABEL: Readonly<Record<Schemas['Booking']['source'], TranslationKey>> = {
  store: 'bookings.source.store',
  assistant: 'bookings.source.assistant',
  panel: 'bookings.source.panel',
};

export const WAITLIST_STATUS_LABEL: Readonly<Record<Schemas['WaitlistStatus'], TranslationKey>> = {
  waiting: 'bookingsWaitlist.status.waiting',
  offered: 'bookingsWaitlist.status.offered',
  booked: 'bookingsWaitlist.status.booked',
  expired: 'bookingsWaitlist.status.expired',
  cancelled: 'bookingsWaitlist.status.cancelled',
};
