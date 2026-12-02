import * as z from 'zod';
import { BOOKING_EMAIL, BOOKING_NOTES_MAX, VENUE_FIELDS, isValidBookingPhone, normalizePhone } from '@/shared/commerce/bookingCustomer';
import type { TranslationKey } from '@/shared/i18n/types';

type Translate = (key: TranslationKey) => string;

const OCCURRENCES_MIN = 2;
const OCCURRENCES_MAX = 12;

export { normalizePhone };

const VENUE_ADDRESS = { min: 5, max: 200 } as const;
const VENUE_CITY = { min: 2, max: 80 } as const;
const VENUE_REFERENCE_MAX = 120;

/** `requiresVenue`: el servicio es un evento y hay que decir dónde se hace. */
export const createBookingFormSchema = (t: Translate, options: { requiresVenue?: boolean } = {}) =>
  z
    .object({
    fullName: z.string().trim().min(2, t('storefront.booking.errName')),
    phone: z.string().refine(isValidBookingPhone, t('storefront.booking.errPhone')),
    email: z.string().trim().refine((value) => value === '' || BOOKING_EMAIL.test(value), t('storefront.booking.errEmail')),
    notes: z.string().trim().max(BOOKING_NOTES_MAX),
    repeat: z.enum(['none', 'weekly', 'biweekly']),
    occurrences: z.number().int().min(OCCURRENCES_MIN).max(OCCURRENCES_MAX),
    venueAddress: z.string().trim().max(VENUE_ADDRESS.max),
    venueCity: z.string().trim().max(VENUE_CITY.max),
    venueReference: z.string().trim().max(VENUE_REFERENCE_MAX),
    acceptedPrivacy: z.boolean().refine((value) => value, t('storefront.booking.errPrivacy')),
  })
  .superRefine((value, context) => {
    if (!options.requiresVenue) return;
    if (value.venueAddress.length < VENUE_ADDRESS.min) context.addIssue({ code: 'custom', path: [VENUE_FIELDS.address], message: t('storefront.booking.errVenueAddress') });
    if (value.venueCity.length < VENUE_CITY.min) context.addIssue({ code: 'custom', path: [VENUE_FIELDS.city], message: t('storefront.booking.errVenueCity') });
  });

export type BookingFormValues = z.infer<ReturnType<typeof createBookingFormSchema>>;

export const BOOKING_FORM_DEFAULTS: BookingFormValues = {
  fullName: '',
  phone: '',
  email: '',
  notes: '',
  repeat: 'none',
  occurrences: 4,
  venueAddress: '',
  venueCity: '',
  venueReference: '',
  acceptedPrivacy: false,
};

export { BOOKING_NOTES_MAX, VENUE_ADDRESS, VENUE_CITY, VENUE_REFERENCE_MAX };
export const BOOKING_OCCURRENCES = { min: OCCURRENCES_MIN, max: OCCURRENCES_MAX } as const;
