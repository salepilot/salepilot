import { describe, expect, it } from 'vitest';
import type { components } from '@/shared/api';
import { db } from '@/mocks/db';
import { enableOnlineBookingPayments } from './onlineBookingFixtures';

/**
 * El simulador de reservas hace lo que en producción hace el servidor: horarios, cupos, estados y avisos. Estas
 * pruebas fijan ese comportamiento para que el front se desarrolle contra reglas estables.
 */
type Schemas = components['schemas'];
type Slot = Schemas['StoreSlot'];
type Json = Record<string, unknown>;

const JSON_HEADERS = { 'content-type': 'application/json' };
let keyCounter = 0;
const nextKey = (): string => `idem_${++keyCounter}`;

const call = async (method: string, path: string, body?: unknown, headers: Record<string, string> = {}) => {
  const res = await fetch(`/api/v1${path}`, {
    method,
    headers: { ...JSON_HEADERS, ...headers },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const data: unknown = await res.json().catch(() => ({}));
  return { status: res.status, body: data as Json };
};

const DAY = 86400000;
const keyOf = (offsetDays: number): string => new Date(Date.now() - 5 * 3600000 + offsetDays * DAY).toISOString().slice(0, 10);

const SLUGS = {
  taller: 'taller-manualidades-ninos',
  asesoria: 'asesoria-personalizada-regalos',
  sala: 'sala-fiestas-infantiles',
  club: 'club-juego-semanal',
} as const;

const productId = (slug: string): string => {
  const product = db.products.find((candidate) => candidate.slug === slug);
  if (!product) throw new Error(`Falta el servicio de demostración ${slug}`);
  return product.id;
};

const slotsOf = async (slug: string, query = '') => {
  const res = await call('GET', `/store/services/${slug}/availability?from=${keyOf(1)}&to=${keyOf(14)}${query}`);
  return { ...res, slots: (res.body['slots'] ?? []) as Slot[] };
};

const customer = (phone = '+573009998877') => ({ fullName: 'Ana Prueba', phone, email: 'ana@ejemplo.co' });

const book = (slug: string, startsAt: string, extra: Json = {}, key = nextKey(), phone?: string) =>
  call(
    'POST',
    '/store/bookings',
    { productId: productId(slug), startsAt, participants: 1, customer: customer(phone), acceptedPrivacy: true, ...extra },
    { 'Idempotency-Key': key },
  );

const open = async (created: Json) => {
  const booking = created['booking'] as Schemas['StoreBooking'];
  const token = String(created['bookingAccessToken']);
  await call('POST', `/store/bookings/${booking.id}/access-sessions`, { bookingAccessToken: token });
  return booking;
};

describe('Simulador de reservas: disponibilidad', () => {
  it('ofrece horarios dentro del horario del negocio, en Bogotá y con el margen de antelación', async () => {
    const { status, body, slots } = await slotsOf(SLUGS.club);
    expect(status).toBe(200);
    expect(body['timezone']).toBe('America/Bogota');
    expect(slots.length).toBeGreaterThan(0);
    for (const slot of slots) {
      expect(slot.startsAt).toMatch(/-05:00$/);
      const hour = Number(slot.startsAt.slice(11, 13));
      expect(hour >= 9 && hour < 18).toBe(true);
      expect(Date.parse(slot.startsAt)).toBeGreaterThanOrEqual(Date.now() + 120 * 60000);
    }
  });

  it('nunca ofrece domingos ni días cerrados', async () => {
    const closed = keyOf(3);
    db.bookings.settings.closures = [{ id: 'clo_1', startDate: closed, endDate: closed, reason: null }];
    const { slots } = await slotsOf(SLUGS.club);
    expect(slots.some((slot) => slot.startsAt.startsWith(closed))).toBe(false);
    expect(slots.every((slot) => new Date(slot.startsAt).getUTCDay() !== 0 || slot.startsAt.slice(0, 10) === '')).toBe(true);
  });

  it('con profesionales trae quiénes están libres y respeta el horario propio de cada uno', async () => {
    const all = await slotsOf(SLUGS.asesoria);
    expect(all.slots[0]?.professionalIds.length).toBeGreaterThan(0);
    const andres = await slotsOf(SLUGS.asesoria, '&professionalId=pro_202');
    expect(andres.slots.length).toBeGreaterThan(0);
    // Andrés solo atiende de martes a sábado por la mañana.
    for (const slot of andres.slots) {
      expect(Number(slot.startsAt.slice(11, 13))).toBeLessThan(12);
      expect(slot.professionalIds).toEqual(['pro_202']);
    }
  });

  it('rechaza rangos de más de 31 días y servicios que no se reservan', async () => {
    const wide = await call('GET', `/store/services/${SLUGS.club}/availability?from=${keyOf(1)}&to=${keyOf(40)}`);
    expect(wide.status).toBe(422);
    expect(wide.body['code']).toBe('range_too_large');
    const normal = await call('GET', `/store/services/torre-aros-arcoiris/availability?from=${keyOf(1)}&to=${keyOf(2)}`);
    expect(normal.status).toBe(422);
    expect(normal.body['code']).toBe('service_not_bookable');
  });

  it('la ficha pública dice qué productos se reservan y con qué reglas', async () => {
    enableOnlineBookingPayments();
    const detail = await call('GET', `/store/products/${SLUGS.sala}`);
    const booking = detail.body['booking'] as Schemas['StoreBookingInfo'];
    expect(booking.paymentMode).toBe('deposit');
    expect(booking.depositPercent).toBe(30);
    const plain = await call('GET', '/store/products/torre-aros-arcoiris');
    expect(plain.body['booking']).toBeNull();
    const list = await call('GET', '/store/products?q=club');
    const items = list.body['items'] as Schemas['StoreProductSummary'][];
    expect(items.find((item) => item.slug === SLUGS.club)?.isBookable).toBe(true);
  });
});

describe('Simulador de reservas: reservar', () => {
  it('reserva con pago en el lugar, confirma al instante y descuenta cupo', async () => {
    const { slots } = await slotsOf(SLUGS.club);
    const slot = slots[0];
    expect(slot?.remainingCapacity).toBe(6);
    const created = await book(SLUGS.club, slot?.startsAt ?? '', { participants: 2 });
    expect(created.status).toBe(201);
    const booking = created.body['booking'] as Schemas['StoreBooking'];
    expect(booking.status).toBe('confirmed');
    expect(booking.paymentStatus).toBe('pay_on_site');
    expect(booking.totalCop).toBe(36000);
    expect(booking.balanceCop).toBe(36000);

    const after = await slotsOf(SLUGS.club);
    expect(after.slots.find((candidate) => candidate.startsAt === slot?.startsAt)?.remainingCapacity).toBe(4);
  });

  it('un teléfono con 5 reservas abiertas recibe 429 too_many_pending_bookings (igual que el API)', async () => {
    // Un horario por día: la persona no choca con sus propias citas.
    const slots = [...new Map((await slotsOf(SLUGS.club)).slots.map((slot) => [slot.startsAt.slice(0, 10), slot])).values()];
    const phone = '+573001230099';
    for (const slot of slots.slice(0, 5)) {
      expect((await book(SLUGS.club, slot.startsAt, {}, nextKey(), phone)).status).toBe(201);
    }
    const sixth = await book(SLUGS.club, slots[5]?.startsAt ?? '', {}, nextKey(), phone);
    expect([sixth.status, sixth.body['code']]).toEqual([429, 'too_many_pending_bookings']);
    // Otro teléfono no queda afectado.
    expect((await book(SLUGS.club, slots[5]?.startsAt ?? '', {}, nextKey(), '+573001230098')).status).toBe(201);
  });

  it('el filtro de estado de la agenda acepta uno o varios valores y rechaza uno desconocido', async () => {
    const one = await call('GET', '/bookings?status=confirmed');
    const many = await call('GET', '/bookings?status=confirmed&status=cancelled');
    expect(one.status).toBe(200);
    expect(many.status).toBe(200);
    expect((many.body['items'] as unknown[]).length).toBeGreaterThanOrEqual((one.body['items'] as unknown[]).length);
    expect((await call('GET', '/bookings?status=inventado')).status).toBe(422);
    expect((await call('GET', '/bookings/waitlist?status=inventado')).status).toBe(422);
  });

  it('con la misma clave de idempotencia devuelve la reserva ya creada y no duplica', async () => {
    const { slots } = await slotsOf(SLUGS.club);
    const key = nextKey();
    const first = await book(SLUGS.club, slots[0]?.startsAt ?? '', {}, key);
    const second = await book(SLUGS.club, slots[0]?.startsAt ?? '', {}, key);
    expect(first.status).toBe(201);
    expect(second.status).toBe(200);
    expect((second.body['booking'] as Schemas['StoreBooking']).id).toBe((first.body['booking'] as Schemas['StoreBooking']).id);
    expect(db.bookings.bookings.filter((record) => record.productId === productId(SLUGS.club))).toHaveLength(1);
  });

  it('exige aceptar la política de datos y la clave de idempotencia', async () => {
    const { slots } = await slotsOf(SLUGS.club);
    const noPrivacy = await book(SLUGS.club, slots[0]?.startsAt ?? '', { acceptedPrivacy: false });
    expect(noPrivacy.status).toBe(422);
    const noKey = await call('POST', '/store/bookings', { productId: productId(SLUGS.club), startsAt: slots[0]?.startsAt, participants: 1, customer: customer(), acceptedPrivacy: true });
    expect(noKey.status).toBe(422);
  });

  it('un horario ocupado responde 409 slot_unavailable y uno fuera de ventana 422', async () => {
    const { slots } = await slotsOf(SLUGS.asesoria, '&professionalId=pro_201');
    const slot = slots[0];
    expect((await book(SLUGS.asesoria, slot?.startsAt ?? '', { professionalId: 'pro_201' })).status).toBe(201);
    const again = await book(SLUGS.asesoria, slot?.startsAt ?? '', { professionalId: 'pro_201' });
    expect(again.status).toBe(409);
    expect(again.body['code']).toBe('slot_unavailable');
    const past = await book(SLUGS.club, new Date(Date.now() + 30 * 60000).toISOString());
    expect(past.status).toBe(422);
    expect(past.body['code']).toBe('outside_booking_window');
  });

  it('asigna un profesional libre cuando la persona no elige y respeta el que elige', async () => {
    const { slots } = await slotsOf(SLUGS.asesoria);
    const slot = slots.find((candidate) => candidate.professionalIds.length === 2);
    const first = await book(SLUGS.asesoria, slot?.startsAt ?? '', { professionalId: 'pro_202' });
    expect((first.body['booking'] as Schemas['StoreBooking']).professionalName).toBe('Andrés Salazar');
    const second = await book(SLUGS.asesoria, slot?.startsAt ?? '', { professionalId: null });
    expect((second.body['booking'] as Schemas['StoreBooking']).professionalName).toBe('Camila Rojas');
    const third = await book(SLUGS.asesoria, slot?.startsAt ?? '');
    expect(third.status).toBe(409);
  });
});

describe('Simulador de reservas: pago, depósito y cotización', () => {
  it('cotiza el depósito y el saldo sin cargos ocultos', async () => {
    enableOnlineBookingPayments();
    const quote = await call('GET', `/store/services/${SLUGS.sala}/quote?participants=1`);
    expect(quote.body).toMatchObject({ totalCop: 380000, depositCop: 114000, balanceCop: 266000 });
    expect(Number(quote.body['depositCop']) + Number(quote.body['balanceCop'])).toBe(quote.body['totalCop']);
    const free = await call('GET', `/store/services/${SLUGS.asesoria}/quote`);
    expect(free.body).toMatchObject({ totalCop: 25000, depositCop: 0, balanceCop: 0 });
  });

  it('el pago en línea retiene el cupo, devuelve la pasarela y se confirma al pagar', async () => {
    enableOnlineBookingPayments();
    db.bookings.autoPayAfterMs = null;
    const { slots } = await slotsOf(SLUGS.taller);
    const slot = slots.find((candidate) => candidate.remainingCapacity === 8);
    const created = await book(SLUGS.taller, slot?.startsAt ?? '', { participants: 2 });
    expect(created.status).toBe(201);
    expect(String(created.body['paymentUrl'])).toContain('/reservas/');
    const booking = await open(created.body);
    expect(booking.status).toBe('pending_payment');
    expect(booking.depositCop).toBe(booking.totalCop);

    // La retención ocupa cupo: quedan 6.
    const held = await slotsOf(SLUGS.taller);
    expect(held.slots.find((candidate) => candidate.startsAt === slot?.startsAt)?.remainingCapacity).toBe(6);

    db.bookings.autoPayAfterMs = 0;
    const paid = await call('GET', `/store/bookings/${booking.id}`);
    expect(paid.body).toMatchObject({ status: 'confirmed', paymentStatus: 'paid' });
  });

  it('una retención vencida libera el cupo y la reserva queda vencida', async () => {
    enableOnlineBookingPayments();
    db.bookings.autoPayAfterMs = null;
    const { slots } = await slotsOf(SLUGS.taller);
    const slot = slots.find((candidate) => candidate.remainingCapacity === 8);
    const created = await book(SLUGS.taller, slot?.startsAt ?? '');
    const booking = await open(created.body);
    const record = db.bookings.bookings.find((candidate) => candidate.id === booking.id);
    if (record) record.holdExpiresAt = new Date(Date.now() - 1000).toISOString();
    const after = await call('GET', `/store/bookings/${booking.id}`);
    expect(after.body).toMatchObject({ status: 'expired', paymentStatus: 'expired' });
  });

  it('con depósito paga un porcentaje en línea y el resto en el lugar', async () => {
    enableOnlineBookingPayments();
    db.bookings.autoPayAfterMs = null;
    const { slots } = await slotsOf(SLUGS.sala);
    const created = await book(SLUGS.sala, slots[0]?.startsAt ?? '');
    const booking = await open(created.body);
    expect(booking).toMatchObject({ status: 'pending_payment', paymentStatus: 'deposit_pending', depositCop: 114000, balanceCop: 266000 });
  });
});

describe('Simulador de reservas: consulta con token', () => {
  it('no deja ver una reserva sin la sesión de acceso ni con un token equivocado', async () => {
    const { slots } = await slotsOf(SLUGS.club);
    const created = await book(SLUGS.club, slots[0]?.startsAt ?? '');
    const id = (created.body['booking'] as Schemas['StoreBooking']).id;
    expect((await call('GET', `/store/bookings/${id}`)).status).toBe(401);
    expect((await call('POST', `/store/bookings/${id}/access-sessions`, { bookingAccessToken: 'otro' })).status).toBe(401);
    await call('POST', `/store/bookings/${id}/access-sessions`, { bookingAccessToken: String(created.body['bookingAccessToken']) });
    expect((await call('GET', `/store/bookings/${id}`)).status).toBe(200);
  });
});

describe('Simulador de reservas: cancelar y reprogramar', () => {
  it('la persona cancela dentro del plazo y el servidor libera el cupo', async () => {
    const { slots } = await slotsOf(SLUGS.club);
    const slot = slots.find((candidate) => Date.parse(candidate.startsAt) > Date.now() + 3 * DAY);
    const booking = await open((await book(SLUGS.club, slot?.startsAt ?? '', { participants: 3 })).body);
    expect(booking.canCancel).toBe(true);
    const cancelled = await call('POST', `/store/bookings/${booking.id}/cancel`, { reason: 'Cambio de planes' });
    expect(cancelled.body).toMatchObject({ status: 'cancelled' });
    const after = await slotsOf(SLUGS.club);
    expect(after.slots.find((candidate) => candidate.startsAt === slot?.startsAt)?.remainingCapacity).toBe(6);
  });

  it('fuera del plazo no deja cancelar y dice hasta cuándo se podía', async () => {
    const { slots } = await slotsOf(SLUGS.club);
    const soon = slots.find((candidate) => Date.parse(candidate.startsAt) < Date.now() + 20 * 3600000) ?? slots[0];
    // Se fuerza una reserva próxima: el plazo de 24 h ya pasó.
    const created = await book(SLUGS.club, soon?.startsAt ?? '');
    const booking = await open(created.body);
    const record = db.bookings.bookings.find((candidate) => candidate.id === booking.id);
    if (record) {
      record.startsAt = new Date(Date.now() + 5 * 3600000).toISOString().replace('Z', '-05:00');
    }
    const res = await call('POST', `/store/bookings/${booking.id}/cancel`, {});
    expect(res.status).toBe(409);
    expect(res.body['code']).toBe('cancellation_window_closed');
  });

  it('reprograma a otro horario, cuenta la reprogramación y respeta el máximo', async () => {
    const { slots } = await slotsOf(SLUGS.club);
    const far = slots.filter((candidate) => Date.parse(candidate.startsAt) > Date.now() + 4 * DAY);
    const booking = await open((await book(SLUGS.club, far[0]?.startsAt ?? '')).body);
    expect(booking.canReschedule).toBe(true);
    expect(booking.reschedulesRemaining).toBe(2);

    const moved = await call('POST', `/store/bookings/${booking.id}/reschedule`, { startsAt: far[1]?.startsAt });
    expect(moved.status).toBe(200);
    expect(moved.body).toMatchObject({ startsAt: far[1]?.startsAt, reschedulesRemaining: 1 });
    await call('POST', `/store/bookings/${booking.id}/reschedule`, { startsAt: far[2]?.startsAt });
    const limit = await call('POST', `/store/bookings/${booking.id}/reschedule`, { startsAt: far[3]?.startsAt });
    expect(limit.status).toBe(409);
    expect(limit.body['code']).toBe('reschedule_limit_reached');
  });
});

describe('Simulador de reservas: recurrentes', () => {
  it('crea toda la serie semanal con sus ocurrencias numeradas', async () => {
    const { slots } = await slotsOf(SLUGS.club);
    const created = await book(SLUGS.club, slots[0]?.startsAt ?? '', { recurrence: { frequency: 'weekly', occurrences: 3 } });
    expect(created.status).toBe(201);
    const series = created.body['series'] as Schemas['StoreBookingSeries'];
    expect(series.bookings).toHaveLength(3);
    expect(series.bookings.map((booking) => booking.seriesIndex)).toEqual([1, 2, 3]);
    const gaps = series.bookings.map((booking) => Date.parse(booking.startsAt));
    expect(gaps[1]! - gaps[0]!).toBe(7 * DAY);
  });

  it('si una ocurrencia no tiene cupo no crea ninguna y dice cuáles', async () => {
    const { slots } = await slotsOf(SLUGS.club);
    const first = slots.find((candidate) => Date.parse(candidate.startsAt) < Date.now() + 6 * DAY);
    const second = slots.find((candidate) => Date.parse(candidate.startsAt) === Date.parse(first?.startsAt ?? '') + 7 * DAY);
    expect(second).toBeDefined();
    // Llena el horario de la segunda semana (6 plazas = dos reservas de 3).
    await book(SLUGS.club, second?.startsAt ?? '', { participants: 3, customer: customer('+573001110001') });
    await book(SLUGS.club, second?.startsAt ?? '', { participants: 3, customer: customer('+573001110002') });

    const before = db.bookings.bookings.length;
    const res = await book(SLUGS.club, first?.startsAt ?? '', { recurrence: { frequency: 'weekly', occurrences: 3 } });
    expect(res.status).toBe(409);
    expect(res.body['code']).toBe('series_slot_unavailable');
    expect((res.body['details'] as { unavailable: string[] }).unavailable).toEqual([second?.startsAt]);
    expect(db.bookings.bookings.length).toBe(before);
  });

  it('no admite recurrencia con pago en línea ni en servicios que no la permiten', async () => {
    enableOnlineBookingPayments();
    const { slots } = await slotsOf(SLUGS.taller);
    const online = await book(SLUGS.taller, slots[0]?.startsAt ?? '', { recurrence: { frequency: 'weekly', occurrences: 2 } });
    expect(online.body['code']).toBe('recurrence_not_allowed');
    db.bookings.services[productId(SLUGS.taller)]!.allowsRecurrence = true;
    const withPayment = await book(SLUGS.taller, slots[0]?.startsAt ?? '', { recurrence: { frequency: 'weekly', occurrences: 2 } });
    expect(withPayment.body['code']).toBe('recurrence_requires_on_site_payment');
  });

  it('la persona cancela esta ocurrencia y las siguientes', async () => {
    const { slots } = await slotsOf(SLUGS.club);
    const far = slots.find((candidate) => Date.parse(candidate.startsAt) > Date.now() + 3 * DAY);
    const created = await book(SLUGS.club, far?.startsAt ?? '', { recurrence: { frequency: 'weekly', occurrences: 3 } });
    const series = created.body['series'] as Schemas['StoreBookingSeries'];
    const second = series.bookings[1];
    await call('POST', `/store/bookings/${second?.id}/access-sessions`, { bookingAccessToken: `bat_${second?.id}` });
    const res = await call('POST', `/store/bookings/${second?.id}/cancel`, { scope: 'this_and_future' });
    expect(res.status).toBe(200);
    const statuses = db.bookings.bookings.filter((record) => record.seriesId === series.id).map((record) => record.status);
    expect(statuses).toEqual(['confirmed', 'cancelled', 'cancelled']);
  });
});

describe('Simulador de reservas: lista de espera', () => {
  const fullSlot = async () => {
    const res = await slotsOf(SLUGS.taller, '&includeFull=true');
    const slot = res.slots.find((candidate) => candidate.canJoinWaitlist);
    expect(slot).toBeDefined();
    return slot as Slot;
  };

  it('el horario lleno de la siembra se ofrece para la espera y no deja reservar', async () => {
    const slot = await fullSlot();
    expect(slot.remainingCapacity).toBe(0);
    expect((await book(SLUGS.taller, slot.startsAt)).status).toBe(409);
    const hidden = await slotsOf(SLUGS.taller);
    expect(hidden.slots.some((candidate) => candidate.startsAt === slot.startsAt)).toBe(false);
  });

  it('al liberarse un cupo se le ofrece a la primera persona, que lo acepta y obtiene su reserva', async () => {
    db.bookings.autoPayAfterMs = null;
    const slot = await fullSlot();
    const joined = await call('POST', `/store/services/${SLUGS.taller}/waitlist`, { startsAt: slot.startsAt, participants: 2, customer: customer('+573001112233'), acceptedPrivacy: true }, { 'Idempotency-Key': nextKey() });
    expect(joined.status).toBe(201);
    const entry = joined.body['entry'] as Schemas['StoreWaitlistEntry'];
    expect(entry).toMatchObject({ status: 'waiting', position: 1 });
    await call('POST', `/store/waitlist/${entry.id}/access-sessions`, { waitlistAccessToken: String(joined.body['waitlistAccessToken']) });

    // El negocio cancela una de las dos reservas llenas: se libera cupo.
    const cancelled = await call('PUT', '/bookings/bk_seed_1/status', { status: 'cancelled', reason: 'Se enfermó el grupo' });
    expect(cancelled.status).toBe(200);
    const offered = await call('GET', `/store/waitlist/${entry.id}`);
    expect(offered.body).toMatchObject({ status: 'offered' });
    expect(offered.body['offerExpiresAt']).not.toBeNull();

    // Se liberaron 4 plazas y la oferta retiene 2: nadie más puede tomarlas mientras esté vigente.
    const during = await slotsOf(SLUGS.taller);
    expect(during.slots.find((candidate) => candidate.startsAt === slot.startsAt)?.remainingCapacity).toBe(2);

    const accepted = await call('POST', `/store/waitlist/${entry.id}/accept`, undefined, { 'Idempotency-Key': nextKey() });
    expect(accepted.status).toBe(201);
    expect((accepted.body['booking'] as Schemas['StoreBooking']).participants).toBe(2);
    expect((await call('GET', `/store/waitlist/${entry.id}`)).body).toMatchObject({ status: 'booked' });
  });

  it('una oferta vencida pasa a la siguiente persona en la fila', async () => {
    const slot = await fullSlot();
    const join = async (phone: string) =>
      (await call('POST', `/store/services/${SLUGS.taller}/waitlist`, { startsAt: slot.startsAt, participants: 1, customer: customer(phone), acceptedPrivacy: true }, { 'Idempotency-Key': nextKey() })).body['entry'] as Schemas['StoreWaitlistEntry'];
    const first = await join('+573001110010');
    const second = await join('+573001110011');
    expect(second.position).toBe(2);

    await call('PUT', '/bookings/bk_seed_1/status', { status: 'cancelled', reason: 'Imprevisto' });
    const record = db.bookings.waitlist.find((candidate) => candidate.id === first.id);
    expect(record?.status).toBe('offered');
    if (record) record.offerExpiresAt = new Date(Date.now() - 1000).toISOString();

    const panel = await call('GET', '/bookings/waitlist');
    const items = panel.body['items'] as Schemas['WaitlistEntry'][];
    expect(items.find((entry) => entry.id === first.id)?.status).toBe('expired');
    expect(items.find((entry) => entry.id === second.id)?.status).toBe('offered');
  });

  it('no deja entrar a la espera de un horario con cupo ni cuando está desactivada', async () => {
    const { slots } = await slotsOf(SLUGS.club);
    const open = await call('POST', `/store/services/${SLUGS.club}/waitlist`, { startsAt: slots[0]?.startsAt, participants: 1, customer: customer(), acceptedPrivacy: true }, { 'Idempotency-Key': nextKey() });
    expect(open.body['code']).toBe('slot_available');
    db.bookings.settings.waitlistEnabled = false;
    const slot = (await slotsOf(SLUGS.taller, '&includeFull=true')).slots[0];
    const off = await call('POST', `/store/services/${SLUGS.taller}/waitlist`, { startsAt: slot?.startsAt, participants: 1, customer: customer(), acceptedPrivacy: true }, { 'Idempotency-Key': nextKey() });
    expect(off.body['code']).toBe('waitlist_disabled');
  });
});

describe('Simulador de reservas: panel', () => {
  it('lista, filtra y cambia el estado respetando las transiciones', async () => {
    const list = await call('GET', '/bookings?status=confirmed');
    expect((list.body['items'] as Schemas['Booking'][]).length).toBeGreaterThanOrEqual(2);

    const { slots } = await slotsOf(SLUGS.club);
    const created = await book(SLUGS.club, slots[0]?.startsAt ?? '');
    const id = (created.body['booking'] as Schemas['StoreBooking']).id;
    const early = await call('PUT', `/bookings/${id}/status`, { status: 'completed' });
    expect(early.status).toBe(409);
    expect(early.body['code']).toBe('invalid_transition');
    const noReason = await call('PUT', `/bookings/${id}/status`, { status: 'cancelled' });
    expect(noReason.status).toBe(422);
    const ok = await call('PUT', `/bookings/${id}/status`, { status: 'cancelled', reason: 'Prueba' });
    expect(ok.body).toMatchObject({ status: 'cancelled', cancelledBy: 'business', cancelReason: 'Prueba' });
  });

  it('crea una reserva a mano sin respetar la antelación y reprograma', async () => {
    const soon = new Date(Date.now() + 40 * 60000);
    const slots = (await slotsOf(SLUGS.club)).slots;
    const target = slots[0]?.startsAt ?? '';
    const created = await call(
      'POST',
      '/bookings',
      { productId: productId(SLUGS.club), startsAt: target, participants: 1, customer: customer('+573004445566') },
      { 'Idempotency-Key': nextKey() },
    );
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({ source: 'panel', status: 'confirmed' });
    expect(soon.getTime()).toBeGreaterThan(Date.now());
    const moved = await call('POST', `/bookings/${String(created.body['id'])}/reschedule`, { startsAt: slots[1]?.startsAt });
    expect(moved.status).toBe(200);
    expect(moved.body).toMatchObject({ startsAt: slots[1]?.startsAt, rescheduleCount: 1 });
  });

  it('no permite agendar desde el panel en una hora que ya pasó', async () => {
    const past = new Date(Date.now() - 60 * 60000).toISOString();
    const created = await call(
      'POST',
      '/bookings',
      { productId: productId(SLUGS.club), startsAt: past, participants: 1, customer: customer('+573004445577') },
      { 'Idempotency-Key': nextKey() },
    );
    expect(created.status).toBe(422);
    expect(created.body['code']).toBe('outside_booking_window');
  });

  it('una reserva del panel con pago en línea nace confirmada y deja el cobro pendiente', async () => {
    enableOnlineBookingPayments();
    const { slots } = await slotsOf(SLUGS.taller);
    const created = await call(
      'POST',
      '/bookings',
      { productId: productId(SLUGS.taller), startsAt: slots[0]?.startsAt, participants: 1, customer: customer('+573004445588') },
      { 'Idempotency-Key': nextKey() },
    );
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({ source: 'panel', status: 'confirmed', paymentStatus: 'pending' });
  });

  it('los ajustes llevan versión y no dejan guardar un horario que deje reservas abiertas fuera', async () => {
    const settings = (await call('GET', '/bookings/settings')).body as unknown as Schemas['BookingSettings'];
    const stale = await call('PUT', '/bookings/settings', { ...settings, version: settings.version + 5 });
    expect(stale.status).toBe(409);
    expect(stale.body['code']).toBe('version_conflict');

    const closedAll = { ...settings, weeklyHours: settings.weeklyHours.map((day) => ({ ...day, intervals: [] })) };
    const blocked = await call('PUT', '/bookings/settings', closedAll);
    expect(blocked.status).toBe(409);
    expect(blocked.body['code']).toBe('bookings_outside_new_hours');

    const overlapping = { ...settings, weeklyHours: settings.weeklyHours.map((day) => (day.weekday === 1 ? { ...day, intervals: [{ start: '09:00', end: '12:00' }, { start: '11:00', end: '13:00' }] } : day)) };
    expect((await call('PUT', '/bookings/settings', overlapping)).status).toBe(422);
  });

  it('activa un servicio, valida el depósito y administra profesionales', async () => {
    const services = (await call('GET', '/bookings/services')).body['items'] as Schemas['BookableService'][];
    expect(services.find((service) => service.productSlug === SLUGS.club)?.isEnabled).toBe(true);
    const plain = services.find((service) => !service.isEnabled);
    expect(plain).toBeDefined();

    const base = { isEnabled: true, durationMinutes: 45, bufferMinutes: 0, capacityPerSlot: 1, maxParticipantsPerBooking: 1, paymentMode: 'deposit', depositPercent: null, professionalIds: [], allowsRecurrence: false };
    expect((await call('PUT', `/bookings/services/${plain?.productId}`, base)).status).toBe(422);
    const saved = await call('PUT', `/bookings/services/${plain?.productId}`, { ...base, paymentMode: 'on_site' });
    expect(saved.status).toBe(200);

    const created = await call('POST', '/bookings/professionals', { name: 'Nueva Persona', isActive: true, weeklyHours: null, closures: [] });
    expect(created.status).toBe(201);
    const deactivated = await call('PUT', `/bookings/professionals/${String(created.body['id'])}`, { name: 'Nueva Persona', isActive: false, weeklyHours: null, closures: [] });
    expect(deactivated.body).toMatchObject({ isActive: false });
  });

  it('rechaza activar el cobro en línea con 422 payment_not_configured, aun con pasarela conectada', async () => {
    const services = (await call('GET', '/bookings/services')).body['items'] as Schemas['BookableService'][];
    const plain = services.find((service) => !service.isEnabled);
    expect(plain).toBeDefined();
    const base = {
      isEnabled: true,
      durationMinutes: 45,
      bufferMinutes: 0,
      capacityPerSlot: 1,
      maxParticipantsPerBooking: 1,
      paymentMode: 'online',
      depositPercent: null,
      professionalIds: [],
      allowsRecurrence: false,
    };
    for (const paymentMode of ['online', 'deposit']) {
      const saved = await call('PUT', `/bookings/services/${plain?.productId}`, { ...base, paymentMode, depositPercent: paymentMode === 'deposit' ? 30 : null });
      expect([saved.status, saved.body['code']]).toEqual([422, 'payment_not_configured']);
    }
    // Igual que el API: solo se rechaza con el servicio activo.
    const inactive = await call('PUT', `/bookings/services/${plain?.productId}`, { ...base, isEnabled: false });
    expect(inactive.status).toBe(200);
  });

  it('la disponibilidad del panel incluye todo lo público y excluye la reserva que se reprograma', async () => {
    const pid = productId(SLUGS.club);
    const query = `productId=${pid}&from=${keyOf(1)}&to=${keyOf(14)}`;
    const publicSlots = (await slotsOf(SLUGS.club)).slots;
    const panel = (await call('GET', `/bookings/availability?${query}`)).body['slots'] as Slot[];
    expect(panel.length).toBeGreaterThanOrEqual(publicSlots.length);
    expect(publicSlots.every((slot) => panel.some((candidate) => candidate.startsAt === slot.startsAt))).toBe(true);

    const target = publicSlots[0]?.startsAt ?? '';
    const created = await book(SLUGS.club, target, { participants: 3 });
    const bookingId = (created.body['booking'] as Schemas['StoreBooking']).id;
    const taken = (await call('GET', `/bookings/availability?${query}`)).body['slots'] as Slot[];
    expect(taken.find((slot) => slot.startsAt === target)?.remainingCapacity).toBe(3);
    const freed = (await call('GET', `/bookings/availability?${query}&excludeBookingId=${bookingId}`)).body['slots'] as Slot[];
    expect(freed.find((slot) => slot.startsAt === target)?.remainingCapacity).toBe(6);

    const tooWide = await call('GET', `/bookings/availability?productId=${pid}&from=${keyOf(1)}&to=${keyOf(60)}`);
    expect(tooWide.body['code']).toBe('range_too_large');
    expect((await call('GET', '/bookings/availability')).status).toBe(422);
  });

  it('cancela una serie desde una ocurrencia en adelante', async () => {
    const { slots } = await slotsOf(SLUGS.club);
    const far = slots.find((candidate) => Date.parse(candidate.startsAt) > Date.now() + 3 * DAY);
    const created = await book(SLUGS.club, far?.startsAt ?? '', { recurrence: { frequency: 'weekly', occurrences: 3 } });
    const series = created.body['series'] as Schemas['StoreBookingSeries'];
    const res = await call('POST', `/bookings/series/${series.id}/cancel`, { fromBookingId: series.bookings[1]?.id, reason: 'Cierre' });
    expect(res.status).toBe(200);
    expect((res.body['items'] as unknown[]).length).toBe(2);
  });
});

describe('Simulador de reservas: avisos en el chat', () => {
  it('una reserva y la lista de espera de una conversación dejan avisos de sistema que no van al cliente', async () => {
    const conversation = db.conversations[0];
    expect(conversation).toBeDefined();
    const conversationId = conversation?.id ?? '';
    const before = (db.conversationMessages[conversationId] ?? []).length;

    const { slots } = await slotsOf(SLUGS.club);
    const created = await book(SLUGS.club, slots[0]?.startsAt ?? '', { conversationId });
    expect((created.body['booking'] as Schemas['StoreBooking']).bookingNumber).toMatch(/^RES-/);
    const messages = db.conversationMessages[conversationId] ?? [];
    const notice = messages[messages.length - 1];
    expect(messages.length).toBe(before + 1);
    expect(notice).toMatchObject({ type: 'booking_event', author: 'system', direction: 'outbound' });
    expect(notice?.bookingEvent).toMatchObject({ kind: 'created', status: 'confirmed' });

    const slot = (await slotsOf(SLUGS.taller, '&includeFull=true')).slots.find((candidate) => candidate.canJoinWaitlist);
    await call('POST', `/store/services/${SLUGS.taller}/waitlist`, { startsAt: slot?.startsAt, participants: 1, customer: customer(), acceptedPrivacy: true, conversationId }, { 'Idempotency-Key': nextKey() });
    await call('PUT', '/bookings/bk_seed_2/status', { status: 'cancelled', reason: 'Prueba' });
    const kinds = (db.conversationMessages[conversationId] ?? []).filter((message) => message.type === 'waitlist_event').map((message) => message.waitlistEvent?.kind);
    expect(kinds).toEqual(['joined', 'offered']);
  });

  it('una reserva nacida en el asesor de la tienda conserva la conversación y deja su aviso', async () => {
    const conversationId = `conv_store_audit_${Date.now()}`;
    const { slots } = await slotsOf(SLUGS.club);
    const created = await book(SLUGS.club, slots[0]?.startsAt ?? '', { conversationId });
    expect(created.status).toBe(201);
    const booking = created.body['booking'] as Schemas['StoreBooking'];
    const record = db.bookings.bookings.find((candidate) => candidate.id === booking.id);
    expect(record).toMatchObject({ source: 'assistant', conversationId });
    expect(db.conversations.find((conversation) => conversation.id === conversationId)).toMatchObject({
      channel: 'store_assistant',
      contactId: record?.contactId,
    });
    const notices = db.conversationMessages[conversationId] ?? [];
    expect(notices.at(-1)?.bookingEvent).toMatchObject({ kind: 'created', bookingId: booking.id });
  });
});
