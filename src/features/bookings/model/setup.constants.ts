/** Roles que pueden cambiar la configuración de la agenda; el resto la ve en solo lectura. El servidor decide el acceso. */
export const SETUP_WRITE_ROLES: readonly string[] = ['owner', 'admin'];

export const SLOT_INTERVALS = [5, 10, 15, 20, 30, 60] as const;

/** Rangos que acepta el contrato para cada regla numérica de la agenda. */
export const RULE_RANGES = {
  leadTimeMinutes: { min: 0, max: 10080 },
  horizonDays: { min: 1, max: 365 },
  cancellationWindowHours: { min: 0, max: 720 },
  rescheduleWindowHours: { min: 0, max: 720 },
  maxReschedulesPerBooking: { min: 0, max: 5 },
  paymentHoldMinutes: { min: 5, max: 120 },
  waitlistOfferMinutes: { min: 5, max: 1440 },
} as const;

export const SERVICE_RANGES = {
  durationMinutes: { min: 5, max: 720 },
  bufferMinutes: { min: 0, max: 240 },
  capacityPerSlot: { min: 1, max: 50 },
  maxParticipantsPerBooking: { min: 1, max: 50 },
} as const;

export const DEPOSIT_PERCENTS = [10, 20, 30, 40, 50, 60, 70, 80, 90] as const;
export const DEFAULT_DEPOSIT_PERCENT = 30;

export const PAYMENT_MODES = ['none', 'on_site', 'online', 'deposit'] as const;
export const ONLINE_PAYMENT_MODES: readonly string[] = ['online', 'deposit'];

export const SERVICE_KINDS = ['appointment', 'event'] as const;

/**
 * PROPUESTA (ajustable): valores de partida al activar un servicio como evento (un show, una hora loca). Dos horas de
 * duración y una de margen para montar y desmontar, un evento a la vez, pago en el lugar (no hay cobro en línea) y sin
 * profesionales ni horario propio: el negocio los ajusta después desde cada servicio.
 */
export const EVENT_PRESET = {
  isEnabled: true,
  kind: 'event',
  durationMinutes: 120,
  bufferMinutes: 60,
  capacityPerSlot: 1,
  maxParticipantsPerBooking: 1,
  paymentMode: 'on_site',
  depositPercent: null,
  professionalIds: [],
  allowsRecurrence: false,
  ownHours: null,
} as const;

/** Horario propio de partida de un evento: todos los días de 14:00 a 22:00 (PROPUESTA ajustable). */
export const EVENT_OWN_HOURS_INTERVAL = { start: '14:00', end: '22:00' } as const;

export const PROFESSIONAL_NAME_MIN = 2;
export const PROFESSIONAL_NAME_MAX = 80;

export const SETUP_ERROR_CODES = {
  versionConflict: 'version_conflict',
  outsideNewHours: 'bookings_outside_new_hours',
} as const;

export const CONFIRMATION_MODES = { automatic: 'automatic', manual: 'manual' } as const;

/** Campos del formulario de servicio a los que apuntan los errores cruzados. */
export const SERVICE_FIELDS = { maxParticipants: 'maxParticipantsPerBooking', depositPercent: 'depositPercent' } as const;
