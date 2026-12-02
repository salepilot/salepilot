import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type ApiResult, type Harness, type TestStore } from '../../../testing/harness.js';
import { DAY_MS, dateKeyOf } from '../domain/time.js';

type Json = Record<string, unknown>;
const list = (value: unknown): Json[] => (Array.isArray(value) ? value.map((item) => Object(item)) : []);

describe('reservas: agenda del panel y de la tienda', { timeout: 240_000 }, () => {
  let h: Harness;
  let phoneSeq = 0;
  let keySeq = 0;
  let ipSeq = 0;
  beforeAll(async () => {
    h = await startHarness();
  });
  afterAll(async () => {
    await h.stop();
  });

  const nextPhone = (): string => `+57311${String(++phoneSeq).padStart(7, '0')}`;
  const key = (): Record<string, string> => ({ 'idempotency-key': `clave-${++keySeq}` });
  const ip = (): string => `10.9.${Math.floor(++ipSeq / 250)}.${ipSeq % 250}`;
  const range = (): string => {
    const now = h.clock.now().getTime();
    return `from=${dateKeyOf(now + 3 * DAY_MS)}&to=${dateKeyOf(now + 12 * DAY_MS)}`;
  };

  const serviceBody = (change: Json = {}): Json => ({
    isEnabled: true,
    durationMinutes: 60,
    bufferMinutes: 0,
    capacityPerSlot: 1,
    maxParticipantsPerBooking: 1,
    paymentMode: 'on_site',
    depositPercent: null,
    professionalIds: [],
    allowsRecurrence: false,
    ...change,
  });

  const settingsBody = async (store: TestStore, change: Json = {}): Promise<Json> => {
    const current = (await h.api(store.tenant, 'owner', 'GET', '/bookings/settings')).body;
    const rest = Object.fromEntries(Object.entries(current).filter(([name]) => name !== 'timezone'));
    return { ...rest, closures: [], ...change };
  };

  /** Tienda publicada cuyo producto se reserva. */
  const newAgenda = async (change: Json = {}): Promise<{ store: TestStore; slug: string }> => {
    const store = await h.newStore(await h.newTenant(), { stock: 10 });
    // La agenda solo existe para negocios que venden servicios: se declara antes de configurarla.
    expect((await h.api(store.tenant, 'owner', 'PUT', '/bookings/activation', { sellsServices: true })).status).toBe(200);
    const saved = await h.api(store.tenant, 'owner', 'PUT', `/bookings/services/${store.productId}`, serviceBody(change));
    expect(saved.status).toBe(200);
    return { store, slug: String(saved.body['productSlug']) };
  };

  const slotsOf = async (store: TestStore, slug: string, extra = ''): Promise<Json[]> => {
    const response = await h.shop(store, 'GET', `/services/${slug}/availability?${range()}${extra}`);
    expect(response.status).toBe(200);
    return list(response.body['slots']);
  };

  const customer = (phone = nextPhone()): Json => ({ fullName: 'Laura Prueba', phone, email: `laura${phoneSeq}@ejemplo.co` });

  const book = (store: TestStore, startsAt: unknown, headers = key(), change: Json = {}): Promise<ApiResult> =>
    h.shop(
      store,
      'POST',
      '/bookings',
      { productId: store.productId, startsAt, participants: 1, customer: customer(), acceptedPrivacy: true, ...change },
      headers,
      ip(),
    );

  const sessionOf = async (store: TestStore, kind: 'bookings' | 'waitlist', id: string, token: string): Promise<Record<string, string>> => {
    const field = kind === 'bookings' ? 'bookingAccessToken' : 'waitlistAccessToken';
    const response = await h.shop(store, 'POST', `/${kind}/${id}/access-sessions`, { [field]: token }, {}, ip());
    expect(response.status).toBe(200);
    return { cookie: String(response.headers['set-cookie']).split(';')[0] ?? '' };
  };

  it('la agenda nace con valores por defecto y guardarla exige la versión vigente', async () => {
    const { store } = await newAgenda();
    const body = await settingsBody(store, { leadTimeMinutes: 60 });
    const saved = await h.api(store.tenant, 'owner', 'PUT', '/bookings/settings', body);
    expect(saved.status).toBe(200);
    expect(saved.body).toMatchObject({ version: 2, leadTimeMinutes: 60, timezone: 'America/Bogota' });

    const stale = await h.api(store.tenant, 'owner', 'PUT', '/bookings/settings', body);
    expect(stale.status).toBe(409);
    expect(stale.body['code']).toBe('version_conflict');
    expect((await h.api(store.tenant, 'agent', 'PUT', '/bookings/settings', body)).status).toBe(403);
  });

  it('el cobro en línea de reservas se rechaza mientras no exista', async () => {
    const { store } = await newAgenda();
    const response = await h.api(store.tenant, 'owner', 'PUT', `/bookings/services/${store.productId}`, serviceBody({ paymentMode: 'online' }));
    expect(response.status).toBe(422);
    expect(response.body['code']).toBe('payment_not_configured');
  });

  it('la ficha pública marca el servicio como reservable y cotiza con impuestos', async () => {
    const { store, slug } = await newAgenda();
    const detail = await h.shop(store, 'GET', `/products/${slug}`);
    expect(Object(detail.body['booking'])).toMatchObject({ durationMinutes: 60, paymentMode: 'on_site' });
    const quote = await h.shop(store, 'GET', `/services/${slug}/quote?participants=1`);
    expect(quote.body).toMatchObject({ totalCop: store.priceCop, balanceCop: store.priceCop, depositCop: 0 });
  });

  it('dos personas a la vez no toman el mismo cupo', async () => {
    const { store, slug } = await newAgenda();
    const startsAt = (await slotsOf(store, slug))[0]?.['startsAt'];

    const results = await Promise.all([book(store, startsAt), book(store, startsAt)]);

    expect(results.map((result) => result.status).sort()).toEqual([201, 409]);
    expect(results.find((result) => result.status === 409)?.body['code']).toBe('slot_unavailable');
    expect((await slotsOf(store, slug)).some((slot) => slot['startsAt'] === startsAt)).toBe(false);
  });

  it('repetir con la misma clave devuelve la misma reserva y otra petición con esa clave es 409', async () => {
    const { store, slug } = await newAgenda();
    const [first, second] = await slotsOf(store, slug);
    const headers = key();
    const body = { customer: customer() };

    const created = await book(store, first?.['startsAt'], headers, body);
    const repeated = await book(store, first?.['startsAt'], headers, body);
    const reused = await book(store, second?.['startsAt'], headers, body);

    expect(created.status).toBe(201);
    expect(repeated.status).toBe(200);
    expect(Object(repeated.body['booking'])['id']).toBe(Object(created.body['booking'])['id']);
    expect(reused.status).toBe(409);
    expect(reused.body['code']).toBe('idempotency_key_reused');
  });

  it('consultar y cancelar exige la sesión; al cancelar se libera el cupo y se avisa por correo', async () => {
    const { store, slug } = await newAgenda();
    const startsAt = (await slotsOf(store, slug))[0]?.['startsAt'];
    const created = await book(store, startsAt);
    await h.flushMail();
    const id = String(Object(created.body['booking'])['id']);
    const token = String(created.body['bookingAccessToken']);
    expect(h.mails.some((mail) => mail.kind === 'store-notice' && mail.text?.includes(`reservas/${id}?token=`) === true)).toBe(true);

    expect((await h.shop(store, 'GET', `/bookings/${id}`)).status).toBe(401);
    const wrong = await h.shop(store, 'POST', `/bookings/${id}/access-sessions`, { bookingAccessToken: 'bat_otro' }, {}, ip());
    expect(wrong.status).toBe(401);

    const session = await sessionOf(store, 'bookings', id, token);
    expect((await h.shop(store, 'GET', `/bookings/${id}`, undefined, session)).body).toMatchObject({ status: 'confirmed', canCancel: true });
    const cancelled = await h.shop(store, 'POST', `/bookings/${id}/cancel`, {}, session);
    expect(cancelled.body).toMatchObject({ status: 'cancelled', canCancel: false });
    expect((await slotsOf(store, slug)).some((slot) => slot['startsAt'] === startsAt)).toBe(true);
  });

  it('el cupo liberado se ofrece a la primera persona de la lista de espera y aceptarlo crea la reserva', async () => {
    const { store, slug } = await newAgenda();
    const saved = await h.api(store.tenant, 'owner', 'PUT', '/bookings/settings', await settingsBody(store, { waitlistEnabled: true }));
    expect(saved.status).toBe(200);
    const startsAt = (await slotsOf(store, slug))[0]?.['startsAt'];
    const created = await book(store, startsAt);
    const bookingId = String(Object(created.body['booking'])['id']);

    const joined = await h.shop(
      store,
      'POST',
      `/services/${slug}/waitlist`,
      { startsAt, participants: 1, customer: customer(), acceptedPrivacy: true },
      key(),
      ip(),
    );
    expect(joined.status).toBe(201);
    expect(Object(joined.body['entry'])).toMatchObject({ status: 'waiting', position: 1 });
    const entryId = String(Object(joined.body['entry'])['id']);

    const cancelled = await h.api(store.tenant, 'agent', 'PUT', `/bookings/${bookingId}/status`, { status: 'cancelled', reason: 'No podemos atender' });
    expect(cancelled.status).toBe(200);

    const session = await sessionOf(store, 'waitlist', entryId, String(joined.body['waitlistAccessToken']));
    expect((await h.shop(store, 'GET', `/waitlist/${entryId}`, undefined, session)).body['status']).toBe('offered');
    // La oferta retiene el cupo: nadie más puede tomarlo.
    expect((await book(store, startsAt)).status).toBe(409);

    const accepted = await h.shop(store, 'POST', `/waitlist/${entryId}/accept`, undefined, { ...session, ...key() });
    expect(accepted.status).toBe(201);
    expect(Object(accepted.body['booking'])['status']).toBe('confirmed');
    expect((await h.shop(store, 'GET', `/waitlist/${entryId}`, undefined, session)).body['status']).toBe('booked');
  });

  it('una oferta vencida pasa a la siguiente persona', async () => {
    const { store, slug } = await newAgenda();
    await h.api(store.tenant, 'owner', 'PUT', '/bookings/settings', await settingsBody(store, { waitlistEnabled: true, waitlistOfferMinutes: 5 }));
    const startsAt = (await slotsOf(store, slug))[0]?.['startsAt'];
    const created = await book(store, startsAt);
    const join = () =>
      h.shop(store, 'POST', `/services/${slug}/waitlist`, { startsAt, participants: 1, customer: customer(), acceptedPrivacy: true }, key(), ip());
    await join();
    h.clock.advanceMinutes(1);
    await join();
    await h.api(store.tenant, 'owner', 'PUT', `/bookings/${Object(created.body['booking'])['id']}/status`, { status: 'cancelled', reason: 'Cierre' });

    h.clock.advanceMinutes(6);
    expect((await h.runJob('bookings-expire-offers')).status).toBe(200);

    const entries = list((await h.api(store.tenant, 'owner', 'GET', '/bookings/waitlist')).body['items']);
    expect(entries.map((entry) => entry['status']).sort()).toEqual(['expired', 'offered']);
  });

  it('el panel crea, reprograma y completa; no marca completada antes de la hora', async () => {
    const { store, slug } = await newAgenda();
    const [first, second] = await slotsOf(store, slug);
    const created = await h.api(
      store.tenant,
      'agent',
      'POST',
      '/bookings',
      { productId: store.productId, startsAt: first?.['startsAt'], participants: 1, customer: customer() },
      key(),
    );
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({ source: 'panel', status: 'confirmed', paymentStatus: 'pay_on_site' });
    const id = String(created.body['id']);

    const early = await h.api(store.tenant, 'agent', 'PUT', `/bookings/${id}/status`, { status: 'completed' });
    expect(early.body['code']).toBe('invalid_transition');

    const moved = await h.api(store.tenant, 'agent', 'POST', `/bookings/${id}/reschedule`, { startsAt: second?.['startsAt'] });
    expect(moved.body).toMatchObject({ startsAt: second?.['startsAt'], rescheduleCount: 1 });

    const found = await h.api(store.tenant, 'viewer', 'GET', `/bookings?status=confirmed&q=laura`);
    expect(found.body).toMatchObject({ items: [{ id }] });
    // Solo lectura: el teléfono sale enmascarado.
    expect(String(list(found.body['items'])[0]?.['contactPhone'])).toContain('••');
    expect((await h.api(store.tenant, 'viewer', 'PUT', `/bookings/${id}/status`, { status: 'no_show' })).status).toBe(403);
  });

  it('cambiar el horario con reservas fuera de él responde 409 con sus ids', async () => {
    const { store, slug } = await newAgenda();
    const created = await book(store, (await slotsOf(store, slug))[0]?.['startsAt']);
    const closedWeek = [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ weekday, intervals: [] }));
    const response = await h.api(store.tenant, 'owner', 'PUT', '/bookings/settings', await settingsBody(store, { weeklyHours: closedWeek }));
    expect(response.status).toBe(409);
    expect(response.body['code']).toBe('bookings_outside_new_hours');
    expect(Object(response.body['details'])['bookingIds']).toEqual([Object(created.body['booking'])['id']]);
  });

  it('una serie se crea completa o no se crea', async () => {
    const { store, slug } = await newAgenda({ allowsRecurrence: true });
    const startsAt = String((await slotsOf(store, slug))[0]?.['startsAt']);
    const nextWeek = new Date(Date.parse(startsAt) + 7 * DAY_MS).toISOString();
    expect((await book(store, nextWeek)).status).toBe(201);

    const series = await book(store, startsAt, key(), { recurrence: { frequency: 'weekly', occurrences: 3 } });
    expect(series.status).toBe(409);
    expect(series.body['code']).toBe('series_slot_unavailable');
    expect(await h.countDocs('bookings', { tenantId: store.tenant.tenantId })).toBe(1);
  });

  describe('solo para negocios que venden servicios', () => {
    it('sin declarar y sin servicios, la agenda no aplica y la activación sí se lee', async () => {
      const store = await h.newStore(await h.newTenant(), { stock: 10 });
      const activation = await h.api(store.tenant, 'owner', 'GET', '/bookings/activation');
      expect(activation.body).toEqual({ sellsServices: false, isDeclared: false });
      for (const path of ['/bookings', '/bookings/settings', '/bookings/services', '/bookings/professionals']) {
        const response = await h.api(store.tenant, 'owner', 'GET', path);
        expect(response.status, path).toBe(403);
        expect(response.body['code']).toBe('services_not_enabled');
      }
      const configure = await h.api(store.tenant, 'owner', 'PUT', `/bookings/services/${store.productId}`, serviceBody());
      expect(configure.body['code']).toBe('services_not_enabled');
    });

    it('solo propietario y administración declaran; el resto solo lee', async () => {
      const store = await h.newStore(await h.newTenant(), { stock: 10 });
      expect((await h.api(store.tenant, 'agent', 'PUT', '/bookings/activation', { sellsServices: true })).status).toBe(403);
      expect((await h.api(store.tenant, 'agent', 'GET', '/bookings/activation')).status).toBe(200);
      expect((await h.api(store.tenant, 'owner', 'PUT', '/bookings/activation', { sellsServices: 'sí' })).status).toBe(422);
      const declared = await h.api(store.tenant, 'admin', 'PUT', '/bookings/activation', { sellsServices: true });
      expect(declared.body).toEqual({ sellsServices: true, isDeclared: true });
      expect((await h.api(store.tenant, 'owner', 'GET', '/bookings/settings')).status).toBe(200);
    });

    it('un negocio que ya usaba la agenda sigue activo sin declarar nada', async () => {
      const store = await h.newStore(await h.newTenant(), { stock: 10 });
      await h.api(store.tenant, 'owner', 'PUT', '/bookings/activation', { sellsServices: true });
      await h.api(store.tenant, 'owner', 'PUT', `/bookings/services/${store.productId}`, serviceBody());
      await h.mongo.db.collection<{ _id: string }>('booking_activation').deleteOne({ _id: store.tenant.tenantId });
      expect((await h.api(store.tenant, 'owner', 'GET', '/bookings/activation')).body).toEqual({ sellsServices: true, isDeclared: false });
    });

    it('apagarla no borra nada, la tienda deja de ofrecer reservas y lo ya reservado sigue accesible', async () => {
      const { store, slug } = await newAgenda();
      const created = await book(store, (await slotsOf(store, slug))[0]?.['startsAt']);
      expect(created.status).toBe(201);
      const id = String(Object(created.body['booking'])['id']);

      // Con una reserva abierta no se puede apagar.
      const blocked = await h.api(store.tenant, 'owner', 'PUT', '/bookings/activation', { sellsServices: false });
      expect(blocked.status).toBe(409);
      expect(blocked.body['code']).toBe('open_bookings_exist');
      expect(Object(blocked.body['details'])['count']).toBe(1);

      expect((await h.api(store.tenant, 'owner', 'PUT', `/bookings/${id}/status`, { status: 'cancelled', reason: 'Prueba' })).status).toBe(200);
      const off = await h.api(store.tenant, 'owner', 'PUT', '/bookings/activation', { sellsServices: false });
      expect(off.body).toEqual({ sellsServices: false, isDeclared: true });

      expect((await h.api(store.tenant, 'owner', 'GET', '/bookings')).status).toBe(403);
      const availability = await h.shop(store, 'GET', `/services/${slug}/availability?${range()}`);
      expect(availability.status).toBe(422);
      expect(availability.body['code']).toBe('service_not_bookable');
      expect((await book(store, new Date(h.clock.now().getTime() + 5 * DAY_MS).toISOString())).status).toBe(422);

      // Nada se borró: al volver a activarla, el servicio y la reserva siguen.
      await h.api(store.tenant, 'owner', 'PUT', '/bookings/activation', { sellsServices: true });
      expect((await h.api(store.tenant, 'owner', 'GET', `/bookings/${id}`)).status).toBe(200);
      expect(list((await h.api(store.tenant, 'owner', 'GET', '/bookings/services?isEnabled=true')).body['items'])).toHaveLength(1);
    });
  });

  describe('eventos (shows, hora loca)', () => {
    const night = [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ weekday, intervals: [{ start: '19:00', end: '23:00' }] }));
    const venue = { address: 'Calle 10 # 20-30, salón comunal', city: 'Medellín', reference: 'Torre 2' };
    const eventBody = (change: Json = {}): Json => serviceBody({ kind: 'event', durationMinutes: 120, bufferMinutes: 60, ownHours: night, ...change });

    it('ofrece horarios solo dentro del horario propio, aunque el negocio cierre antes', async () => {
      const { store, slug } = await newAgenda(eventBody());
      const slots = await slotsOf(store, slug);
      expect(slots.length).toBeGreaterThan(0);
      for (const slot of slots) expect(String(slot['startsAt'])).toMatch(/T(19|20|21):/);
    });

    it('exige el lugar, nace por confirmar y el negocio la acepta; la lista de espera no aplica', async () => {
      const { store, slug } = await newAgenda(eventBody());
      const startsAt = (await slotsOf(store, slug))[0]?.['startsAt'];

      const withoutVenue = await book(store, startsAt);
      expect(withoutVenue.status).toBe(422);
      expect(JSON.stringify(withoutVenue.body)).toContain('venue');

      const created = await book(store, startsAt, key(), { venue });
      expect(created.status).toBe(201);
      const booking = Object(created.body['booking']);
      expect(booking['status']).toBe('pending_confirmation');
      expect(booking['venue']).toMatchObject({ address: venue.address, city: 'Medellín' });

      const id = String(booking['id']);
      const panel = await h.api(store.tenant, 'owner', 'GET', `/bookings/${id}`);
      expect(panel.body['venue']).toMatchObject({ city: 'Medellín', reference: 'Torre 2' });
      const confirmed = await h.api(store.tenant, 'owner', 'PUT', `/bookings/${id}/status`, { status: 'confirmed' });
      expect(confirmed.body['status']).toBe('confirmed');

      await h.api(store.tenant, 'owner', 'PUT', '/bookings/settings', await settingsBody(store, { waitlistEnabled: true }));
      const full = await h.shop(store, 'POST', `/services/${slug}/waitlist`, { startsAt, participants: 1, customer: customer(), acceptedPrivacy: true }, key(), ip());
      expect(full.status).toBe(422);
    });

    it('cambiar el horario del negocio no afecta a un evento con horario propio', async () => {
      const { store, slug } = await newAgenda(eventBody());
      expect((await book(store, (await slotsOf(store, slug))[0]?.['startsAt'], key(), { venue })).status).toBe(201);
      const closedWeek = [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ weekday, intervals: [] }));
      const response = await h.api(store.tenant, 'owner', 'PUT', '/bookings/settings', await settingsBody(store, { weeklyHours: closedWeek }));
      expect(response.status).toBe(200);
    });

    it('rechaza repetir un evento y un horario propio mal formado', async () => {
      const { store } = await newAgenda(eventBody());
      const recurrence = await h.api(store.tenant, 'owner', 'PUT', `/bookings/services/${store.productId}`, eventBody({ allowsRecurrence: true }));
      expect(recurrence.status).toBe(422);
      const overlapping = night.map((day) => ({ ...day, intervals: [{ start: '19:00', end: '22:00' }, { start: '21:00', end: '23:00' }] }));
      const bad = await h.api(store.tenant, 'owner', 'PUT', `/bookings/services/${store.productId}`, eventBody({ ownHours: overlapping }));
      expect(bad.status).toBe(422);
    });

    it('una cita sigue sin pedir lugar y su vista lo trae vacío', async () => {
      const { store, slug } = await newAgenda();
      const created = await book(store, (await slotsOf(store, slug))[0]?.['startsAt']);
      expect(created.status).toBe(201);
      expect(Object(created.body['booking'])['venue']).toBeNull();
    });
  });

  it('otro negocio no ve ni cambia las reservas', async () => {
    const { store, slug } = await newAgenda();
    const created = await book(store, (await slotsOf(store, slug))[0]?.['startsAt']);
    const other = await h.newTenant();
    await h.api(other, 'owner', 'PUT', '/bookings/activation', { sellsServices: true });
    const id = String(Object(created.body['booking'])['id']);
    expect((await h.api(other, 'owner', 'GET', `/bookings/${id}`)).status).toBe(404);
    expect(list((await h.api(other, 'owner', 'GET', '/bookings')).body['items'])).toHaveLength(0);
  });

  it('suprimir el contacto retira sus datos de la reserva', async () => {
    const { store, slug } = await newAgenda();
    const created = await book(store, (await slotsOf(store, slug))[0]?.['startsAt']);
    const id = String(Object(created.body['booking'])['id']);
    const contactId = String((await h.api(store.tenant, 'owner', 'GET', `/bookings/${id}`)).body['contactId']);

    expect((await h.api(store.tenant, 'owner', 'POST', `/contacts/${contactId}/erasure`)).status).toBeLessThan(300);

    const after = await h.api(store.tenant, 'owner', 'GET', `/bookings/${id}`);
    expect(after.body).toMatchObject({ contactName: 'Datos suprimidos', contactPhone: '', notes: null });
  });
});
