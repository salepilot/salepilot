import type { components, operations } from '@salepilot/contract';
import { notFound, validationFailed, versionConflict } from '../../../shared/errors.js';
import { newId } from '../../../shared/ids.js';
import { computeSlots, fitsSchedule } from '../domain/availability.js';
import {
  BOOKING_LIMITS,
  DEFAULT_SERVICE,
  ONLINE_BOOKING_PAYMENTS_AVAILABLE,
  PANEL_TRANSITIONS,
  kindOf,
  needsOnlinePayment,
  validateAgenda,
  validateProfessional,
  validateService,
} from '../domain/rules.js';
import { DAY_MS, dateKeyStart, isDateKey, toBogotaIso } from '../domain/time.js';
import type { AgendaSettings, BookingRecord, Closure, ClosureInput, ProfessionalRecord, ServiceConfig, ServiceRecord } from '../domain/types.js';
import { bookingProblem, loadAgenda, settingsOf } from './agenda.js';
import { announceBooking, mailBooking } from './announce.js';
import { beginAttempt } from './idempotency.js';
import { bookableService, cancelBookings, cancelWaitlist, createBookings, offerNext, refreshWaitlist, rescheduleBooking } from './lifecycle.js';
import type { BookingDeps, ServiceProduct } from './ports.js';
import { toPanelBooking, toPanelWaitlist, toProfessional } from './views.js';

type Schemas = components['schemas'];
type Booking = Schemas['Booking'];
type SettingsView = Schemas['BookingSettings'];

const withIds = (closures: readonly ClosureInput[]): Closure[] =>
  closures.map((closure) => ({ id: newId('clo'), startDate: closure.startDate, endDate: closure.endDate, reason: closure.reason }));

const toSettingsView = (settings: AgendaSettings): SettingsView => ({ ...settings, timezone: 'America/Bogota' });

export const getSettings = async (deps: BookingDeps, tenantId: string): Promise<SettingsView> => toSettingsView(await settingsOf(deps, tenantId));

export const updateSettings = async (
  deps: BookingDeps,
  tenantId: string,
  input: Schemas['BookingSettingsUpdate'],
): Promise<SettingsView> => {
  await deps.gate.requireFeature(tenantId, 'bookings');
  const problems = validateAgenda(input);
  if (problems.length > 0) throw validationFailed(problems);
  if (input.waitlistEnabled) await deps.gate.requireFeature(tenantId, 'bookings.waitlist');
  return deps.store.withAgendaLock(tenantId, async () => {
    const current = await settingsOf(deps, tenantId);
    if (current.version !== input.version) throw versionConflict();
    const next: AgendaSettings = {
      version: current.version + 1,
      slotIntervalMinutes: input.slotIntervalMinutes,
      leadTimeMinutes: input.leadTimeMinutes,
      horizonDays: input.horizonDays,
      confirmationMode: input.confirmationMode,
      cancellationWindowHours: input.cancellationWindowHours,
      paymentHoldMinutes: input.paymentHoldMinutes,
      rescheduleWindowHours: input.rescheduleWindowHours,
      maxReschedulesPerBooking: input.maxReschedulesPerBooking,
      waitlistEnabled: input.waitlistEnabled,
      waitlistOfferMinutes: input.waitlistOfferMinutes,
      weeklyHours: input.weeklyHours,
      closures: withIds(input.closures),
    };
    // Un cambio de horario no cancela lo ya aceptado: primero se reprograma o cancela de forma explícita.
    const now = deps.clock.now();
    // Los servicios con horario propio no dependen del semanal del negocio: sus reservas no cuentan aquí.
    const ownHoursProducts = new Set((await deps.store.listServices(tenantId)).filter((service) => service.ownHours).map((service) => service.productId));
    const outside = (await deps.store.openBookings(tenantId, now)).filter(
      (record) => !ownHoursProducts.has(record.productId) && !fitsSchedule(next, null, record.startsAt.getTime(), record.endsAt.getTime()),
    );
    if (outside.length > 0) throw bookingProblem.outsideNewHours(outside.slice(0, BOOKING_LIMITS.conflictIds).map((record) => record.id));
    await deps.store.saveSettings(tenantId, next, now);
    return toSettingsView(next);
  });
};

const toServiceView = (product: ServiceProduct, record: ServiceRecord | null): Schemas['BookableService'] => {
  const config: ServiceConfig = record ?? DEFAULT_SERVICE;
  return {
    isEnabled: config.isEnabled,
    durationMinutes: config.durationMinutes,
    bufferMinutes: config.bufferMinutes,
    capacityPerSlot: config.capacityPerSlot,
    maxParticipantsPerBooking: config.maxParticipantsPerBooking,
    paymentMode: config.paymentMode,
    depositPercent: config.depositPercent,
    professionalIds: config.professionalIds,
    allowsRecurrence: config.allowsRecurrence,
    kind: kindOf(config),
    ownHours: config.ownHours ?? null,
    productId: product.id,
    productName: product.title,
    productSlug: product.slug,
    priceCop: product.priceCop,
    updatedAt: (record?.updatedAt ?? product.createdAt).toISOString(),
  };
};

const normalize = (value: string): string =>
  value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();

const pageSize = (limit: number | undefined): number => Math.min(BOOKING_LIMITS.maxPageSize, Math.max(1, limit ?? BOOKING_LIMITS.defaultPageSize));

export const listServices = async (
  deps: BookingDeps,
  tenantId: string,
  query: { isEnabled?: boolean | undefined; q?: string | undefined; cursor?: string | undefined; limit?: number | undefined },
): Promise<{ items: Array<Schemas['BookableService']>; nextCursor: string | null }> => {
  const limit = pageSize(query.limit);
  const text = query.q ? normalize(query.q).slice(0, 100) : '';
  const records = new Map((await deps.store.listServices(tenantId)).map((record) => [record.productId, record]));
  if (query.isEnabled === true) {
    // Los activos son pocos: se leen todos y se pagina por posición.
    const enabled = [...records.values()].filter((record) => record.isEnabled).map((record) => record.productId);
    const products = (await deps.catalog.findByIds(tenantId, enabled))
      .filter((product) => text === '' || normalize(product.title).includes(text))
      .sort((a, b) => a.title.localeCompare(b.title, 'es'));
    const offset = Math.max(0, Number(query.cursor ?? 0) || 0);
    return {
      items: products.slice(offset, offset + limit).map((product) => toServiceView(product, records.get(product.id) ?? null)),
      nextCursor: offset + limit < products.length ? String(offset + limit) : null,
    };
  }
  const page = await deps.catalog.list(tenantId, { limit, ...(text ? { text } : {}), ...(query.cursor ? { cursor: query.cursor } : {}) });
  const items = page.items.map((product) => toServiceView(product, records.get(product.id) ?? null));
  return { items: query.isEnabled === false ? items.filter((item) => !item.isEnabled) : items, nextCursor: page.next };
};

export const updateService = async (
  deps: BookingDeps,
  tenantId: string,
  productId: string,
  input: ServiceConfig,
): Promise<Schemas['BookableService']> => {
  await deps.gate.requireFeature(tenantId, 'bookings');
  const problems = validateService(input);
  if (problems.length > 0) throw validationFailed(problems);
  const product = await deps.catalog.findById(tenantId, productId);
  if (!product) throw notFound();
  if (input.isEnabled && needsOnlinePayment(input.paymentMode) && !ONLINE_BOOKING_PAYMENTS_AVAILABLE) {
    throw bookingProblem.onlinePaymentUnavailable();
  }
  if (input.allowsRecurrence) await deps.gate.requireFeature(tenantId, 'bookings.recurrence');
  return deps.store.withAgendaLock(tenantId, async () => {
    const known = new Set((await deps.store.listProfessionals(tenantId)).map((item) => item.id));
    if (input.professionalIds.some((id) => !known.has(id))) {
      throw validationFailed([{ field: 'professionalIds', error: 'Alguno de los profesionales no existe.' }]);
    }
    const record: ServiceRecord = {
      tenantId,
      productId,
      isEnabled: input.isEnabled,
      durationMinutes: input.durationMinutes,
      bufferMinutes: input.bufferMinutes,
      capacityPerSlot: input.capacityPerSlot,
      maxParticipantsPerBooking: input.maxParticipantsPerBooking,
      paymentMode: input.paymentMode,
      depositPercent: input.depositPercent,
      professionalIds: [...new Set(input.professionalIds)],
      allowsRecurrence: input.allowsRecurrence,
      kind: kindOf(input),
      ownHours: input.ownHours ?? null,
      updatedAt: deps.clock.now(),
    };
    await deps.store.saveService(record);
    return toServiceView(product, record);
  });
};

export const checkRange = (from: string, to: string): void => {
  if (!isDateKey(from) || !isDateKey(to) || to < from) throw validationFailed([{ field: 'to', error: 'Elige un rango de fechas válido.' }]);
  if ((dateKeyStart(to) - dateKeyStart(from)) / DAY_MS + 1 > BOOKING_LIMITS.maxRangeDays) {
    throw bookingProblem.rangeTooLarge(BOOKING_LIMITS.maxRangeDays);
  }
};

export interface AvailabilityInput {
  from: string;
  to: string;
  participants: number;
  professionalId?: string | undefined;
  includeFull: boolean;
  excludeBookingId?: string | undefined;
}

/** Cálculo común de disponibilidad (panel y tienda). Solo consulta: no reserva ni retiene. */
export const availabilityFor = async (
  deps: BookingDeps,
  tenantId: string,
  target: { productId: string; service: ServiceRecord },
  input: AvailabilityInput,
  options: { ignoreLeadTime: boolean },
): Promise<Schemas['StoreAvailability']> => {
  const agenda = await loadAgenda(deps, tenantId, target.productId, target.service, {
    from: new Date(dateKeyStart(input.from)),
    to: new Date(dateKeyStart(input.to) + DAY_MS),
    excludeBookingId: input.excludeBookingId,
  });
  const slots = computeSlots(
    agenda,
    { from: input.from, to: input.to },
    {
      participants: input.participants,
      professionalId: input.professionalId,
      includeFull: input.includeFull,
      ignoreLeadTime: options.ignoreLeadTime,
    },
    deps.clock.now().getTime(),
  );
  return {
    timezone: 'America/Bogota',
    slots: slots.map((slot) => ({
      startsAt: toBogotaIso(slot.startMs),
      endsAt: toBogotaIso(slot.endMs),
      remainingCapacity: slot.remaining,
      professionalIds: slot.professionalIds,
      canJoinWaitlist: slot.canJoinWaitlist,
    })),
  };
};

export const getPanelAvailability = async (
  deps: BookingDeps,
  tenantId: string,
  productId: string,
  input: AvailabilityInput,
): Promise<Schemas['StoreAvailability']> => {
  await deps.gate.requireFeature(tenantId, 'bookings');
  checkRange(input.from, input.to);
  const { product, service } = await bookableService(deps, tenantId, await deps.catalog.findById(tenantId, productId));
  return availabilityFor(deps, tenantId, { productId: product.id, service }, input, { ignoreLeadTime: true });
};

export const listProfessionals = async (
  deps: BookingDeps,
  tenantId: string,
  isActive: boolean | undefined,
): Promise<{ items: Array<Schemas['BookingProfessional']> }> => ({
  items: (await deps.store.listProfessionals(tenantId))
    .filter((item) => isActive === undefined || item.isActive === isActive)
    .map(toProfessional),
});

/** `id = null` crea; con id edita. El cupo del plan cuenta los profesionales activos. */
export const saveProfessional = async (
  deps: BookingDeps,
  tenantId: string,
  id: string | null,
  input: Schemas['BookingProfessionalUpdate'],
): Promise<Schemas['BookingProfessional']> => {
  await deps.gate.requireFeature(tenantId, 'bookings');
  const problems = validateProfessional(input);
  if (problems.length > 0) throw validationFailed(problems);
  return deps.store.withAgendaLock(tenantId, async () => {
    const all = await deps.store.listProfessionals(tenantId);
    const current = id === null ? null : all.find((item) => item.id === id);
    if (id !== null && !current) throw notFound();
    if (input.isActive && !current?.isActive) {
      await deps.gate.requireWithinLimit(tenantId, 'booking.professionals', all.filter((item) => item.isActive).length);
    }
    const now = deps.clock.now();
    const record: ProfessionalRecord = {
      id: current?.id ?? newId('pro'),
      tenantId,
      name: input.name.trim(),
      isActive: input.isActive,
      weeklyHours: input.weeklyHours,
      closures: withIds(input.closures),
      createdAt: current?.createdAt ?? now,
    };
    if (current && record.isActive) {
      const settings = await settingsOf(deps, tenantId);
      const outside = (await deps.store.openBookings(tenantId, now)).filter(
        (booking) => booking.professionalId === record.id && !fitsSchedule(settings, record, booking.startsAt.getTime(), booking.endsAt.getTime()),
      );
      if (outside.length > 0) throw bookingProblem.outsideNewHours(outside.slice(0, BOOKING_LIMITS.conflictIds).map((booking) => booking.id));
    }
    await deps.store.saveProfessional(record);
    return toProfessional(record);
  });
};

/** Los filtros del contrato, admitiendo claves presentes sin valor (como las entrega la validación). */
type Filters<T> = { [Key in keyof T]?: T[Key] | undefined };
type ListQuery = Filters<NonNullable<operations['listBookings']['parameters']['query']>>;

export const listBookings = async (
  deps: BookingDeps,
  tenantId: string,
  query: ListQuery,
): Promise<{ items: Booking[]; nextCursor: string | null }> => {
  const text = query.q ? normalize(query.q).slice(0, 100) : '';
  const page = await deps.store.listBookings(
    tenantId,
    {
      sort: query.sort ?? 'startsAt_asc',
      ...(query.status?.length ? { statuses: query.status } : {}),
      // `from` y `to` son fechas de Bogotá e incluyen ambos extremos.
      ...(query.from && isDateKey(query.from) ? { from: new Date(dateKeyStart(query.from)) } : {}),
      ...(query.to && isDateKey(query.to) ? { to: new Date(dateKeyStart(query.to) + DAY_MS) } : {}),
      ...(query.productId ? { productId: query.productId } : {}),
      ...(query.professionalId ? { professionalId: query.professionalId } : {}),
      ...(query.contactId ? { contactId: query.contactId } : {}),
      ...(text ? { text } : {}),
    },
    { limit: pageSize(query.limit), ...(query.cursor ? { cursor: query.cursor } : {}) },
  );
  return { items: page.items.map(toPanelBooking), nextCursor: page.next };
};

const existing = async (deps: BookingDeps, tenantId: string, id: string): Promise<BookingRecord> => {
  const record = await deps.store.findBooking(tenantId, id);
  if (!record) throw notFound();
  return record;
};

export const getBooking = async (deps: BookingDeps, tenantId: string, id: string): Promise<Booking> =>
  toPanelBooking(await existing(deps, tenantId, id));

export const createPanelBooking = async (
  deps: BookingDeps,
  tenantId: string,
  idempotencyKey: string | undefined,
  input: Schemas['BookingCreate'],
): Promise<Booking> => {
  await deps.gate.requireFeature(tenantId, 'bookings');
  return deps.store.withAgendaLock(tenantId, async () => {
    const attempt = await beginAttempt(deps, tenantId, 'panel-booking', idempotencyKey, input);
    if (attempt.previous) return toPanelBooking(await existing(deps, tenantId, attempt.previous[0] ?? ''));
    await refreshWaitlist(deps, tenantId);
    const { product, service } = await bookableService(deps, tenantId, await deps.catalog.findById(tenantId, input.productId));

    let person: { contactId: string; fullName: string; phone: string; email: string | null };
    if (input.contactId) {
      const contact = await deps.contacts.find(tenantId, input.contactId);
      if (!contact) throw notFound();
      person = { contactId: contact.id, fullName: contact.fullName, phone: contact.phone, email: contact.email };
    } else if (input.customer) {
      const { fullName, phone } = input.customer;
      const email = input.customer.email ?? null;
      const { id } = await deps.contacts.findOrCreate(tenantId, { fullName, phone, email });
      person = { contactId: id, fullName, phone, email };
    } else {
      throw validationFailed([{ field: 'contactId', error: 'Elige un contacto o escribe los datos de la persona.' }]);
    }

    const records = await createBookings(deps, {
      tenantId,
      product,
      service,
      startsAt: new Date(input.startsAt),
      participants: input.participants,
      professionalId: input.professionalId ?? null,
      person,
      notes: input.notes ?? null,
      venue: input.venue ?? null,
      conversationId: null,
      source: 'panel',
      recurrence: input.recurrence ?? null,
      fromPanel: true,
    });
    await attempt.remember(records.map((record) => record.id));
    const first = records[0];
    if (!first) throw notFound();
    return toPanelBooking(first);
  });
};

/** Cancelar no exige plan vigente: la persona conserva su derecho a que se le avise y se libere el cupo. */
export const updateStatus = async (
  deps: BookingDeps,
  tenantId: string,
  id: string,
  input: Schemas['BookingStatusUpdate'],
): Promise<Booking> => {
  if (input.status !== 'cancelled') await deps.gate.requireFeature(tenantId, 'bookings');
  return deps.store.withAgendaLock(tenantId, async () => {
    const record = await existing(deps, tenantId, id);
    const now = deps.clock.now();
    if (!PANEL_TRANSITIONS[record.status].includes(input.status)) {
      throw bookingProblem.invalidTransition('Ese cambio de estado no está permitido.');
    }
    if ((input.status === 'completed' || input.status === 'no_show') && now < record.startsAt) {
      throw bookingProblem.invalidTransition('Solo se puede marcar después de la hora de inicio.');
    }
    const reason = input.reason?.trim() || null;
    if (input.status === 'cancelled') {
      if (reason === null) throw validationFailed([{ field: 'reason', error: 'Escribe el motivo de la cancelación.' }]);
      const [cancelled] = await cancelBookings(deps, tenantId, [record], 'business', reason);
      if (!cancelled) throw notFound();
      return toPanelBooking(cancelled);
    }
    const next: BookingRecord = { ...record, status: input.status, cancelReason: input.status === 'no_show' ? reason : null, updatedAt: now };
    await deps.store.saveBooking(next);
    await announceBooking(deps, next, 'status_changed', record.status);
    if (next.status === 'confirmed') mailBooking(deps, await settingsOf(deps, tenantId), [next], 'confirmed');
    if (next.status === 'no_show') await offerNext(deps, tenantId, next.productId);
    return toPanelBooking(next);
  });
};

export const reschedulePanelBooking = async (
  deps: BookingDeps,
  tenantId: string,
  id: string,
  input: Schemas['BookingReschedule'],
): Promise<Booking> => {
  await deps.gate.requireFeature(tenantId, 'bookings');
  return deps.store.withAgendaLock(tenantId, async () =>
    toPanelBooking(await rescheduleBooking(deps, await existing(deps, tenantId, id), input, { byCustomer: false })),
  );
};

export const cancelSeries = async (
  deps: BookingDeps,
  tenantId: string,
  seriesId: string,
  input: { fromBookingId: string; reason: string },
): Promise<{ items: Booking[] }> =>
  deps.store.withAgendaLock(tenantId, async () => {
    const from = await existing(deps, tenantId, input.fromBookingId);
    if (from.seriesId !== seriesId) throw notFound();
    const reason = input.reason.trim();
    if (reason === '') throw validationFailed([{ field: 'reason', error: 'Escribe el motivo de la cancelación.' }]);
    const targets = (await deps.store.seriesBookings(tenantId, seriesId)).filter(
      (record) => (record.seriesIndex ?? 0) >= (from.seriesIndex ?? 0) && PANEL_TRANSITIONS[record.status].includes('cancelled'),
    );
    if (targets.length === 0) throw bookingProblem.invalidTransition('No quedan ocurrencias abiertas para cancelar.');
    return { items: (await cancelBookings(deps, tenantId, targets, 'business', reason)).map(toPanelBooking) };
  });

export const listWaitlist = async (
  deps: BookingDeps,
  tenantId: string,
  query: Filters<NonNullable<operations['listWaitlistEntries']['parameters']['query']>>,
): Promise<{ items: Array<Schemas['WaitlistEntry']>; nextCursor: string | null }> => {
  await deps.store.withAgendaLock(tenantId, () => refreshWaitlist(deps, tenantId));
  const page = await deps.store.listWaitlist(
    tenantId,
    {
      ...(query.status?.length ? { statuses: query.status } : {}),
      ...(query.productId ? { productId: query.productId } : {}),
      ...(query.from && isDateKey(query.from) ? { from: new Date(dateKeyStart(query.from)) } : {}),
      ...(query.to && isDateKey(query.to) ? { to: new Date(dateKeyStart(query.to) + DAY_MS) } : {}),
    },
    { limit: pageSize(query.limit), ...(query.cursor ? { cursor: query.cursor } : {}) },
  );
  const line = await deps.store.activeWaitlist(tenantId);
  return { items: page.items.map((entry) => toPanelWaitlist(line, entry)), nextCursor: page.next };
};

export const removeFromWaitlist = async (deps: BookingDeps, tenantId: string, id: string): Promise<Schemas['WaitlistEntry']> =>
  deps.store.withAgendaLock(tenantId, async () => {
    const entry = await deps.store.findWaitlist(tenantId, id);
    if (!entry) throw notFound();
    const next = await cancelWaitlist(deps, entry);
    return toPanelWaitlist(await deps.store.activeWaitlist(tenantId), next);
  });
