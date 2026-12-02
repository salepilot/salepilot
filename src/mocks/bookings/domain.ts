import type { components } from '@/shared/api';
import { db } from '../db';
import { HOLDING_STATUSES, findSlot } from './engine';
import type { BookableServiceConfig, BookingRecord, BookingState, BookingStatus, WaitlistRecord } from './state';
import { sellsServicesOf, taxOf } from './state';
import { DAY_MS, MINUTE_MS, dateKeyOf, dateKeyStart, toBogotaIso } from './time';

type Schemas = components['schemas'];
type Message = Schemas['Message'];
type BookingEventKind = Schemas['MessageBookingEvent']['kind'];
type WaitlistEventKind = Schemas['MessageWaitlistEvent']['kind'];

/** Error de negocio del simulador; los manejadores lo convierten en la respuesta de la API. */
export class BookingError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: Record<string, unknown> | undefined;

  constructor(status: number, code: string, message: string, details?: Record<string, unknown>) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

const pad6 = (value: number): string => String(value).padStart(6, '0');
const OFFER_FALLBACK_MINUTES = 60;

/* ---------- Avisos al chat (nunca van al cliente) ---------- */

const pushChatNotice = (conversationId: string | null, notice: Pick<Message, 'type' | 'content'> & Partial<Message>): void => {
  if (!conversationId || !db.conversations.some((conversation) => conversation.id === conversationId)) return;
  const message: Message = {
    id: `msg_${notice.type}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    conversationId,
    direction: 'outbound',
    author: 'system',
    mediaUrl: null,
    deliveryStatus: null,
    failureCode: null,
    createdAt: new Date().toISOString(),
    ...notice,
  };
  db.conversationMessages[conversationId] = [...(db.conversationMessages[conversationId] ?? []), message];
};

export const announceBooking = (record: BookingRecord, kind: BookingEventKind, previousStatus: BookingStatus | null): void =>
  pushChatNotice(record.conversationId, {
    type: 'booking_event',
    content: `Reserva ${record.bookingNumber}: ${record.status}`,
    bookingEvent: {
      bookingId: record.id,
      bookingNumber: record.bookingNumber,
      kind,
      status: record.status,
      previousStatus,
      serviceName: record.serviceName,
      startsAt: record.startsAt,
    },
  });

export const announceWaitlist = (entry: WaitlistRecord, kind: WaitlistEventKind): void =>
  pushChatNotice(entry.conversationId, {
    type: 'waitlist_event',
    content: `Lista de espera de ${entry.serviceName}: ${entry.status}`,
    waitlistEvent: {
      waitlistId: entry.id,
      kind,
      status: entry.status,
      serviceName: entry.serviceName,
      startsAt: entry.startsAt,
      offerExpiresAt: entry.offerExpiresAt,
      bookingId: entry.bookingId,
    },
  });

/* ---------- Contactos y dinero ---------- */

export const ensureContact = (state: BookingState, customer: { fullName: string; phone: string; email?: string | null | undefined }): string => {
  const existing = db.contacts.find((candidate) => candidate.phone === customer.phone);
  if (existing) return existing.id;
  state.counters.contact += 1;
  const id = `con_bk_${state.counters.contact}`;
  db.contacts = [
    {
      id,
      fullName: customer.fullName,
      phone: customer.phone,
      email: customer.email ?? null,
      channel: 'webchat',
      tags: ['Cliente'],
      notes: null,
      totalOrdersCount: 0,
      totalSpentCop: 0,
      createdAt: new Date().toISOString(),
    },
    ...db.contacts,
  ];
  return id;
};

export interface Amounts {
  totalCop: number;
  taxAmountCop: number;
  depositCop: number;
  balanceCop: number;
}

export const amountsFor = (config: BookableServiceConfig, priceCop: number, participants: number): Amounts => {
  const totalCop = priceCop * participants;
  const depositCop =
    config.paymentMode === 'online' ? totalCop : config.paymentMode === 'deposit' ? Math.round((totalCop * (config.depositPercent ?? 0)) / 100) : 0;
  // `none` no cobra por la tienda ni deja saldo pendiente; `on_site` sí es todo en el lugar.
  const balanceCop =
    config.paymentMode === 'on_site' ? totalCop : config.paymentMode === 'deposit' ? totalCop - depositCop : 0;
  return { totalCop, taxAmountCop: taxOf(totalCop), depositCop, balanceCop };
};

/* ---------- Ciclo de vida ---------- */

const settlePayment = (state: BookingState, record: BookingRecord): void => {
  const previous = record.status;
  record.paymentStatus = record.paymentMode === 'deposit' ? 'deposit_paid' : 'paid';
  record.status = state.settings.confirmationMode === 'manual' ? 'pending_confirmation' : 'confirmed';
  record.holdExpiresAt = null;
  record.updatedAt = new Date().toISOString();
  announceBooking(record, 'status_changed', previous);
};

/**
 * Tras liberarse un cupo, ofrece a quienes esperan (por orden de llegada) los horarios que ahora sí les caben.
 * Una oferta vigente ocupa su cupo, así que las personas siguientes se evalúan con ese cupo ya tomado.
 */
export const offerNext = (state: BookingState, productId: string, now: number): void => {
  const waiting = state.waitlist
    .filter((entry) => entry.productId === productId && entry.status === 'waiting')
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  for (const entry of waiting) {
    const startMs = Date.parse(entry.startsAt);
    const slot = findSlot(state, { productId, participants: entry.participants, professionalId: entry.professionalId, includeFull: true, ignoreLeadTime: true }, startMs, now);
    if (!slot || slot.remaining < entry.participants) continue;
    entry.professionalId = entry.professionalId ?? slot.professionalIds[0] ?? null;
    entry.professionalName = entry.professionalId ? (state.professionals.find((professional) => professional.id === entry.professionalId)?.name ?? null) : null;
    entry.status = 'offered';
    entry.offerExpiresAt = new Date(now + (state.settings.waitlistOfferMinutes || OFFER_FALLBACK_MINUTES) * MINUTE_MS).toISOString();
    entry.updatedAt = new Date(now).toISOString();
    announceWaitlist(entry, 'offered');
  }
};

/** Vence retenciones de pago y ofertas, confirma pagos simulados y reparte los cupos liberados. */
export const refreshState = (state: BookingState, now: number): void => {
  for (const record of state.bookings) {
    if (record.status !== 'pending_payment') continue;
    if (state.autoPayAfterMs !== null && now - record.createdAtMs >= state.autoPayAfterMs) {
      settlePayment(state, record);
    } else if (record.holdExpiresAt && Date.parse(record.holdExpiresAt) <= now) {
      const previous = record.status;
      record.status = 'expired';
      record.paymentStatus = 'expired';
      record.holdExpiresAt = null;
      record.updatedAt = new Date(now).toISOString();
      announceBooking(record, 'status_changed', previous);
      offerNext(state, record.productId, now);
    }
  }
  for (const entry of state.waitlist) {
    if (entry.status === 'offered' && entry.offerExpiresAt && Date.parse(entry.offerExpiresAt) <= now) {
      entry.status = 'expired';
      entry.updatedAt = new Date(now).toISOString();
      announceWaitlist(entry, 'offer_expired');
      offerNext(state, entry.productId, now);
    }
  }
};

export const releaseCapacity = (state: BookingState, record: BookingRecord, now: number): void =>
  offerNext(state, record.productId, now);

export const cancelRecord = (
  state: BookingState,
  record: BookingRecord,
  by: 'customer' | 'business' | 'system',
  reason: string | null,
  now: number,
): void => {
  const previous = record.status;
  const wasPaid = record.paymentStatus === 'paid' || record.paymentStatus === 'deposit_paid';
  record.status = 'cancelled';
  record.cancelledBy = by;
  record.cancelReason = reason;
  record.holdExpiresAt = null;
  // El simulador devuelve todo lo pagado; la política real la define el negocio y la aplica el servidor.
  if (wasPaid) {
    record.paymentStatus = 'refunded';
    record.refundedCop = record.depositCop;
  } else if (record.paymentStatus === 'pending' || record.paymentStatus === 'deposit_pending') {
    record.paymentStatus = 'expired';
  }
  record.updatedAt = new Date(now).toISOString();
  announceBooking(record, 'status_changed', previous);
  releaseCapacity(state, record, now);
};

/* ---------- Crear reservas (suelta o serie) ---------- */

export interface CreateParams {
  productId: string;
  startMs: number;
  participants: number;
  professionalId: string | null;
  contactId: string;
  notes: string | null;
  venue?: Schemas['BookingVenue'] | null | undefined;
  conversationId: string | null;
  source: BookingSource;
  recurrence: { frequency: 'weekly' | 'biweekly'; occurrences: number } | null;
  fromPanel: boolean;
  excludeWaitlistId?: string | undefined;
}

type BookingSource = Schemas['Booking']['source'];

export interface CreateResult {
  records: BookingRecord[];
  seriesId: string | null;
  paymentUrl: string | null;
}

const paymentUrlFor = (id: string): string => {
  const origin = typeof globalThis.location?.origin === 'string' && globalThis.location.origin !== 'null' ? globalThis.location.origin : 'https://pasarela.ejemplo.co';
  return `${origin}/reservas/${id}?pago=simulado`;
};

export const createBookings = (state: BookingState, params: CreateParams, now: number): CreateResult => {
  const product = db.products.find((candidate) => candidate.id === params.productId && candidate.status === 'active');
  const config = state.services[params.productId];
  if (!product || !config?.isEnabled || !sellsServicesOf(state)) throw new BookingError(422, 'service_not_bookable', 'Este servicio no se puede reservar.');
  if (params.participants < 1 || params.participants > config.maxParticipantsPerBooking) {
    throw new BookingError(422, 'validation_error', 'La cantidad de personas no es válida para este servicio.', { fields: ['participants'] });
  }
  const contact = db.contacts.find((candidate) => candidate.id === params.contactId);
  if (!contact) throw new BookingError(404, 'not_found', 'Contacto no encontrado.');
  const isEvent = config.kind === 'event';
  if (isEvent && !params.venue) throw new BookingError(422, 'validation_error', 'Escribe dónde se hace el evento (dirección y ciudad).', { fields: ['venue'] });

  const { recurrence } = params;
  if (recurrence) {
    if (!config.allowsRecurrence) throw new BookingError(422, 'recurrence_not_allowed', 'Este servicio no admite reservas recurrentes.');
    if (config.paymentMode === 'online' || config.paymentMode === 'deposit') {
      throw new BookingError(422, 'recurrence_requires_on_site_payment', 'Las reservas recurrentes solo se admiten con pago en el lugar.');
    }
  }
  const stepDays = recurrence?.frequency === 'biweekly' ? 14 : 7;
  const starts = Array.from({ length: recurrence?.occurrences ?? 1 }, (_, index) => params.startMs + index * stepDays * DAY_MS);

  const horizonEnd = dateKeyStart(dateKeyOf(now)) + (state.settings.horizonDays + 1) * DAY_MS;
  if (recurrence && starts.some((startMs) => startMs >= horizonEnd)) {
    throw new BookingError(422, 'recurrence_outside_horizon', 'Alguna de las citas queda fuera de la ventana de reserva.');
  }
  const earliest = now + state.settings.leadTimeMinutes * MINUTE_MS;
  if (params.startMs < now) {
    throw new BookingError(422, 'outside_booking_window', 'Ese horario ya pasó.');
  }
  if (!params.fromPanel && params.startMs < earliest) {
    throw new BookingError(422, 'outside_booking_window', 'Ese horario ya no admite reservas por la tienda.');
  }

  const unavailable: string[] = [];
  const assigned: (string | null)[] = [];
  for (const startMs of starts) {
    const slot = findSlot(
      state,
      { productId: params.productId, participants: params.participants, professionalId: params.professionalId, ignoreLeadTime: params.fromPanel, excludeWaitlistId: params.excludeWaitlistId },
      startMs,
      now,
    );
    if (!slot || slot.remaining < params.participants) {
      unavailable.push(toBogotaIso(startMs));
      continue;
    }
    assigned.push(config.professionalIds.length > 0 ? (slot.professionalIds[0] ?? null) : null);
  }
  if (unavailable.length > 0) {
    if (!recurrence) throw new BookingError(409, 'slot_unavailable', 'Ese horario ya no está disponible.');
    throw new BookingError(409, 'series_slot_unavailable', 'Alguna de las citas ya no tiene cupo.', { unavailable });
  }

  const amounts = amountsFor(config, product.priceCop, params.participants);
  const isPaidOnline = config.paymentMode === 'online' || config.paymentMode === 'deposit';
  let seriesId: string | null = null;
  if (recurrence) {
    state.counters.series += 1;
    seriesId = `ser_${900 + state.counters.series}`;
  }

  const records = starts.map((startMs, index): BookingRecord => {
    state.counters.booking += 1;
    const number = state.counters.booking;
    const id = `bk_${7000 + number}`;
    const professionalId = assigned[index] ?? null;
    // Una reserva del panel nace confirmada (contrato); el cobro puede quedar pendiente para gestionarlo después.
    const status: BookingStatus =
      isPaidOnline && !params.fromPanel
        ? 'pending_payment'
        : (isEvent || state.settings.confirmationMode === 'manual') && params.source !== 'panel'
          ? 'pending_confirmation'
          : 'confirmed';
    return {
      id,
      bookingNumber: `RES-${pad6(number)}`,
      status,
      productId: product.id,
      serviceName: product.name,
      startsAt: toBogotaIso(startMs),
      endsAt: toBogotaIso(startMs + config.durationMinutes * MINUTE_MS),
      participants: params.participants,
      professionalId,
      professionalName: professionalId ? (state.professionals.find((professional) => professional.id === professionalId)?.name ?? null) : null,
      contactId: contact.id,
      contactName: contact.fullName,
      contactPhone: contact.phone,
      notes: params.notes,
      venue: isEvent && params.venue ? { address: params.venue.address, city: params.venue.city, reference: params.venue.reference ?? null } : null,
      source: params.source,
      conversationId: params.conversationId,
      seriesId,
      seriesIndex: recurrence ? index + 1 : null,
      seriesTotal: recurrence ? starts.length : null,
      rescheduleCount: 0,
      totalCop: amounts.totalCop,
      depositCop: amounts.depositCop,
      balanceCop: amounts.balanceCop,
      refundedCop: 0,
      paymentMode: config.paymentMode,
      paymentStatus: config.paymentMode === 'online' ? 'pending' : config.paymentMode === 'deposit' ? 'deposit_pending' : config.paymentMode === 'on_site' ? 'pay_on_site' : 'not_required',
      cancelledBy: null,
      cancelReason: null,
      createdAt: new Date(now).toISOString(),
      updatedAt: new Date(now).toISOString(),
      accessToken: `bat_${id}`,
      holdExpiresAt: isPaidOnline && !params.fromPanel ? new Date(now + state.settings.paymentHoldMinutes * MINUTE_MS).toISOString() : null,
      createdAtMs: now,
    };
  });
  state.bookings.push(...records);
  for (const record of records) announceBooking(record, 'created', null);
  const first = records[0];
  return { records, seriesId, paymentUrl: isPaidOnline && first ? paymentUrlFor(first.id) : null };
};

/* ---------- Reprogramar ---------- */

export const rescheduleRecord = (
  state: BookingState,
  record: BookingRecord,
  startMs: number,
  professionalId: string | null | undefined,
  now: number,
  options: { byCustomer: boolean },
): void => {
  const config = state.services[record.productId];
  if (!config) throw new BookingError(422, 'service_not_bookable', 'Este servicio ya no se puede reservar.');
  if (startMs < now) throw new BookingError(422, 'outside_booking_window', 'Ese horario ya pasó.');
  // Sin profesional explícito se conserva el actual; `null` significa «cualquiera disponible».
  const wantedProfessional = professionalId === undefined ? record.professionalId : professionalId;
  const slot = findSlot(
    state,
    {
      productId: record.productId,
      participants: record.participants,
      professionalId: wantedProfessional ?? null,
      ignoreLeadTime: !options.byCustomer,
      excludeBookingId: record.id,
    },
    startMs,
    now,
  );
  if (!slot || slot.remaining < record.participants) throw new BookingError(409, 'slot_unavailable', 'Ese horario ya no está disponible.');

  const previous = record.status;
  const nextProfessional = config.professionalIds.length > 0 ? (wantedProfessional && slot.professionalIds.includes(wantedProfessional) ? wantedProfessional : (slot.professionalIds[0] ?? null)) : null;
  record.startsAt = toBogotaIso(startMs);
  record.endsAt = toBogotaIso(startMs + config.durationMinutes * MINUTE_MS);
  record.professionalId = nextProfessional;
  record.professionalName = nextProfessional ? (state.professionals.find((professional) => professional.id === nextProfessional)?.name ?? null) : null;
  record.rescheduleCount += 1;
  if (options.byCustomer && state.settings.confirmationMode === 'manual' && record.status === 'confirmed') record.status = 'pending_confirmation';
  record.updatedAt = new Date(now).toISOString();
  announceBooking(record, 'rescheduled', previous);
  offerNext(state, record.productId, now);
};

export const isHolding = (status: BookingStatus): boolean => HOLDING_STATUSES.includes(status);

/* ---------- Lista de espera ---------- */

export const joinWaitlist = (
  state: BookingState,
  params: {
    productId: string;
    startMs: number;
    participants: number;
    professionalId: string | null;
    contactId: string;
    conversationId: string | null;
  },
  now: number,
): WaitlistRecord => {
  const product = db.products.find((candidate) => candidate.id === params.productId && candidate.status === 'active');
  const config = state.services[params.productId];
  if (!product || !config?.isEnabled || !sellsServicesOf(state)) throw new BookingError(422, 'service_not_bookable', 'Este servicio no se puede reservar.');
  if (!state.settings.waitlistEnabled || config.kind === 'event') throw new BookingError(422, 'waitlist_disabled', 'La lista de espera no está activa.');
  if (params.participants < 1 || params.participants > config.maxParticipantsPerBooking) {
    throw new BookingError(422, 'validation_error', 'La cantidad de personas no es válida para este servicio.', { fields: ['participants'] });
  }
  const slot = findSlot(state, { productId: params.productId, participants: params.participants, professionalId: params.professionalId, includeFull: true }, params.startMs, now);
  if (!slot) throw new BookingError(422, 'outside_booking_window', 'Ese horario no admite reservas por la tienda.');
  if (slot.remaining >= params.participants) throw new BookingError(409, 'slot_available', 'Ese horario tiene cupo: reserva directamente.');

  const contact = db.contacts.find((candidate) => candidate.id === params.contactId);
  state.counters.waitlist += 1;
  const id = `wl_${800 + state.counters.waitlist}`;
  const professionalName = params.professionalId ? (state.professionals.find((professional) => professional.id === params.professionalId)?.name ?? null) : null;
  const entry: WaitlistRecord = {
    id,
    status: 'waiting',
    productId: product.id,
    serviceName: product.name,
    startsAt: toBogotaIso(params.startMs),
    endsAt: toBogotaIso(params.startMs + config.durationMinutes * MINUTE_MS),
    participants: params.participants,
    professionalId: params.professionalId,
    professionalName,
    contactId: params.contactId,
    contactName: contact?.fullName ?? '',
    contactPhone: contact?.phone ?? '',
    offerExpiresAt: null,
    bookingId: null,
    conversationId: params.conversationId,
    createdAt: new Date(now).toISOString(),
    updatedAt: new Date(now).toISOString(),
    accessToken: `wat_${id}`,
  };
  state.waitlist.push(entry);
  announceWaitlist(entry, 'joined');
  return entry;
};

export const cancelWaitlistEntry = (state: BookingState, entry: WaitlistRecord, now: number): void => {
  const wasOffered = entry.status === 'offered';
  entry.status = 'cancelled';
  entry.offerExpiresAt = null;
  entry.updatedAt = new Date(now).toISOString();
  announceWaitlist(entry, 'cancelled');
  if (wasOffered) offerNext(state, entry.productId, now);
};
