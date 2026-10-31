import * as z from 'zod';
import { BOOKING_EMAIL, BOOKING_NOTES_MAX, isValidBookingPhone, normalizePhone } from '@/shared/commerce/bookingCustomer';
import type { TranslationKey } from '@/shared/i18n/types';

type Translate = (key: TranslationKey) => string;

const OCCURRENCES_MIN = 2;
const OCCURRENCES_MAX = 12;

export { normalizePhone };

export const createBookingFormSchema = (t: Translate) =>
  z.object({
    fullName: z.string().trim().min(2, t('storefront.booking.errName')),
    phone: z.string().refine(isValidBookingPhone, t('storefront.booking.errPhone')),
    email: z.string().trim().refine((value) => value === '' || BOOKING_EMAIL.test(value), t('storefront.booking.errEmail')),
    notes: z.string().trim().max(BOOKING_NOTES_MAX),
    repeat: z.enum(['none', 'weekly', 'biweekly']),
    occurrences: z.number().int().min(OCCURRENCES_MIN).max(OCCURRENCES_MAX),
    acceptedPrivacy: z.boolean().refine((value) => value, t('storefront.booking.errPrivacy')),
  });

export type BookingFormValues = z.infer<ReturnType<typeof createBookingFormSchema>>;

export const BOOKING_FORM_DEFAULTS: BookingFormValues = {
  fullName: '',
  phone: '',
  email: '',
  notes: '',
  repeat: 'none',
  occurrences: 4,
  acceptedPrivacy: false,
};

export { BOOKING_NOTES_MAX };
export const BOOKING_OCCURRENCES = { min: OCCURRENCES_MIN, max: OCCURRENCES_MAX } as const;
