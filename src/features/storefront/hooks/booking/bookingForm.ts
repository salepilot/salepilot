import * as z from 'zod';
import type { TranslationKey } from '@/shared/i18n/types';

type Translate = (key: TranslationKey) => string;

const PHONE = /^\+[1-9]\d{7,14}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const NOTES_MAX = 300;
const OCCURRENCES_MIN = 2;
const OCCURRENCES_MAX = 12;

/** Quita espacios, guiones y paréntesis: el servidor espera el formato internacional sin separadores. */
export const normalizePhone = (value: string): string => value.replace(/[\s()-]/g, '');

export const createBookingFormSchema = (t: Translate) =>
  z.object({
    fullName: z.string().trim().min(2, t('storefront.booking.errName')),
    phone: z.string().refine((value) => PHONE.test(normalizePhone(value.trim())), t('storefront.booking.errPhone')),
    email: z.string().trim().refine((value) => value === '' || EMAIL.test(value), t('storefront.booking.errEmail')),
    notes: z.string().trim().max(NOTES_MAX),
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

export const BOOKING_NOTES_MAX = NOTES_MAX;
export const BOOKING_OCCURRENCES = { min: OCCURRENCES_MIN, max: OCCURRENCES_MAX } as const;
