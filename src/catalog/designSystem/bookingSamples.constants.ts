import { addDaysToKey } from '@/shared/commerce/bookingTime';
import type { PickerSlot } from '@/shared/ui/commerce/organisms/BookingSlotPicker';

/** Datos de muestra del catálogo: no son horarios ni precios de ningún negocio real. */

const OFFSET = '-05:00';
const SAMPLE_HOURS = ['09:00', '10:30', '14:00', '16:30'] as const;
const SAMPLE_DAYS = 5;

/** Horarios de lunes a viernes de la semana mostrada: uno lleno (con lista de espera) y otro casi agotado. */
export const buildSampleBookingSlots = (weekStart: string): PickerSlot[] =>
  Array.from({ length: SAMPLE_DAYS }, (_, day) => addDaysToKey(weekStart, day)).flatMap((key, dayIndex) =>
    SAMPLE_HOURS.map((hour, hourIndex): PickerSlot => {
      const isFull = dayIndex === 1 && hourIndex === 0;
      return {
        startsAt: `${key}T${hour}:00${OFFSET}`,
        remainingCapacity: isFull ? 0 : hourIndex === 3 ? 2 : 6,
        canJoinWaitlist: isFull,
      };
    }),
  );

export const DS_SAMPLE_BOOKING_QUOTE = {
  totalCop: 380000,
  depositCop: 114000,
  balanceCop: 266000,
  paymentMode: 'deposit',
  depositPercent: 30,
} as const;
