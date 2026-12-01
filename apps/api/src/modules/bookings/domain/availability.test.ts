import { describe, expect, it } from 'vitest';
import { computeSlots, fitsSchedule, type Agenda, type Hold } from './availability.js';
import { DEFAULT_AGENDA, DEFAULT_SERVICE, amountsFor, validateAgenda } from './rules.js';
import { dateKeyStart, isDateKey, toBogotaIso, weekdayOf } from './time.js';

/** Lunes 7 de diciembre de 2026; «ahora» es el viernes anterior. */
const MONDAY = '2026-12-07';
const NOW = Date.parse('2026-12-04T08:00:00-05:00');
const at = (clock: string): number => Date.parse(`${MONDAY}T${clock}:00-05:00`);

const agenda = (change: Partial<Agenda> = {}): Agenda => ({
  settings: DEFAULT_AGENDA,
  productId: 'prd_a',
  service: { ...DEFAULT_SERVICE, isEnabled: true, durationMinutes: 60, bufferMinutes: 15 },
  professionals: [],
  holds: [],
  ...change,
});

const hold = (change: Partial<Hold> = {}): Hold => ({
  productId: 'prd_a',
  startMs: at('09:00'),
  endMs: at('10:15'),
  participants: 1,
  professionalId: null,
  ...change,
});

const starts = (value: Agenda, query = { participants: 1 }): string[] =>
  computeSlots(value, { from: MONDAY, to: MONDAY }, query, NOW).map((slot) => toBogotaIso(slot.startMs).slice(11, 16));

describe('tiempo de Bogotá', () => {
  it('valida fechas de calendario y calcula el día ISO', () => {
    expect(isDateKey('2026-02-30')).toBe(false);
    expect(isDateKey(MONDAY)).toBe(true);
    expect(weekdayOf(dateKeyStart(MONDAY))).toBe(1);
    expect(toBogotaIso(Date.parse('2026-12-07T04:30:00Z'))).toBe('2026-12-06T23:30:00-05:00');
  });
});

describe('disponibilidad', () => {
  it('ofrece solo horarios donde la cita completa cabe en el intervalo', () => {
    expect(starts(agenda())).toEqual([
      '09:00', '09:30', '10:00', '10:30', '11:00',
      '14:00', '14:30', '15:00', '15:30', '16:00', '16:30', '17:00',
    ]);
  });

  it('una cita ocupa su horario y el margen posterior', () => {
    // La reserva de 09:00 a 10:00 bloquea hasta 10:15: el siguiente inicio libre es 10:30.
    expect(starts(agenda({ holds: [hold()] })).slice(0, 2)).toEqual(['10:30', '11:00']);
  });

  it('con cupo compartido admite más personas en el mismo horario hasta llenarlo', () => {
    const group = agenda({
      service: { ...DEFAULT_SERVICE, isEnabled: true, durationMinutes: 60, capacityPerSlot: 4, maxParticipantsPerBooking: 4 },
      holds: [hold({ endMs: at('10:00'), participants: 3 })],
    });
    expect(starts(group, { participants: 1 })[0]).toBe('09:00');
    expect(starts(group, { participants: 2 })[0]).toBe('10:00');
  });

  it('un profesional no atiende dos citas a la vez, aunque sean de servicios distintos', () => {
    const withProfessionals = agenda({
      service: { ...DEFAULT_SERVICE, isEnabled: true, durationMinutes: 60, professionalIds: ['pro_1', 'pro_2'] },
      professionals: ['pro_1', 'pro_2'].map((id) => ({ id, isActive: true, weeklyHours: null, closures: [] })),
      holds: [hold({ productId: 'prd_otro', endMs: at('10:00'), professionalId: 'pro_1' })],
    });
    const [first] = computeSlots(withProfessionals, { from: MONDAY, to: MONDAY }, { participants: 1 }, NOW);
    expect(first?.professionalIds).toEqual(['pro_2']);
  });

  it('no ofrece días cerrados, anteriores a la antelación ni fuera de la ventana', () => {
    const closed = agenda({ settings: { ...DEFAULT_AGENDA, closures: [{ startDate: MONDAY, endDate: MONDAY, reason: null }] } });
    expect(starts(closed)).toEqual([]);
    const late = computeSlots(agenda(), { from: MONDAY, to: MONDAY }, { participants: 1 }, at('15:00'));
    expect(late.map((slot) => toBogotaIso(slot.startMs).slice(11, 16))[0]).toBe('17:00');
    const short = agenda({ settings: { ...DEFAULT_AGENDA, horizonDays: 1 } });
    expect(starts(short)).toEqual([]);
  });

  it('una cita que se sale del horario no cabe', () => {
    expect(fitsSchedule(DEFAULT_AGENDA, null, at('11:00'), at('12:00'))).toBe(true);
    expect(fitsSchedule(DEFAULT_AGENDA, null, at('11:30'), at('12:30'))).toBe(false);
  });
});

describe('reglas de la agenda', () => {
  it('el total incluye impuestos y el depósito deja el saldo en el lugar', () => {
    const amounts = amountsFor({ paymentMode: 'deposit', depositPercent: 30 }, 119_000, { applies: true, ratePercentage: 19 }, 2);
    expect(amounts).toEqual({ totalCop: 238_000, taxAmountCop: 38_000, depositCop: 71_400, balanceCop: 166_600 });
  });

  it('rechaza intervalos invertidos o solapados', () => {
    const weeklyHours = DEFAULT_AGENDA.weeklyHours.map((item) =>
      item.weekday === 1 ? { weekday: 1, intervals: [{ start: '09:00', end: '12:00' }, { start: '11:00', end: '13:00' }] } : item,
    );
    expect(validateAgenda({ weeklyHours, closures: [] })).toHaveLength(1);
    expect(validateAgenda({ weeklyHours: DEFAULT_AGENDA.weeklyHours, closures: [] })).toEqual([]);
  });
});
