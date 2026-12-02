import type { components } from '@salepilot/contract';
import { AppError, notFound, validationFailed } from '../../../shared/errors.js';
import { newId } from '../../../shared/ids.js';
import { enforceRateLimit } from '../../../shared/rateLimit/rateLimiter.js';
import { findSlot, slotFits } from '../domain/availability.js';
import { BOOKING_LIMITS, BOOKING_RATE_LIMITS, OPEN_STATUSES, amountsFor, kindOf, needsOnlinePayment, windowOf } from '../domain/rules.js';
import { MINUTE_MS, toBogotaIso } from '../domain/time.js';
import type { BookingRecord, ServiceRecord, WaitlistRecord } from '../domain/types.js';
import { requireServices, servicesEnabled, SERVICES_NOT_ENABLED } from './activation.js';
import { bookingProblem, loadAgenda, settingsOf } from './agenda.js';
import { announceWaitlist, mailWaitlist } from './announce.js';
import { beginAttempt } from './idempotency.js';
import { bookableService, cancelBookings, cancelWaitlist, createBookings, offerNext, refreshWaitlist, rescheduleBooking } from './lifecycle.js';
import { availabilityFor, checkRange, type AvailabilityInput } from './panelUseCases.js';
import type { BookingDeps, ServiceProduct } from './ports.js';
import { toStoreBooking, toStoreCreated, toStoreWaitlist } from './views.js';

type Schemas = components['schemas'];
type Created = { status: 200 | 201; body: Schemas['StoreBookingCreated'] };

/** Los errores del plan nunca se cuentan a quien compra: para la tienda, el servicio simplemente no recibe reservas. */
const publicly = async <T>(task: () => Promise<T>): Promise<T> => {
  try {
    return await task();
  } catch (error) {
    if (error instanceof AppError && (error.statusCode === 402 || error.code === SERVICES_NOT_ENABLED)) {
      throw new AppError(422, 'service_not_bookable', 'El negocio no puede recibir esta reserva por ahora. Escríbele directamente.');
    }
    throw error;
  }
};

const storeService = async (
  deps: BookingDeps,
  tenantId: string,
  product: ServiceProduct | null,
): Promise<{ product: ServiceProduct; service: ServiceRecord }> =>
  publicly(async () => {
    await requireServices(deps, tenantId);
    await deps.gate.requireFeature(tenantId, 'bookings');
    const found = await bookableService(deps, tenantId, product);
    if (needsOnlinePayment(found.service.paymentMode)) throw bookingProblem.notBookable();
    return found;
  });

export const getStoreAvailability = async (
  deps: BookingDeps,
  host: string,
  ip: string,
  slug: string,
  input: AvailabilityInput,
): Promise<Schemas['StoreAvailability']> => {
  await enforceRateLimit(deps.limiter, BOOKING_RATE_LIMITS.availability, ip);
  const { tenantId } = await deps.shops.resolve(host);
  checkRange(input.from, input.to);
  const { product, service } = await storeService(deps, tenantId, await deps.catalog.findBySlug(tenantId, slug));
  return availabilityFor(deps, tenantId, { productId: product.id, service }, input, { ignoreLeadTime: false });
};

export const getStoreQuote = async (deps: BookingDeps, host: string, slug: string, participants: number): Promise<Schemas['StoreQuote']> => {
  const { tenantId } = await deps.shops.resolve(host);
  const { product, service } = await storeService(deps, tenantId, await deps.catalog.findBySlug(tenantId, slug));
  if (participants > service.maxParticipantsPerBooking) {
    throw validationFailed([{ field: 'participants', error: `Este servicio admite hasta ${service.maxParticipantsPerBooking} personas por reserva.` }]);
  }
  return { participants, ...amountsFor(service, product.priceCop, product.tax, participants) };
};

/** La conversación del asistente solo se enlaza si existe en este negocio. */
const originOf = async (deps: BookingDeps, tenantId: string, conversationId: string | null | undefined): Promise<string | null> =>
  conversationId && (await deps.conversations.isStoreAssistant(tenantId, conversationId)) ? conversationId : null;

export const createStoreBooking = async (
  deps: BookingDeps,
  host: string,
  ip: string,
  idempotencyKey: string | undefined,
  input: Schemas['StoreBookingCreate'],
): Promise<Created> => {
  const { tenantId } = await deps.shops.resolve(host);
  await enforceRateLimit(deps.limiter, BOOKING_RATE_LIMITS.create, ip);
  return deps.store.withAgendaLock(tenantId, async () => {
    const attempt = await beginAttempt(deps, tenantId, 'store-booking', idempotencyKey, input);
    const now = deps.clock.now();
    if (attempt.previous) {
      const records = await deps.store.findBookings(tenantId, attempt.previous);
      return { status: 200, body: toStoreCreated(deps, await settingsOf(deps, tenantId), records, now) };
    }
    await refreshWaitlist(deps, tenantId);
    const { product, service } = await storeService(deps, tenantId, await deps.catalog.findById(tenantId, input.productId));
    const { fullName, phone } = input.customer;
    const email = input.customer.email ?? null;
    if ((await deps.store.countOpenByPhone(tenantId, phone, now)) >= BOOKING_LIMITS.openPerPhone) throw bookingProblem.tooManyOpen();
    const conversationId = await originOf(deps, tenantId, input.conversationId);
    const { id: contactId } = await deps.contacts.findOrCreate(tenantId, { fullName, phone, email });
    const records = await publicly(() =>
      createBookings(deps, {
        tenantId,
        product,
        service,
        startsAt: new Date(input.startsAt),
        participants: input.participants,
        professionalId: input.professionalId ?? null,
        person: { contactId, fullName, phone, email },
        notes: input.notes?.trim() || null,
        venue: input.venue ? { address: input.venue.address.trim(), city: input.venue.city.trim(), reference: input.venue.reference?.trim() || null } : null,
        conversationId,
        source: conversationId ? 'assistant' : 'store',
        recurrence: input.recurrence ?? null,
        fromPanel: false,
      }),
    );
    await attempt.remember(records.map((record) => record.id));
    return { status: 201, body: toStoreCreated(deps, await settingsOf(deps, tenantId), records, now) };
  });
};

export const openAccessSession = async (
  deps: BookingDeps,
  host: string,
  ip: string,
  kind: 'booking' | 'waitlist',
  id: string,
  token: string,
): Promise<{ value: string; expiresAt: Date }> => {
  const { tenantId } = await deps.shops.resolve(host);
  await enforceRateLimit(deps.limiter, BOOKING_RATE_LIMITS.access, ip);
  const found = kind === 'booking' ? await deps.store.findBooking(tenantId, id) : await deps.store.findWaitlist(tenantId, id);
  if (!found) throw notFound();
  if (!deps.access.verifyToken(kind, id, token)) throw bookingProblem.invalidAccessToken();
  return deps.access.sessionFor(kind, id, deps.clock.now(), BOOKING_LIMITS.accessSessionMinutes);
};

/** La reserva de este negocio y solo con la sesión de acceso vigente. */
const ownBooking = async (deps: BookingDeps, tenantId: string, id: string, session: string | undefined): Promise<BookingRecord> => {
  if (!deps.access.verifySession('booking', id, session, deps.clock.now())) throw bookingProblem.accessRequired();
  const record = await deps.store.findBooking(tenantId, id);
  if (!record) throw notFound();
  return record;
};

const ownEntry = async (deps: BookingDeps, tenantId: string, id: string, session: string | undefined): Promise<WaitlistRecord> => {
  if (!deps.access.verifySession('waitlist', id, session, deps.clock.now())) throw bookingProblem.accessRequired();
  const entry = await deps.store.findWaitlist(tenantId, id);
  if (!entry) throw notFound();
  return entry;
};

export const getStoreBooking = async (
  deps: BookingDeps,
  host: string,
  id: string,
  session: string | undefined,
): Promise<Schemas['StoreBooking']> => {
  const { tenantId } = await deps.shops.resolve(host);
  const record = await ownBooking(deps, tenantId, id, session);
  return toStoreBooking(await settingsOf(deps, tenantId), record, deps.clock.now());
};

export const cancelStoreBooking = async (
  deps: BookingDeps,
  host: string,
  id: string,
  session: string | undefined,
  input: { reason?: string | null | undefined; scope?: 'single' | 'this_and_future' | undefined },
): Promise<Schemas['StoreBooking']> => {
  const { tenantId } = await deps.shops.resolve(host);
  return deps.store.withAgendaLock(tenantId, async () => {
    const record = await ownBooking(deps, tenantId, id, session);
    const settings = await settingsOf(deps, tenantId);
    const now = deps.clock.now();
    const window = windowOf(settings, record, now);
    if (!window.canCancel) {
      if (OPEN_STATUSES.includes(record.status)) throw bookingProblem.cancelWindowClosed(toBogotaIso(window.cancelDeadline.getTime()));
      throw bookingProblem.invalidTransition('Esta reserva ya no se puede cancelar.');
    }
    const targets =
      input.scope === 'this_and_future' && record.seriesId
        ? (await deps.store.seriesBookings(tenantId, record.seriesId)).filter(
            (item) => (item.seriesIndex ?? 0) >= (record.seriesIndex ?? 0) && OPEN_STATUSES.includes(item.status),
          )
        : [record];
    const cancelled = await cancelBookings(deps, tenantId, targets, 'customer', input.reason?.trim() || null);
    return toStoreBooking(settings, cancelled.find((item) => item.id === id) ?? record, now);
  });
};

export const rescheduleStoreBooking = async (
  deps: BookingDeps,
  host: string,
  id: string,
  session: string | undefined,
  input: Schemas['BookingReschedule'],
): Promise<Schemas['StoreBooking']> => {
  const { tenantId } = await deps.shops.resolve(host);
  return deps.store.withAgendaLock(tenantId, async () => {
    const record = await ownBooking(deps, tenantId, id, session);
    const settings = await settingsOf(deps, tenantId);
    const now = deps.clock.now();
    const window = windowOf(settings, record, now);
    if (!window.canReschedule) {
      if (record.status !== 'confirmed' && record.status !== 'pending_confirmation') {
        throw bookingProblem.invalidTransition('Esta reserva ya no se puede reprogramar.');
      }
      if (window.reschedulesRemaining === 0) throw bookingProblem.rescheduleLimit();
      throw bookingProblem.rescheduleWindowClosed(toBogotaIso(window.rescheduleDeadline.getTime()));
    }
    const next = await publicly(() => rescheduleBooking(deps, record, input, { byCustomer: true }));
    return toStoreBooking(settings, next, now);
  });
};

const joinedView = async (deps: BookingDeps, tenantId: string, entry: WaitlistRecord): Promise<Schemas['StoreWaitlistJoined']> => ({
  entry: toStoreWaitlist(await deps.store.activeWaitlist(tenantId, entry.productId), entry),
  waitlistAccessToken: deps.access.tokenFor('waitlist', entry.id),
});

export const joinWaitlist = async (
  deps: BookingDeps,
  host: string,
  ip: string,
  slug: string,
  idempotencyKey: string | undefined,
  input: Schemas['StoreWaitlistJoin'],
): Promise<{ status: 200 | 201; body: Schemas['StoreWaitlistJoined'] }> => {
  const { tenantId } = await deps.shops.resolve(host);
  await enforceRateLimit(deps.limiter, BOOKING_RATE_LIMITS.waitlist, ip);
  return deps.store.withAgendaLock(tenantId, async () => {
    const attempt = await beginAttempt(deps, tenantId, 'waitlist-join', idempotencyKey, { slug, input });
    if (attempt.previous) {
      const previous = await deps.store.findWaitlist(tenantId, attempt.previous[0] ?? '');
      if (!previous) throw notFound();
      return { status: 200, body: await joinedView(deps, tenantId, previous) };
    }
    await refreshWaitlist(deps, tenantId);
    const { product, service } = await storeService(deps, tenantId, await deps.catalog.findBySlug(tenantId, slug));
    await publicly(() => deps.gate.requireFeature(tenantId, 'bookings.waitlist'));
    const settings = await settingsOf(deps, tenantId);
    if (!settings.waitlistEnabled || kindOf(service) === 'event') throw bookingProblem.waitlistDisabled();
    if (input.participants > service.maxParticipantsPerBooking) {
      throw validationFailed([{ field: 'participants', error: `Este servicio admite hasta ${service.maxParticipantsPerBooking} personas por reserva.` }]);
    }
    const now = deps.clock.now();
    const startsAt = new Date(input.startsAt);
    const agenda = await loadAgenda(deps, tenantId, product.id, service, { from: startsAt, to: startsAt });
    const professionalId = service.professionalIds.length > 0 ? (input.professionalId ?? null) : null;
    const slot = findSlot(agenda, { participants: input.participants, professionalId, includeFull: true }, startsAt.getTime(), now.getTime());
    if (!slot) throw bookingProblem.outsideWindow('Ese horario no admite reservas por la tienda.');
    if (slotFits(agenda, slot, input.participants)) throw bookingProblem.slotAvailable();

    const { fullName, phone } = input.customer;
    const email = input.customer.email ?? null;
    if ((await deps.store.countActiveWaitlistByPhone(tenantId, phone)) >= BOOKING_LIMITS.waitlistPerPhone) throw bookingProblem.tooManyOpen();
    const { id: contactId } = await deps.contacts.findOrCreate(tenantId, { fullName, phone, email });
    const endsAt = startsAt.getTime() + service.durationMinutes * MINUTE_MS;
    const entry: WaitlistRecord = {
      id: newId('wl'),
      tenantId,
      status: 'waiting',
      productId: product.id,
      serviceName: product.title,
      startsAt,
      endsAt: new Date(endsAt),
      blockedUntil: new Date(endsAt + service.bufferMinutes * MINUTE_MS),
      participants: input.participants,
      professionalId,
      professionalName: agenda.professionals.length > 0 ? ((await deps.store.listProfessionals(tenantId)).find((item) => item.id === professionalId)?.name ?? null) : null,
      requestedProfessionalId: professionalId,
      contactId,
      contactName: fullName,
      contactPhone: phone,
      contactEmail: email,
      offerExpiresAt: null,
      bookingId: null,
      conversationId: await originOf(deps, tenantId, input.conversationId),
      createdAt: now,
      updatedAt: now,
    };
    await deps.store.insertWaitlist(entry);
    await attempt.remember([entry.id]);
    await announceWaitlist(deps, entry, 'joined');
    mailWaitlist(deps, entry, 'joined');
    return { status: 201, body: await joinedView(deps, tenantId, entry) };
  });
};

export const getStoreWaitlist = async (
  deps: BookingDeps,
  host: string,
  id: string,
  session: string | undefined,
): Promise<Schemas['StoreWaitlistEntry']> => {
  const { tenantId } = await deps.shops.resolve(host);
  await ownEntry(deps, tenantId, id, session);
  return deps.store.withAgendaLock(tenantId, async () => {
    await refreshWaitlist(deps, tenantId);
    const entry = await ownEntry(deps, tenantId, id, session);
    return toStoreWaitlist(await deps.store.activeWaitlist(tenantId, entry.productId), entry);
  });
};

export const cancelStoreWaitlist = async (
  deps: BookingDeps,
  host: string,
  id: string,
  session: string | undefined,
): Promise<Schemas['StoreWaitlistEntry']> => {
  const { tenantId } = await deps.shops.resolve(host);
  return deps.store.withAgendaLock(tenantId, async () => {
    await refreshWaitlist(deps, tenantId);
    const next = await cancelWaitlist(deps, await ownEntry(deps, tenantId, id, session));
    return toStoreWaitlist(await deps.store.activeWaitlist(tenantId, next.productId), next);
  });
};

/** Aceptar es una acción explícita de la persona: crea la reserva con las mismas reglas de la tienda. */
export const acceptOffer = async (
  deps: BookingDeps,
  host: string,
  id: string,
  session: string | undefined,
  idempotencyKey: string | undefined,
): Promise<Created> => {
  const { tenantId } = await deps.shops.resolve(host);
  return deps.store.withAgendaLock(tenantId, async () => {
    await ownEntry(deps, tenantId, id, session);
    const attempt = await beginAttempt(deps, tenantId, 'waitlist-accept', idempotencyKey, { id });
    const now = deps.clock.now();
    if (attempt.previous) {
      const records = await deps.store.findBookings(tenantId, attempt.previous);
      return { status: 200, body: toStoreCreated(deps, await settingsOf(deps, tenantId), records, now) };
    }
    await refreshWaitlist(deps, tenantId);
    const entry = await ownEntry(deps, tenantId, id, session);
    if (entry.status === 'expired') throw bookingProblem.offerExpired();
    if (entry.status !== 'offered') throw bookingProblem.invalidTransition('Esta entrada no tiene una oferta vigente.');
    const { product, service } = await storeService(deps, tenantId, await deps.catalog.findById(tenantId, entry.productId));
    const records = await publicly(() =>
      createBookings(deps, {
        tenantId,
        product,
        service,
        startsAt: entry.startsAt,
        participants: entry.participants,
        professionalId: entry.professionalId,
        person: { contactId: entry.contactId, fullName: entry.contactName, phone: entry.contactPhone, email: entry.contactEmail },
        notes: null,
        conversationId: entry.conversationId,
        source: entry.conversationId ? 'assistant' : 'store',
        recurrence: null,
        fromPanel: false,
        waitlistId: entry.id,
      }),
    );
    const booked: WaitlistRecord = { ...entry, status: 'booked', bookingId: records[0]?.id ?? null, offerExpiresAt: null, updatedAt: now };
    await deps.store.saveWaitlist(booked);
    await announceWaitlist(deps, booked, 'booked');
    await attempt.remember(records.map((record) => record.id));
    await offerNext(deps, tenantId, entry.productId);
    return { status: 201, body: toStoreCreated(deps, await settingsOf(deps, tenantId), records, now) };
  });
};

/** Reglas que la ficha pública muestra antes de elegir horario; `null` si el producto no se reserva. */
export const bookingInfo = async (deps: BookingDeps, tenantId: string, productId: string): Promise<Schemas['StoreBookingInfo'] | null> => {
  if (!(await bookableIds(deps, tenantId)).has(productId)) return null;
  const [service, settings, professionals] = await Promise.all([
    deps.store.findService(tenantId, productId),
    settingsOf(deps, tenantId),
    deps.store.listProfessionals(tenantId),
  ]);
  if (!service) return null;
  return {
    durationMinutes: service.durationMinutes,
    maxParticipantsPerBooking: service.maxParticipantsPerBooking,
    paymentMode: service.paymentMode,
    depositPercent: service.depositPercent,
    kind: kindOf(service),
    // Un evento siempre lo acepta el negocio, diga lo que diga la regla general de la agenda.
    confirmationMode: kindOf(service) === 'event' ? 'manual' : settings.confirmationMode,
    cancellationWindowHours: settings.cancellationWindowHours,
    rescheduleWindowHours: settings.rescheduleWindowHours,
    maxReschedulesPerBooking: settings.maxReschedulesPerBooking,
    allowsRecurrence: service.allowsRecurrence,
    waitlistEnabled: settings.waitlistEnabled,
    professionals: professionals
      .filter((item) => item.isActive && service.professionalIds.includes(item.id))
      .map((item) => ({ id: item.id, name: item.name })),
  };
};

/** Productos que la tienda ofrece para reservar: con la función en el plan, activos y sin cobro en línea. */
export const bookableIds = async (deps: BookingDeps, tenantId: string): Promise<ReadonlySet<string>> => {
  const services = (await deps.store.listServices(tenantId)).filter((item) => item.isEnabled && !needsOnlinePayment(item.paymentMode));
  if (services.length === 0 || !(await servicesEnabled(deps, tenantId))) return new Set();
  try {
    await deps.gate.requireFeature(tenantId, 'bookings');
  } catch (error) {
    if (error instanceof AppError) return new Set();
    throw error;
  }
  return new Set(services.map((item) => item.productId));
};

/** Trabajo programado: vence las ofertas y reparte los cupos liberados. */
export const expireOffers = async (deps: BookingDeps, batch: number): Promise<{ tenants: number }> => {
  const tenants = await deps.store.tenantsWithExpiredOffers(deps.clock.now(), batch);
  for (const tenantId of tenants) await deps.store.withAgendaLock(tenantId, () => refreshWaitlist(deps, tenantId));
  return { tenants: tenants.length };
};
