import type { FieldError } from '../../../shared/errors.js';
import { includedTaxCop } from '../../../shared/tax.js';
import { HOUR_MS, clockToMinutes, isDateKey } from './time.js';
import type {
  AgendaSettings,
  BookableServiceKind,
  BookingPaymentMode,
  BookingPaymentStatus,
  BookingRecord,
  BookingStatus,
  ClosureInput,
  DayHours,
  ProfessionalInput,
  ServiceConfig,
} from './types.js';

/** PROPUESTA (ajustable): límites y protecciones de la agenda. */
export const BOOKING_LIMITS = {
  maxRangeDays: 31,
  defaultPageSize: 20,
  maxPageSize: 100,
  /** Reservas abiertas a futuro por teléfono en la tienda: evita que alguien acapare la agenda. */
  openPerPhone: 5,
  /** Entradas activas en la lista de espera por teléfono. */
  waitlistPerPhone: 5,
  accessSessionMinutes: 60,
  /** Reservas afectadas que se devuelven en `bookings_outside_new_hours`. */
  conflictIds: 100,
  idempotencyHours: 48,
} as const;

export const BOOKING_RATE_LIMITS = {
  create: { scope: 'store-booking', limit: 10, windowSeconds: 600 },
  waitlist: { scope: 'store-waitlist', limit: 10, windowSeconds: 600 },
  access: { scope: 'store-booking-access', limit: 30, windowSeconds: 600 },
  availability: { scope: 'store-availability', limit: 120, windowSeconds: 60 },
  mailRecipient: { scope: 'booking-mail-recipient', limit: 10, windowSeconds: 86_400 },
  mailTenant: { scope: 'booking-mail-tenant', limit: 500, windowSeconds: 86_400 },
} as const;

const day = (weekday: number): DayHours => ({
  weekday,
  intervals:
    weekday <= 5
      ? [
          { start: '09:00', end: '12:00' },
          { start: '14:00', end: '18:00' },
        ]
      : weekday === 6
        ? [{ start: '09:00', end: '13:00' }]
        : [],
});

/** PROPUESTA (ajustable): agenda inicial mientras el negocio no la guarde. La lista de espera nace apagada. */
export const DEFAULT_AGENDA: AgendaSettings = {
  version: 1,
  slotIntervalMinutes: 30,
  leadTimeMinutes: 120,
  horizonDays: 60,
  confirmationMode: 'automatic',
  cancellationWindowHours: 24,
  paymentHoldMinutes: 15,
  rescheduleWindowHours: 24,
  maxReschedulesPerBooking: 2,
  waitlistEnabled: false,
  waitlistOfferMinutes: 60,
  weeklyHours: [1, 2, 3, 4, 5, 6, 7].map(day),
  closures: [],
};

export const DEFAULT_SERVICE: ServiceConfig = {
  isEnabled: false,
  durationMinutes: 60,
  bufferMinutes: 0,
  capacityPerSlot: 1,
  maxParticipantsPerBooking: 1,
  paymentMode: 'on_site',
  depositPercent: null,
  professionalIds: [],
  allowsRecurrence: false,
  kind: 'appointment',
  ownHours: null,
};

/** Un servicio sin tipo guardado (anterior a los eventos) es una cita. */
export const kindOf = (service: Pick<ServiceConfig, 'kind'>): BookableServiceKind => service.kind ?? 'appointment';

export const OPEN_STATUSES: readonly BookingStatus[] = ['pending_payment', 'pending_confirmation', 'confirmed'];
const RESCHEDULABLE_BY_CUSTOMER: readonly BookingStatus[] = ['pending_confirmation', 'confirmed'];

/** Cambios que puede hacer una persona del negocio. La confirmación por pago solo la hace el servidor. */
export const PANEL_TRANSITIONS: Readonly<Record<BookingStatus, readonly BookingStatus[]>> = {
  pending_payment: ['cancelled'],
  pending_confirmation: ['confirmed', 'cancelled'],
  confirmed: ['completed', 'no_show', 'cancelled'],
  completed: [],
  no_show: [],
  cancelled: [],
  expired: [],
};

/**
 * El cobro en línea de reservas aún no existe (la pasarela solo cobra pedidos): activar `online` o `deposit` se rechaza
 * para no dejar reservas esperando un pago que nadie puede confirmar.
 */
export const ONLINE_BOOKING_PAYMENTS_AVAILABLE = false;

export const needsOnlinePayment = (mode: BookingPaymentMode): boolean => mode === 'online' || mode === 'deposit';

export const initialPaymentStatus = (mode: BookingPaymentMode): BookingPaymentStatus =>
  mode === 'online' ? 'pending' : mode === 'deposit' ? 'deposit_pending' : mode === 'on_site' ? 'pay_on_site' : 'not_required';

export interface Amounts {
  totalCop: number;
  taxAmountCop: number;
  depositCop: number;
  balanceCop: number;
}

/** Total con impuestos (el precio del catálogo ya los incluye) y reparto entre lo que se paga ahora y en el lugar. */
export const amountsFor = (
  service: Pick<ServiceConfig, 'paymentMode' | 'depositPercent'>,
  priceCop: number,
  tax: { applies: boolean; ratePercentage: number },
  participants: number,
): Amounts => {
  const totalCop = priceCop * participants;
  const mode = service.paymentMode;
  const depositCop = mode === 'online' ? totalCop : mode === 'deposit' ? Math.round((totalCop * (service.depositPercent ?? 0)) / 100) : 0;
  const balanceCop = mode === 'on_site' ? totalCop : mode === 'deposit' ? totalCop - depositCop : 0;
  return { totalCop, taxAmountCop: includedTaxCop(totalCop, tax.applies ? tax.ratePercentage : 0), depositCop, balanceCop };
};

export interface CustomerWindow {
  canCancel: boolean;
  cancelDeadline: Date;
  canReschedule: boolean;
  rescheduleDeadline: Date;
  reschedulesRemaining: number;
}

/** Plazos que decide el servidor; la tienda solo los muestra. */
export const windowOf = (
  settings: Pick<AgendaSettings, 'cancellationWindowHours' | 'rescheduleWindowHours' | 'maxReschedulesPerBooking'>,
  record: Pick<BookingRecord, 'status' | 'startsAt' | 'rescheduleCount'>,
  now: Date,
): CustomerWindow => {
  const start = record.startsAt.getTime();
  const cancelDeadline = new Date(start - settings.cancellationWindowHours * HOUR_MS);
  const rescheduleDeadline = new Date(start - settings.rescheduleWindowHours * HOUR_MS);
  const reschedulesRemaining = Math.max(0, settings.maxReschedulesPerBooking - record.rescheduleCount);
  return {
    canCancel: OPEN_STATUSES.includes(record.status) && now <= cancelDeadline,
    cancelDeadline,
    canReschedule: RESCHEDULABLE_BY_CUSTOMER.includes(record.status) && reschedulesRemaining > 0 && now <= rescheduleDeadline,
    rescheduleDeadline,
    reschedulesRemaining,
  };
};

const hoursProblems = (weekly: readonly DayHours[], field: string): FieldError[] => {
  const problems: FieldError[] = [];
  if (weekly.some((item, index) => item.weekday !== index + 1)) {
    problems.push({ field, error: 'Envía los siete días en orden, de lunes a domingo.' });
  }
  for (const item of weekly) {
    const sorted = item.intervals
      .map((interval) => [clockToMinutes(interval.start), clockToMinutes(interval.end)] as const)
      .sort(([a], [b]) => a - b);
    if (sorted.some(([start, end]) => start >= end)) {
      problems.push({ field, error: 'Cada intervalo debe terminar después de empezar.' });
    } else if (sorted.some(([start], index) => index > 0 && start < (sorted[index - 1]?.[1] ?? 0))) {
      problems.push({ field, error: 'Los intervalos de un mismo día no pueden solaparse.' });
    }
  }
  return problems;
};

const closureProblems = (closures: readonly ClosureInput[]): FieldError[] =>
  closures.some((closure) => !isDateKey(closure.startDate) || !isDateKey(closure.endDate) || closure.startDate > closure.endDate)
    ? [{ field: 'closures', error: 'Revisa las fechas: la final no puede ser anterior a la inicial.' }]
    : [];

export const validateAgenda = (input: { weeklyHours: readonly DayHours[]; closures: readonly ClosureInput[] }): FieldError[] => [
  ...hoursProblems(input.weeklyHours, 'weeklyHours'),
  ...closureProblems(input.closures),
];

export const validateProfessional = (input: ProfessionalInput): FieldError[] => [
  ...(input.name.trim().length < 2 ? [{ field: 'name', error: 'Escribe el nombre del profesional.' }] : []),
  ...(input.weeklyHours ? hoursProblems(input.weeklyHours, 'weeklyHours') : []),
  ...closureProblems(input.closures),
];

export const validateService = (service: ServiceConfig): FieldError[] => {
  const problems: FieldError[] = [];
  if (service.maxParticipantsPerBooking > service.capacityPerSlot) {
    problems.push({ field: 'maxParticipantsPerBooking', error: 'No puede superar el cupo por horario.' });
  }
  if ((service.paymentMode === 'deposit') !== (service.depositPercent !== null)) {
    problems.push({ field: 'depositPercent', error: 'El porcentaje de depósito va solo con el pago por depósito.' });
  }
  if (service.ownHours) problems.push(...hoursProblems(service.ownHours, 'ownHours'));
  if (kindOf(service) === 'event' && service.allowsRecurrence) {
    problems.push({ field: 'allowsRecurrence', error: 'Un evento no se repite: cada fecha se reserva por separado.' });
  }
  if (service.allowsRecurrence && needsOnlinePayment(service.paymentMode)) {
    problems.push({ field: 'allowsRecurrence', error: 'Las reservas recurrentes solo se admiten sin pago en línea.' });
  }
  return problems;
};
