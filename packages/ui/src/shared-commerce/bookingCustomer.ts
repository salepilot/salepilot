/** Teléfono internacional (+57…): el formato que exige el contrato de reservas. */
export const BOOKING_PHONE = /^\+[1-9]\d{7,14}$/;
export const BOOKING_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const BOOKING_NOTES_MAX = 300;

/** Quita espacios, guiones y paréntesis: el servidor espera el formato internacional sin separadores. */
export const normalizePhone = (value: string): string => value.replace(/[\s()-]/g, '');

export const isValidBookingPhone = (value: string): boolean => BOOKING_PHONE.test(normalizePhone(value.trim()));

/** Campos del lugar de un evento en los formularios de reserva (identificadores, no texto visible). */
export const VENUE_FIELDS = { address: 'venueAddress', city: 'venueCity' } as const;
