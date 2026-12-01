import { ApiError } from '@/shared/api';
import { formatWhen } from '@/shared/commerce/bookingTime';
import type { TranslationKey } from '@/shared/i18n/types';

type Translate = (key: TranslationKey, params?: Record<string, string | number>) => string;

export interface BookingErrorView {
  /** Mensaje para la persona, en español. `null` si el error no es de negocio (se muestra el genérico con el requestId). */
  message: string | null;
  /** El horario cambió: hay que volver a pedir la disponibilidad y elegir otro. */
  refreshSlots: boolean;
}

const unavailableDates = (error: ApiError): string => {
  const raw = error.details?.['unavailable'];
  return Array.isArray(raw) ? raw.filter((item): item is string => typeof item === 'string').map(formatWhen).join('; ') : '';
};

/** Traduce los códigos de error de reservas del servidor a un mensaje claro y a la acción que corresponde. */
export const bookingErrorView = (error: unknown, t: Translate): BookingErrorView => {
  if (!(error instanceof ApiError)) return { message: null, refreshSlots: false };
  switch (error.code) {
    case 'slot_unavailable':
      return { message: t('storefront.booking.errSlotUnavailable'), refreshSlots: true };
    case 'series_slot_unavailable':
      return { message: t('storefront.booking.errSeries', { dates: unavailableDates(error) }), refreshSlots: true };
    case 'outside_booking_window':
      return { message: t('storefront.booking.errWindow'), refreshSlots: true };
    case 'slot_available':
      return { message: t('storefront.booking.errSlotAvailable'), refreshSlots: true };
    case 'too_many_pending_bookings':
      return { message: t('storefront.booking.errTooManyOpen'), refreshSlots: false };
    case 'waitlist_disabled':
      return { message: t('storefront.booking.errWaitlistOff'), refreshSlots: true };
    default:
      return { message: null, refreshSlots: false };
  }
};
