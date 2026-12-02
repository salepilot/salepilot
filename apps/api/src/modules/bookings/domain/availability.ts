import { DAY_MS, MINUTE_MS, clockToMinutes, dateKeyOf, dateKeyStart, keyRange, weekdayOf } from './time.js';
import type { BookingRules, ClosureInput, DayHours, ServiceConfig } from './types.js';

/**
 * Motor de disponibilidad: nadie más calcula horarios. Un cupo lo ocupan las reservas abiertas y las ofertas vigentes
 * de la lista de espera.
 */

/** Algo que ocupa agenda. `endMs` incluye el margen posterior de su servicio. */
export interface Hold {
  productId: string;
  startMs: number;
  endMs: number;
  participants: number;
  professionalId: string | null;
}

export interface Resource {
  id: string;
  isActive: boolean;
  weeklyHours: readonly DayHours[] | null;
  closures: readonly ClosureInput[];
}

export interface Agenda {
  settings: Pick<BookingRules, 'weeklyHours' | 'slotIntervalMinutes' | 'leadTimeMinutes' | 'horizonDays' | 'waitlistEnabled'> & {
    closures: readonly ClosureInput[];
  };
  productId: string;
  service: ServiceConfig;
  professionals: readonly Resource[];
  holds: readonly Hold[];
}

export interface SlotQuery {
  participants: number;
  professionalId?: string | null | undefined;
  includeFull?: boolean | undefined;
  /** El panel (y una oferta de la lista de espera) no exige la antelación mínima. */
  ignoreLeadTime?: boolean | undefined;
}

export interface Slot {
  startMs: number;
  endMs: number;
  remaining: number;
  professionalIds: string[];
  canJoinWaitlist: boolean;
}

type Interval = readonly [number, number];

/** Tope de días por consulta, por encima del máximo que admite la API. */
const MAX_DAYS = 62;

const intervalsOf = (weekly: readonly DayHours[], weekday: number): Interval[] =>
  (weekly.find((day) => day.weekday === weekday)?.intervals ?? []).map((item): Interval => [clockToMinutes(item.start), clockToMinutes(item.end)]);

const intersect = (first: Interval[], second: Interval[]): Interval[] =>
  first.flatMap(([aStart, aEnd]) =>
    second.flatMap(([bStart, bEnd]): Interval[] => {
      const start = Math.max(aStart, bStart);
      const end = Math.min(aEnd, bEnd);
      return start < end ? [[start, end]] : [];
    }),
  );

export const isClosedOn = (closures: readonly ClosureInput[], key: string): boolean =>
  closures.some((closure) => closure.startDate <= key && key <= closure.endDate);

/** Horas (en minutos del día) en que atiende el negocio o, dentro de ellas, un profesional. */
export const openIntervals = (
  settings: Agenda['settings'],
  resource: Pick<Resource, 'weeklyHours' | 'closures'> | null,
  key: string,
): Interval[] => {
  if (isClosedOn(settings.closures, key)) return [];
  const weekday = weekdayOf(dateKeyStart(key));
  const business = intervalsOf(settings.weeklyHours, weekday);
  if (resource === null) return business;
  if (isClosedOn(resource.closures, key)) return [];
  return resource.weeklyHours ? intersect(intervalsOf(resource.weeklyHours, weekday), business) : business;
};

/** La cita completa cabe en el horario de ese día. */
export const fitsSchedule = (
  settings: Agenda['settings'],
  resource: Pick<Resource, 'weeklyHours' | 'closures'> | null,
  startMs: number,
  endMs: number,
): boolean => {
  const key = dateKeyOf(startMs);
  const dayStart = dateKeyStart(key);
  const from = (startMs - dayStart) / MINUTE_MS;
  const to = (endMs - dayStart) / MINUTE_MS;
  return openIntervals(settings, resource, key).some(([open, close]) => open <= from && to <= close);
};

export const computeSlots = (agenda: Agenda, range: { from: string; to: string }, query: SlotQuery, now: number): Slot[] => {
  const { service, productId, holds } = agenda;
  if (!service.isEnabled) return [];
  // Un servicio con horario propio (un show nocturno) no usa el semanal del negocio; los cierres del negocio siguen valiendo.
  const settings: Agenda['settings'] = service.ownHours ? { ...agenda.settings, weeklyHours: service.ownHours } : agenda.settings;
  const durationMs = service.durationMinutes * MINUTE_MS;
  const bufferMs = service.bufferMinutes * MINUTE_MS;
  // El panel puede saltarse la antelación mínima, pero nunca ofrecer una hora que ya pasó.
  const earliest = now + (query.ignoreLeadTime ? 0 : settings.leadTimeMinutes * MINUTE_MS);
  const todayStart = dateKeyStart(dateKeyOf(now));
  const horizonEnd = todayStart + (settings.horizonDays + 1) * DAY_MS;
  const usesProfessionals = service.professionalIds.length > 0;
  const professionals = agenda.professionals.filter(
    (item) => service.professionalIds.includes(item.id) && item.isActive && (!query.professionalId || item.id === query.professionalId),
  );

  const slots: Slot[] = [];
  for (const key of keyRange(range.from, range.to, MAX_DAYS)) {
    const dayStart = dateKeyStart(key);
    if (dayStart >= horizonEnd || dayStart < todayStart) continue;
    const resources = usesProfessionals
      ? professionals.map((item) => ({ id: item.id, intervals: openIntervals(settings, item, key) }))
      : [{ id: null, intervals: openIntervals(settings, null, key) }];

    const starts = new Map<number, Array<string | null>>();
    for (const resource of resources) {
      for (const [from, to] of resource.intervals) {
        for (let minute = from; minute + service.durationMinutes <= to; minute += settings.slotIntervalMinutes) {
          const startMs = dayStart + minute * MINUTE_MS;
          if (startMs >= earliest) starts.set(startMs, [...(starts.get(startMs) ?? []), resource.id]);
        }
      }
    }

    for (const [startMs, resourceIds] of [...starts.entries()].sort(([a], [b]) => a - b)) {
      const endMs = startMs + durationMs;
      const overlapping = holds.filter((hold) => startMs < hold.endMs && hold.startMs < endMs + bufferMs);
      let remaining: number;
      let free: string[] = [];
      if (usesProfessionals) {
        // Un profesional atiende una sola cita a la vez, sea del servicio que sea.
        free = resourceIds.filter((id): id is string => id !== null && !overlapping.some((hold) => hold.professionalId === id));
        remaining = free.length;
      } else {
        const ofService = overlapping.filter((hold) => hold.productId === productId);
        const sameStart = ofService.filter((hold) => hold.startMs === startMs);
        // Otra cita distinta que se solapa ocupa al equipo: ese horario no existe, ni para la lista de espera.
        if (ofService.length > sameStart.length) continue;
        remaining = Math.max(0, service.capacityPerSlot - sameStart.reduce((total, hold) => total + hold.participants, 0));
      }
      // Con profesionales cada reserva ocupa a uno, sin importar cuántas personas traiga.
      const fits = usesProfessionals ? remaining > 0 : remaining >= query.participants;
      if (!fits && !query.includeFull) continue;
      slots.push({ startMs, endMs, remaining, professionalIds: free, canJoinWaitlist: !fits && settings.waitlistEnabled });
    }
  }
  return slots;
};

/** El horario exacto que empieza en `startMs`, o `undefined` si no se ofrece. */
export const findSlot = (agenda: Agenda, query: SlotQuery, startMs: number, now: number): Slot | undefined => {
  const key = dateKeyOf(startMs);
  return computeSlots(agenda, { from: key, to: key }, query, now).find((slot) => slot.startMs === startMs);
};

export const slotFits = (agenda: Agenda, slot: Slot, participants: number): boolean =>
  agenda.service.professionalIds.length > 0 ? slot.remaining > 0 : slot.remaining >= participants;
