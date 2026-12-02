import { notFound, validationFailed } from '../../../shared/errors.js';
import { newId } from '../../../shared/ids.js';
import { findSlot, slotFits } from '../domain/availability.js';
import { OPEN_STATUSES, amountsFor, kindOf, initialPaymentStatus, needsOnlinePayment } from '../domain/rules.js';
import { DAY_MS, MINUTE_MS, dateKeyOf, dateKeyStart, monthStart, toBogotaIso } from '../domain/time.js';
import type { BookingRecord, BookingSource, BookingVenue, Recurrence, ServiceRecord, WaitlistRecord } from '../domain/types.js';
import { bookingProblem, loadAgenda, settingsOf } from './agenda.js';
import { announceBooking, announceWaitlist, mailBooking, mailWaitlist } from './announce.js';
import type { BookingDeps, ServiceProduct } from './ports.js';

/**
 * Ciclo de vida de la agenda. Todas estas funciones se llaman dentro de `withAgendaLock`: así el cálculo de cupos y la
 * escritura no se intercalan con otra reserva del mismo negocio.
 */

export const bookableService = async (
  deps: BookingDeps,
  tenantId: string,
  product: ServiceProduct | null,
): Promise<{ product: ServiceProduct; service: ServiceRecord }> => {
  if (!product) throw notFound();
  const service = await deps.store.findService(tenantId, product.id);
  if (!service?.isEnabled) throw bookingProblem.notBookable();
  return { product, service };
};

/**
 * Tras liberarse un cupo (o vencer una oferta) ofrece a quienes esperan, por orden de llegada, los horarios que ahora sí
 * les caben. Una oferta vigente ocupa su cupo, así que cada persona se evalúa con las ofertas anteriores ya contadas.
 */
export const offerNext = async (deps: BookingDeps, tenantId: string, productId: string): Promise<void> => {
  const now = deps.clock.now();
  const line = await deps.store.activeWaitlist(tenantId, productId);
  if (line.length === 0) return;
  const settings = await settingsOf(deps, tenantId);
  const service = await deps.store.findService(tenantId, productId);
  const professionals = await deps.store.listProfessionals(tenantId);

  for (const entry of line) {
    if (entry.startsAt <= now || (entry.status === 'offered' && entry.offerExpiresAt !== null && entry.offerExpiresAt <= now)) {
      const expired: WaitlistRecord = { ...entry, status: 'expired', offerExpiresAt: null, updatedAt: now };
      await deps.store.saveWaitlist(expired);
      await announceWaitlist(deps, expired, 'offer_expired');
    }
  }
  if (!service?.isEnabled || !settings.waitlistEnabled) return;

  for (const entry of line) {
    if (entry.status !== 'waiting' || entry.startsAt <= now) continue;
    const agenda = await loadAgenda(deps, tenantId, productId, service, { from: entry.startsAt, to: entry.startsAt, excludeWaitlistId: entry.id });
    const slot = findSlot(
      agenda,
      { participants: entry.participants, professionalId: entry.requestedProfessionalId, includeFull: true, ignoreLeadTime: true },
      entry.startsAt.getTime(),
      now.getTime(),
    );
    if (!slot || !slotFits(agenda, slot, entry.participants)) continue;
    const professionalId = entry.requestedProfessionalId ?? slot.professionalIds[0] ?? null;
    const offered: WaitlistRecord = {
      ...entry,
      status: 'offered',
      professionalId,
      professionalName: professionals.find((item) => item.id === professionalId)?.name ?? null,
      // La oferta nunca dura más allá del inicio de la cita.
      offerExpiresAt: new Date(Math.min(now.getTime() + settings.waitlistOfferMinutes * MINUTE_MS, entry.startsAt.getTime())),
      updatedAt: now,
    };
    await deps.store.saveWaitlist(offered);
    await announceWaitlist(deps, offered, 'offered');
    mailWaitlist(deps, offered, 'offered');
  }
};

/** Vence las ofertas pasadas de un negocio y reparte los cupos que liberan. */
export const refreshWaitlist = async (deps: BookingDeps, tenantId: string): Promise<void> => {
  const now = deps.clock.now();
  const line = await deps.store.activeWaitlist(tenantId);
  const stale = line.filter((entry) => entry.startsAt <= now || (entry.offerExpiresAt !== null && entry.offerExpiresAt <= now));
  for (const productId of new Set(stale.map((entry) => entry.productId))) await offerNext(deps, tenantId, productId);
};

export interface CreateParams {
  tenantId: string;
  product: ServiceProduct;
  service: ServiceRecord;
  startsAt: Date;
  participants: number;
  professionalId: string | null;
  person: { contactId: string; fullName: string; phone: string; email: string | null };
  notes: string | null;
  /** Lugar del evento: obligatorio si el servicio es un evento. */
  venue?: BookingVenue | null;
  conversationId: string | null;
  source: BookingSource;
  recurrence: Recurrence | null;
  /** El panel no exige la antelación mínima y sus reservas nacen confirmadas. */
  fromPanel: boolean;
  /** Oferta de la lista de espera que se está aceptando. */
  waitlistId?: string;
}

export const createBookings = async (deps: BookingDeps, params: CreateParams): Promise<BookingRecord[]> => {
  const { tenantId, product, service, recurrence, participants } = params;
  const now = deps.clock.now();
  const settings = await settingsOf(deps, tenantId);
  if (participants > service.maxParticipantsPerBooking) {
    throw validationFailed([{ field: 'participants', error: `Este servicio admite hasta ${service.maxParticipantsPerBooking} personas por reserva.` }]);
  }
  if (needsOnlinePayment(service.paymentMode)) throw bookingProblem.onlinePaymentUnavailable();
  const isEvent = kindOf(service) === 'event';
  const venue = isEvent ? (params.venue ?? null) : null;
  if (isEvent && !venue) throw validationFailed([{ field: 'venue', error: 'Escribe dónde se hace el evento (dirección y ciudad).' }]);
  if (recurrence) {
    await deps.gate.requireFeature(tenantId, 'bookings.recurrence');
    if (!service.allowsRecurrence) throw bookingProblem.recurrenceNotAllowed();
  }
  const stepDays = recurrence?.frequency === 'biweekly' ? 14 : 7;
  const starts = Array.from({ length: recurrence?.occurrences ?? 1 }, (_, index) => params.startsAt.getTime() + index * stepDays * DAY_MS);

  const horizonEnd = dateKeyStart(dateKeyOf(now.getTime())) + (settings.horizonDays + 1) * DAY_MS;
  if (recurrence && starts.some((start) => start >= horizonEnd)) throw bookingProblem.recurrenceOutsideHorizon();
  const earliest = now.getTime() + (params.fromPanel || params.waitlistId ? 0 : settings.leadTimeMinutes * MINUTE_MS);
  if (params.startsAt.getTime() < earliest) throw bookingProblem.outsideWindow('Ese horario ya no admite reservas.');

  await deps.gate.requireWithinLimit(
    tenantId,
    'bookings_month',
    (await deps.store.countCreatedSince(tenantId, monthStart(now))) + starts.length - 1,
  );

  const professionals = await deps.store.listProfessionals(tenantId);
  const unavailable: string[] = [];
  const assigned: Array<string | null> = [];
  for (const start of starts) {
    const agenda = await loadAgenda(deps, tenantId, product.id, service, {
      from: new Date(start),
      to: new Date(start),
      excludeWaitlistId: params.waitlistId,
    });
    const slot = findSlot(
      agenda,
      { participants, professionalId: params.professionalId, ignoreLeadTime: params.fromPanel || params.waitlistId !== undefined },
      start,
      now.getTime(),
    );
    if (!slot || !slotFits(agenda, slot, participants)) unavailable.push(toBogotaIso(start));
    else assigned.push(service.professionalIds.length > 0 ? (slot.professionalIds[0] ?? null) : null);
  }
  if (unavailable.length > 0) throw recurrence ? bookingProblem.seriesUnavailable(unavailable) : bookingProblem.slotUnavailable();

  const amounts = amountsFor(service, product.priceCop, product.tax, participants);
  const first = await deps.store.nextSequence(tenantId, starts.length);
  const seriesId = recurrence ? newId('ser') : null;
  // Un evento de la tienda siempre lo acepta el negocio; en el panel, quien lo anota ya lo acordó.
  const status = !params.fromPanel && (isEvent || settings.confirmationMode === 'manual') ? 'pending_confirmation' : 'confirmed';
  const records = starts.map((start, index): BookingRecord => {
    const professionalId = assigned[index] ?? null;
    const endsAt = start + service.durationMinutes * MINUTE_MS;
    return {
      id: newId('bk'),
      tenantId,
      bookingNumber: `RES-${String(first + index).padStart(6, '0')}`,
      status,
      productId: product.id,
      productSlug: product.slug,
      serviceName: product.title,
      startsAt: new Date(start),
      endsAt: new Date(endsAt),
      blockedUntil: new Date(endsAt + service.bufferMinutes * MINUTE_MS),
      participants,
      contactId: params.person.contactId,
      contactName: params.person.fullName,
      contactPhone: params.person.phone,
      contactEmail: params.person.email,
      notes: params.notes,
      venue,
      source: params.source,
      conversationId: params.conversationId,
      ...amounts,
      refundedCop: 0,
      paymentMode: service.paymentMode,
      paymentStatus: initialPaymentStatus(service.paymentMode),
      professionalId,
      professionalName: professionals.find((item) => item.id === professionalId)?.name ?? null,
      seriesId,
      seriesIndex: recurrence ? index + 1 : null,
      seriesTotal: recurrence ? starts.length : null,
      seriesFrequency: recurrence?.frequency ?? null,
      rescheduleCount: 0,
      cancelledBy: null,
      cancelReason: null,
      createdAt: now,
      updatedAt: now,
    };
  });
  await deps.store.insertBookings(records);
  for (const record of records) await announceBooking(deps, record, 'created', null);
  mailBooking(deps, settings, records, 'created');
  return records;
};

/** Cancela y libera los cupos. Sin cobro en línea no hay dinero que devolver por esta vía. */
export const cancelBookings = async (
  deps: BookingDeps,
  tenantId: string,
  targets: readonly BookingRecord[],
  by: 'customer' | 'business',
  reason: string | null,
): Promise<BookingRecord[]> => {
  const now = deps.clock.now();
  const cancelled: BookingRecord[] = [];
  for (const record of targets) {
    const next: BookingRecord = {
      ...record,
      status: 'cancelled',
      cancelledBy: by,
      cancelReason: reason,
      paymentStatus: record.paymentStatus === 'pending' || record.paymentStatus === 'deposit_pending' ? 'expired' : record.paymentStatus,
      updatedAt: now,
    };
    await deps.store.saveBooking(next);
    await announceBooking(deps, next, 'status_changed', record.status);
    cancelled.push(next);
  }
  if (cancelled.length > 0) mailBooking(deps, await settingsOf(deps, tenantId), cancelled, 'cancelled');
  for (const productId of new Set(cancelled.map((record) => record.productId))) await offerNext(deps, tenantId, productId);
  return cancelled;
};

export const rescheduleBooking = async (
  deps: BookingDeps,
  record: BookingRecord,
  input: { startsAt: string; professionalId?: string | null | undefined },
  options: { byCustomer: boolean },
): Promise<BookingRecord> => {
  const { tenantId } = record;
  const now = deps.clock.now();
  if (!OPEN_STATUSES.includes(record.status)) throw bookingProblem.invalidTransition('Esta reserva ya no se puede reprogramar.');
  const service = await deps.store.findService(tenantId, record.productId);
  if (!service?.isEnabled) throw bookingProblem.notBookable();
  const start = Date.parse(input.startsAt);
  if (start < now.getTime()) throw bookingProblem.outsideWindow('Ese horario ya pasó.');
  // Sin profesional explícito se conserva el actual; `null` significa «cualquiera disponible».
  const wanted = input.professionalId === undefined ? record.professionalId : input.professionalId;
  const agenda = await loadAgenda(deps, tenantId, record.productId, service, {
    from: new Date(start),
    to: new Date(start),
    excludeBookingId: record.id,
  });
  const slot = findSlot(
    agenda,
    { participants: record.participants, professionalId: wanted, ignoreLeadTime: !options.byCustomer },
    start,
    now.getTime(),
  );
  if (!slot || !slotFits(agenda, slot, record.participants)) throw bookingProblem.slotUnavailable();
  const professionalId = service.professionalIds.length > 0 ? (slot.professionalIds[0] ?? null) : null;
  const professionals = await deps.store.listProfessionals(tenantId);
  const settings = await settingsOf(deps, tenantId);
  const endsAt = start + service.durationMinutes * MINUTE_MS;
  const next: BookingRecord = {
    ...record,
    startsAt: new Date(start),
    endsAt: new Date(endsAt),
    blockedUntil: new Date(endsAt + service.bufferMinutes * MINUTE_MS),
    professionalId,
    professionalName: professionals.find((item) => item.id === professionalId)?.name ?? null,
    rescheduleCount: record.rescheduleCount + 1,
    status: options.byCustomer && (kindOf(service) === 'event' || settings.confirmationMode === 'manual') ? 'pending_confirmation' : record.status,
    updatedAt: now,
  };
  await deps.store.saveBooking(next);
  await announceBooking(deps, next, 'rescheduled', record.status);
  mailBooking(deps, settings, [next], 'rescheduled');
  await offerNext(deps, tenantId, record.productId);
  return next;
};

export const cancelWaitlist = async (deps: BookingDeps, entry: WaitlistRecord): Promise<WaitlistRecord> => {
  if (entry.status !== 'waiting' && entry.status !== 'offered') throw bookingProblem.invalidTransition('Esta entrada ya no se puede cancelar.');
  const next: WaitlistRecord = { ...entry, status: 'cancelled', offerExpiresAt: null, updatedAt: deps.clock.now() };
  await deps.store.saveWaitlist(next);
  await announceWaitlist(deps, next, 'cancelled');
  // El cupo ofrecido pasa a la siguiente persona.
  if (entry.status === 'offered') await offerNext(deps, entry.tenantId, entry.productId);
  return next;
};
