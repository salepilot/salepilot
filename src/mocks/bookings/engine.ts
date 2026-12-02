import { DAY_MS, MINUTE_MS, clockToMinutes, dateKeyOf, dateKeyStart, keyRange, weekdayOfKey } from './time';
import type { BookingState, BookingStatus } from './state';

/**
 * Motor de disponibilidad del simulador. Hace lo que en producción hace el servidor: nadie más calcula horarios.
 * Un cupo lo ocupan las reservas abiertas, las que esperan pago (hasta que vence la retención) y las ofertas
 * vigentes de la lista de espera.
 */
export const HOLDING_STATUSES: readonly BookingStatus[] = ['pending_payment', 'pending_confirmation', 'confirmed'];

interface Hold {
  startMs: number;
  /** Fin de la cita más el margen posterior. */
  endMs: number;
  participants: number;
  professionalId: string | null;
}

type Interval = readonly [number, number];

export interface SlotQuery {
  productId: string;
  from: string;
  to: string;
  participants: number;
  professionalId?: string | null | undefined;
  includeFull?: boolean | undefined;
  /** El panel puede reservar sin respetar la antelación mínima. */
  ignoreLeadTime?: boolean | undefined;
  excludeBookingId?: string | undefined;
  excludeWaitlistId?: string | undefined;
}

export interface EngineSlot {
  startMs: number;
  endMs: number;
  remaining: number;
  professionalIds: string[];
  canJoinWaitlist: boolean;
}

const intervalsOf = (weekly: { weekday: number; intervals: { start: string; end: string }[] }[], weekday: number): Interval[] =>
  (weekly.find((day) => day.weekday === weekday)?.intervals ?? []).map((interval): Interval => [clockToMinutes(interval.start), clockToMinutes(interval.end)]);

const intersect = (first: Interval[], second: Interval[]): Interval[] =>
  first.flatMap(([aStart, aEnd]) =>
    second.flatMap(([bStart, bEnd]): Interval[] => {
      const start = Math.max(aStart, bStart);
      const end = Math.min(aEnd, bEnd);
      return start < end ? [[start, end]] : [];
    }),
  );

const holdsOf = (state: BookingState, query: SlotQuery): Hold[] => {
  const buffer = (state.services[query.productId]?.bufferMinutes ?? 0) * MINUTE_MS;
  const fromBookings = state.bookings
    .filter((booking) => booking.productId === query.productId && booking.id !== query.excludeBookingId && HOLDING_STATUSES.includes(booking.status))
    .map((booking): Hold => ({
      startMs: Date.parse(booking.startsAt),
      endMs: Date.parse(booking.endsAt) + buffer,
      participants: booking.participants,
      professionalId: booking.professionalId,
    }));
  const fromOffers = state.waitlist
    .filter((entry) => entry.productId === query.productId && entry.id !== query.excludeWaitlistId && entry.status === 'offered')
    .map((entry): Hold => ({
      startMs: Date.parse(entry.startsAt),
      endMs: Date.parse(entry.endsAt) + buffer,
      participants: entry.participants,
      professionalId: entry.professionalId,
    }));
  return [...fromBookings, ...fromOffers];
};

const isClosed = (closures: { startDate: string; endDate: string }[], key: string): boolean =>
  closures.some((closure) => closure.startDate <= key && key <= closure.endDate);

export const computeSlots = (state: BookingState, query: SlotQuery, now: number): EngineSlot[] => {
  const config = state.services[query.productId];
  if (!config || !config.isEnabled) return [];
  const { settings } = state;
  const holds = holdsOf(state, query);
  const durationMs = config.durationMinutes * MINUTE_MS;
  const bufferMs = config.bufferMinutes * MINUTE_MS;
  // El panel puede saltarse la antelación mínima, pero nunca ofrecer una hora que ya pasó.
  const earliest = now + (query.ignoreLeadTime ? 0 : settings.leadTimeMinutes * MINUTE_MS);
  const todayStart = dateKeyStart(dateKeyOf(now));
  const horizonEnd = todayStart + (settings.horizonDays + 1) * DAY_MS;
  const usesProfessionals = config.professionalIds.length > 0;
  const professionals = state.professionals.filter(
    (professional) =>
      config.professionalIds.includes(professional.id) && professional.isActive && (!query.professionalId || professional.id === query.professionalId),
  );

  const slots: EngineSlot[] = [];
  for (const key of keyRange(query.from, query.to)) {
    const dayStart = dateKeyStart(key);
    if (dayStart >= horizonEnd || dayStart + DAY_MS <= todayStart || isClosed(settings.closures, key)) continue;
    const weekday = weekdayOfKey(key);
    // Un servicio con horario propio no usa el semanal del negocio; los cierres del negocio siguen valiendo.
    const business = intervalsOf(config.ownHours ?? settings.weeklyHours, weekday);
    const resources: { id: string | null; intervals: Interval[] }[] = usesProfessionals
      ? professionals
          .filter((professional) => !isClosed(professional.closures, key))
          .map((professional) => ({
            id: professional.id,
            intervals: professional.weeklyHours ? intersect(intervalsOf(professional.weeklyHours, weekday), business) : business,
          }))
      : [{ id: null, intervals: business }];

    const starts = new Map<number, (string | null)[]>();
    for (const resource of resources) {
      for (const [from, to] of resource.intervals) {
        for (let minute = from; minute + config.durationMinutes <= to; minute += settings.slotIntervalMinutes) {
          const startMs = dayStart + minute * MINUTE_MS;
          if (startMs >= earliest) starts.set(startMs, [...(starts.get(startMs) ?? []), resource.id]);
        }
      }
    }

    for (const [startMs, resourceIds] of [...starts.entries()].sort((a, b) => a[0] - b[0])) {
      const endMs = startMs + durationMs;
      const endWithBuffer = endMs + bufferMs;
      const overlapping = holds.filter((hold) => startMs < hold.endMs && hold.startMs < endWithBuffer);
      let remaining: number;
      let free: string[] = [];
      if (usesProfessionals) {
        free = resourceIds.filter((id): id is string => id !== null && !overlapping.some((hold) => hold.professionalId === id));
        remaining = free.length;
      } else {
        const sameStart = overlapping.filter((hold) => hold.startMs === startMs);
        // Una cita distinta que se solapa ocupa al equipo: ese horario no existe, ni siquiera para la lista de espera.
        if (overlapping.length > sameStart.length) continue;
        remaining = Math.max(0, config.capacityPerSlot - sameStart.reduce((total, hold) => total + hold.participants, 0));
      }
      const fits = remaining >= query.participants;
      if (!fits && !query.includeFull) continue;
      slots.push({ startMs, endMs, remaining, professionalIds: free, canJoinWaitlist: !fits && settings.waitlistEnabled });
    }
  }
  return slots;
};

/** El horario exacto que empieza en `startMs`, o `undefined` si el servidor no lo ofrece. */
export const findSlot = (state: BookingState, query: Omit<SlotQuery, 'from' | 'to'>, startMs: number, now: number): EngineSlot | undefined => {
  const key = dateKeyOf(startMs);
  return computeSlots(state, { ...query, from: key, to: key }, now).find((slot) => slot.startMs === startMs);
};
