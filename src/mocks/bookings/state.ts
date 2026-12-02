import type { components } from '@/shared/api';
import { contactIdAt, contactNameAt, contactPhoneAt } from '../fixtures/contactIdentity';
import { DAY_MS, HOUR_MS, addDaysToKey, dateKeyOf, dateKeyStart, toBogotaIso, weekdayOfKey } from './time';

type Schemas = components['schemas'];

export type BookingSettings = Schemas['BookingSettings'];
export type BookableServiceConfig = Schemas['BookableServiceUpdate'] & { updatedAt: string };
export type BookingProfessional = Schemas['BookingProfessional'];
export type Booking = Schemas['Booking'];
export type BookingStatus = Schemas['BookingStatus'];
export type WaitlistEntry = Schemas['WaitlistEntry'];

/** Reserva del panel más lo que solo conoce el servidor. */
export interface BookingRecord extends Booking {
  accessToken: string;
  holdExpiresAt: string | null;
  createdAtMs: number;
}

export interface WaitlistRecord extends Omit<WaitlistEntry, 'position'> {
  accessToken: string;
}

export interface BookingState {
  /** Lo que declaró el negocio sobre si vende servicios con cita; `null` mientras nadie lo declare (se deduce). */
  sellsServicesDeclared: boolean | null;
  settings: BookingSettings;
  /** Configuración de reserva por id de producto. */
  services: Record<string, BookableServiceConfig>;
  professionals: BookingProfessional[];
  bookings: BookingRecord[];
  waitlist: WaitlistRecord[];
  /** Respuestas ya dadas por clave de idempotencia (`<ámbito>:<clave>`). */
  idempotency: Map<string, unknown>;
  /** Sesiones de consulta concedidas: `booking:<id>` o `waitlist:<id>`. */
  sessions: Set<string>;
  counters: { booking: number; series: number; waitlist: number; professional: number; closure: number; contact: number };
  /** Simula la pasarela: un pago en línea pendiente se confirma solo pasado este tiempo. */
  autoPayAfterMs: number | null;
}

type ProductLike = { id: string; slug: string; priceCop: number };

const WEEKDAY_INTERVALS: Schemas['BookingInterval'][] = [
  { start: '09:00', end: '12:00' },
  { start: '14:00', end: '18:00' },
];
const SATURDAY_INTERVALS: Schemas['BookingInterval'][] = [{ start: '09:00', end: '13:00' }];

const weeklyHours = (): Schemas['BookingDayHours'][] =>
  [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({
    weekday,
    intervals: weekday <= 5 ? WEEKDAY_INTERVALS.map((i) => ({ ...i })) : weekday === 6 ? SATURDAY_INTERVALS.map((i) => ({ ...i })) : [],
  }));

const createSettings = (): BookingSettings => ({
  version: 1,
  timezone: 'America/Bogota',
  slotIntervalMinutes: 30,
  leadTimeMinutes: 120,
  horizonDays: 60,
  confirmationMode: 'automatic',
  cancellationWindowHours: 24,
  rescheduleWindowHours: 24,
  maxReschedulesPerBooking: 2,
  paymentHoldMinutes: 15,
  waitlistEnabled: true,
  waitlistOfferMinutes: 60,
  weeklyHours: weeklyHours(),
  closures: [],
});

const createProfessionals = (): BookingProfessional[] => [
  { id: 'pro_201', name: 'Camila Rojas', isActive: true, weeklyHours: null, closures: [], createdAt: '2026-10-01T12:00:00Z' },
  {
    id: 'pro_202',
    name: 'Andrés Salazar',
    isActive: true,
    // Atiende de martes a sábado por la mañana.
    weeklyHours: [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({
      weekday,
      intervals: weekday >= 2 && weekday <= 6 ? [{ start: '09:00', end: '12:00' }] : [],
    })),
    closures: [],
    createdAt: '2026-10-01T12:00:00Z',
  },
];

/** Configuración de reserva de los servicios de demostración del catálogo, por slug. */
const SERVICE_SEEDS: Record<string, Omit<BookableServiceConfig, 'updatedAt'>> = {
  'taller-manualidades-ninos': {
    isEnabled: true,
    durationMinutes: 90,
    bufferMinutes: 15,
    capacityPerSlot: 8,
    maxParticipantsPerBooking: 4,
    paymentMode: 'online',
    depositPercent: null,
    professionalIds: [],
    allowsRecurrence: false,
  },
  'asesoria-personalizada-regalos': {
    isEnabled: true,
    durationMinutes: 30,
    bufferMinutes: 0,
    capacityPerSlot: 1,
    maxParticipantsPerBooking: 1,
    paymentMode: 'none',
    depositPercent: null,
    professionalIds: ['pro_201', 'pro_202'],
    allowsRecurrence: true,
  },
  'sala-fiestas-infantiles': {
    isEnabled: true,
    durationMinutes: 120,
    bufferMinutes: 30,
    capacityPerSlot: 1,
    maxParticipantsPerBooking: 1,
    paymentMode: 'deposit',
    depositPercent: 30,
    professionalIds: [],
    allowsRecurrence: false,
  },
  'club-juego-semanal': {
    isEnabled: true,
    durationMinutes: 60,
    bufferMinutes: 0,
    capacityPerSlot: 6,
    maxParticipantsPerBooking: 3,
    paymentMode: 'on_site',
    depositPercent: null,
    professionalIds: [],
    allowsRecurrence: true,
  },
};

const IVA_RATE = 1.19;

/** Reserva sembrada: el taller de una próxima mañana queda lleno para probar la lista de espera. */
const seedBookings = (services: Record<string, BookableServiceConfig>, products: ProductLike[], now: number): BookingRecord[] => {
  const taller = products.find((product) => product.slug === 'taller-manualidades-ninos');
  if (!taller) return [];
  // Primer día hábil que empiece al menos 3 días después de hoy.
  let key = addDaysToKey(dateKeyOf(now), 3);
  while (weekdayOfKey(key) > 5) key = addDaysToKey(key, 1);
  const startMs = dateKeyStart(key) + 10 * HOUR_MS;
  const config = services[taller.id];
  const duration = config?.durationMinutes ?? 90;
  /** Las reservas de ejemplo pertenecen a contactos que existen en Contactos (mismo id, nombre y teléfono). */
  const make = (index: number, participants: number, contactIndex: number): BookingRecord => {
    const totalCop = taller.priceCop * participants;
    return {
      id: `bk_seed_${index}`,
      bookingNumber: `RES-${String(index).padStart(6, '0')}`,
      status: 'confirmed',
      productId: taller.id,
      serviceName: 'Taller de manualidades para niños',
      startsAt: toBogotaIso(startMs),
      endsAt: toBogotaIso(startMs + duration * 60000),
      participants,
      professionalId: null,
      professionalName: null,
      contactId: contactIdAt(contactIndex),
      contactName: contactNameAt(contactIndex),
      contactPhone: contactPhoneAt(contactIndex),
      notes: null,
      source: 'store',
      conversationId: null,
      seriesId: null,
      seriesIndex: null,
      seriesTotal: null,
      rescheduleCount: 0,
      totalCop,
      depositCop: totalCop,
      balanceCop: 0,
      refundedCop: 0,
      paymentMode: 'online',
      paymentStatus: 'paid',
      cancelledBy: null,
      cancelReason: null,
      createdAt: new Date(now - DAY_MS).toISOString(),
      updatedAt: new Date(now - DAY_MS).toISOString(),
      accessToken: `bat_seed_${index}`,
      holdExpiresAt: null,
      createdAtMs: now - DAY_MS,
    };
  };
  return [make(1, 4, 0), make(2, 4, 2)];
};

export const createBookingState = (products: ProductLike[], now = Date.now()): BookingState => {
  const services: Record<string, BookableServiceConfig> = {};
  for (const [slug, seed] of Object.entries(SERVICE_SEEDS)) {
    const product = products.find((candidate) => candidate.slug === slug);
    if (product) services[product.id] = { ...seed, professionalIds: [...seed.professionalIds], updatedAt: new Date(now).toISOString() };
  }
  return {
    sellsServicesDeclared: null,
    settings: createSettings(),
    services,
    professionals: createProfessionals(),
    bookings: seedBookings(services, products, now),
    waitlist: [],
    idempotency: new Map(),
    sessions: new Set(),
    counters: { booking: 2, series: 0, waitlist: 0, professional: 202, closure: 0, contact: 0 },
    autoPayAfterMs: 4000,
  };
};

/** Igual que el servidor: lo declarado y, si nadie declaró, si hay un servicio con reserva activa o ya hay reservas. */
export const sellsServicesOf = (state: BookingState): boolean =>
  state.sellsServicesDeclared ?? (Object.values(state.services).some((service) => service.isEnabled) || state.bookings.length > 0);

export const taxOf = (totalCop: number): number => Math.round(totalCop - totalCop / IVA_RATE);
