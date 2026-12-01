import { http, HttpResponse } from 'msw';
import { z } from 'zod';
import type { components } from '@/shared/api';
import { db } from '../db';
import {
  BookingError,
  cancelRecord,
  cancelWaitlistEntry,
  createBookings,
  ensureContact,
  joinWaitlist,
  refreshState,
  rescheduleRecord,
  type CreateResult,
} from './domain';
import { computeSlots } from './engine';
import { quoteOf, storeCreatedOf, toStoreBooking, toStoreWaitlist, windowOf } from './records';
import { apiError, calendarDate, customerSchema, guarded, isoInstant, notFoundError, notesSchema, parseBody, recurrenceSchema, validationError } from './http';
import type { BookingRecord, BookingState, WaitlistRecord } from './state';
import { DAY_MS, dateKeyStart, toBogotaIso } from './time';

/** Topes por teléfono del API (`BOOKING_LIMITS`): reservas abiertas a futuro y entradas activas en la lista de espera. */
const OPEN_PER_PHONE = 5;
const WAITLIST_PER_PHONE = 5;
const OPEN_BOOKING_STATUSES: readonly BookingRecord['status'][] = ['pending_payment', 'pending_confirmation', 'confirmed'];

const tooManyPending = (): BookingError =>
  new BookingError(429, 'too_many_pending_bookings', 'Ya tienes varias reservas activas en este negocio. Escríbele antes de hacer otra.');

const assertOpenBookingsLimit = (current: BookingState, phone: string, now: number): void => {
  const open = current.bookings.filter(
    (record) => record.contactPhone === phone && OPEN_BOOKING_STATUSES.includes(record.status) && Date.parse(record.startsAt) > now,
  ).length;
  if (open >= OPEN_PER_PHONE) throw tooManyPending();
};

const assertWaitlistLimit = (current: BookingState, phone: string): void => {
  const active = current.waitlist.filter((entry) => entry.contactPhone === phone && (entry.status === 'waiting' || entry.status === 'offered')).length;
  if (active >= WAITLIST_PER_PHONE) throw tooManyPending();
};

const MAX_RANGE_DAYS = 31;
const PREFIX = '/api/v1/store';

const state = (): BookingState => db.bookings;
const productBySlug = (slug: string) => db.products.find((product) => product.status === 'active' && (product.slug === slug || product.id === slug));

/* ---------- Sesiones de consulta (la cookie httpOnly real se simula con un conjunto en memoria) ---------- */

const hasSession = (kind: 'booking' | 'waitlist', id: string): boolean => state().sessions.has(`${kind}:${id}`);
const unauthorized = (): Response => apiError(401, 'access_required', 'Abre el enlace que te enviamos para consultar esta reserva.');

const ownBooking = (id: string): BookingRecord | Response => {
  const record = state().bookings.find((candidate) => candidate.id === id);
  if (!record) return notFoundError('Reserva');
  return hasSession('booking', id) ? record : unauthorized();
};

const ownEntry = (id: string): WaitlistRecord | Response => {
  const entry = state().waitlist.find((candidate) => candidate.id === id);
  if (!entry) return notFoundError('Entrada');
  return hasSession('waitlist', id) ? entry : unauthorized();
};

/* ---------- Idempotencia ---------- */

interface StoredCreation {
  ids: string[];
  seriesId: string | null;
  paymentUrl: string | null;
}

const idempotencyKey = (request: Request): string | null => request.headers.get('Idempotency-Key');

const replayOf = (scope: string, key: string): CreateResult | null => {
  const stored = state().idempotency.get(`${scope}:${key}`) as StoredCreation | undefined;
  if (!stored) return null;
  const records = stored.ids.flatMap((id) => state().bookings.filter((record) => record.id === id));
  return { records, seriesId: stored.seriesId, paymentUrl: stored.paymentUrl };
};

const remember = (scope: string, key: string, result: CreateResult): void => {
  state().idempotency.set(`${scope}:${key}`, { ids: result.records.map((record) => record.id), seriesId: result.seriesId, paymentUrl: result.paymentUrl } satisfies StoredCreation);
};

const createSchema = z.object({
  productId: z.string().min(1),
  startsAt: isoInstant,
  participants: z.number().int().min(1),
  professionalId: z.string().nullable().optional(),
  recurrence: recurrenceSchema.nullable().optional(),
  customer: customerSchema,
  notes: notesSchema,
  acceptedPrivacy: z.literal(true),
  conversationId: z.string().nullable().optional(),
});

const waitlistJoinSchema = z.object({
  startsAt: isoInstant,
  participants: z.number().int().min(1),
  professionalId: z.string().nullable().optional(),
  customer: customerSchema,
  acceptedPrivacy: z.literal(true),
  conversationId: z.string().nullable().optional(),
});

/**
 * La conversación del asistente solo cuenta si existe. El asistente de la tienda genera IDs `conv_store_*` que aún
 * no están en la bandeja: al reservar se crean con el contacto real para que el aviso llegue al chat del panel.
 */
const knownConversation = (id: string | null | undefined, contactId: string): string | null => {
  if (!id) return null;
  if (db.conversations.some((conversation) => conversation.id === id)) return id;
  if (!id.startsWith('conv_store_')) return null;
  const contact = db.contacts.find((candidate) => candidate.id === contactId);
  if (!contact) return null;
  const now = new Date().toISOString();
  db.conversations = [
    {
      id,
      contactId,
      contactName: contact.fullName,
      contactPhone: contact.phone,
      channel: 'store_assistant',
      status: 'bot_active',
      assigneeId: null,
      unreadCount: 0,
      lastMessageAt: now,
      lastMessagePreview: 'Reserva iniciada desde el asesor de la tienda.',
      lastMessageDirection: 'inbound',
      handoffReason: null,
      handoffDeferred: false,
      callbackAvailable: false,
      callbackRequestedAt: null,
      callbackPreferredAt: null,
      whatsappWindowEndsAt: null,
      tags: ['reserva'],
    },
    ...db.conversations,
  ];
  return id;
};

export const storeBookingHandlers = [
  /* Disponibilidad */
  http.get(`${PREFIX}/services/:slug/availability`, ({ params, request }) =>
    guarded(() => {
      const url = new URL(request.url);
      const from = calendarDate.safeParse(url.searchParams.get('from'));
      const to = calendarDate.safeParse(url.searchParams.get('to'));
      if (!from.success || !to.success) return validationError(['from', 'to']);
      if (to.data < from.data) return validationError(['to']);
      if ((dateKeyStart(to.data) - dateKeyStart(from.data)) / DAY_MS + 1 > MAX_RANGE_DAYS) {
        return apiError(422, 'range_too_large', `El rango máximo es de ${MAX_RANGE_DAYS} días.`);
      }
      const product = productBySlug(String(params['slug']));
      if (!product) return notFoundError('Servicio');
      const config = state().services[product.id];
      if (!config?.isEnabled) return apiError(422, 'service_not_bookable', 'Este servicio no se puede reservar.');
      const participants = Math.max(1, Number(url.searchParams.get('participants') ?? '1') || 1);
      const now = Date.now();
      refreshState(state(), now);
      const slots = computeSlots(
        state(),
        {
          productId: product.id,
          from: from.data,
          to: to.data,
          participants,
          professionalId: url.searchParams.get('professionalId'),
          includeFull: url.searchParams.get('includeFull') === 'true',
        },
        now,
      );
      return HttpResponse.json({
        timezone: 'America/Bogota',
        slots: slots.map((slot) => ({
          startsAt: toBogotaIso(slot.startMs),
          endsAt: toBogotaIso(slot.endMs),
          remainingCapacity: slot.remaining,
          professionalIds: slot.professionalIds,
          canJoinWaitlist: slot.canJoinWaitlist,
        })),
      });
    }),
  ),

  /* Cotización */
  http.get(`${PREFIX}/services/:slug/quote`, ({ params, request }) =>
    guarded(() => {
      const product = productBySlug(String(params['slug']));
      if (!product) return notFoundError('Servicio');
      if (!state().services[product.id]?.isEnabled) return apiError(422, 'service_not_bookable', 'Este servicio no se puede reservar.');
      const participants = Math.max(1, Number(new URL(request.url).searchParams.get('participants') ?? '1') || 1);
      const quote = quoteOf(state(), product.id, participants);
      return quote ? HttpResponse.json(quote) : notFoundError('Servicio');
    }),
  ),

  /* Reservar */
  http.post(`${PREFIX}/bookings`, async ({ request }) => {
    const key = idempotencyKey(request);
    if (!key) return validationError(['Idempotency-Key']);
    const body = await parseBody(request, createSchema);
    if ('response' in body) return body.response;
    return guarded(() => {
      const now = Date.now();
      refreshState(state(), now);
      const replay = replayOf('store-booking', key);
      if (replay) return HttpResponse.json(storeCreatedOf(state(), replay, now), { status: 200 });

      const { data } = body;
      assertOpenBookingsLimit(state(), data.customer.phone, now);
      const contactId = ensureContact(state(), data.customer);
      const conversationId = knownConversation(data.conversationId, contactId);
      const result = createBookings(
        state(),
        {
          productId: data.productId,
          startMs: Date.parse(data.startsAt),
          participants: data.participants,
          professionalId: data.professionalId ?? null,
          contactId,
          notes: data.notes ?? null,
          conversationId,
          source: conversationId ? 'assistant' : 'store',
          recurrence: data.recurrence ?? null,
          fromPanel: false,
        },
        now,
      );
      remember('store-booking', key, result);
      return HttpResponse.json(storeCreatedOf(state(), result, now), { status: 201 });
    });
  }),

  /* Acceso y consulta */
  http.post(`${PREFIX}/bookings/:id/access-sessions`, async ({ params, request }) => {
    const body = await parseBody(request, z.object({ bookingAccessToken: z.string().min(1) }));
    if ('response' in body) return body.response;
    const record = state().bookings.find((candidate) => candidate.id === params['id']);
    if (!record) return notFoundError('Reserva');
    if (record.accessToken !== body.data.bookingAccessToken) return apiError(401, 'invalid_access_token', 'El enlace de acceso no es válido.');
    state().sessions.add(`booking:${record.id}`);
    return HttpResponse.json({ message: 'Sesión de consulta de reserva autorizada.' });
  }),

  http.get(`${PREFIX}/bookings/:id`, ({ params }) => {
    const found = ownBooking(String(params['id']));
    if (found instanceof Response) return found;
    const now = Date.now();
    refreshState(state(), now);
    return HttpResponse.json(toStoreBooking(state(), found, now));
  }),

  /* Cancelar */
  http.post(`${PREFIX}/bookings/:id/cancel`, async ({ params, request }) => {
    const found = ownBooking(String(params['id']));
    if (found instanceof Response) return found;
    const body = await parseBody(request, z.object({ reason: z.string().max(300).nullable().optional(), scope: z.enum(['single', 'this_and_future']).optional() }).nullable());
    if ('response' in body) return body.response;
    return guarded(() => {
      const now = Date.now();
      refreshState(state(), now);
      const window = windowOf(state(), found, now);
      if (!window.canCancel) {
        if (['pending_payment', 'pending_confirmation', 'confirmed'].includes(found.status)) {
          throw new BookingError(409, 'cancellation_window_closed', 'Ya pasó el plazo para cancelar por la tienda.', { cancelDeadline: toBogotaIso(window.cancelDeadlineMs) });
        }
        throw new BookingError(409, 'invalid_transition', 'Esta reserva ya no se puede cancelar.');
      }
      const reason = body.data?.reason ?? null;
      const targets =
        body.data?.scope === 'this_and_future' && found.seriesId
          ? state().bookings.filter(
              (record) =>
                record.seriesId === found.seriesId &&
                (record.seriesIndex ?? 0) >= (found.seriesIndex ?? 0) &&
                ['pending_payment', 'pending_confirmation', 'confirmed'].includes(record.status),
            )
          : [found];
      for (const record of targets) cancelRecord(state(), record, 'customer', reason, now);
      return HttpResponse.json(toStoreBooking(state(), found, now));
    });
  }),

  /* Reprogramar */
  http.post(`${PREFIX}/bookings/:id/reschedule`, async ({ params, request }) => {
    const found = ownBooking(String(params['id']));
    if (found instanceof Response) return found;
    const body = await parseBody(request, z.object({ startsAt: isoInstant, professionalId: z.string().nullable().optional() }));
    if ('response' in body) return body.response;
    return guarded(() => {
      const now = Date.now();
      refreshState(state(), now);
      const window = windowOf(state(), found, now);
      if (!window.canReschedule) {
        if (!['pending_confirmation', 'confirmed'].includes(found.status)) throw new BookingError(409, 'invalid_transition', 'Esta reserva ya no se puede reprogramar.');
        if (window.reschedulesRemaining === 0) throw new BookingError(409, 'reschedule_limit_reached', 'Ya usaste las reprogramaciones disponibles.');
        throw new BookingError(409, 'reschedule_window_closed', 'Ya pasó el plazo para reprogramar por la tienda.', { rescheduleDeadline: toBogotaIso(window.rescheduleDeadlineMs) });
      }
      rescheduleRecord(state(), found, Date.parse(body.data.startsAt), body.data.professionalId, now, { byCustomer: true });
      return HttpResponse.json(toStoreBooking(state(), found, now));
    });
  }),

  /* Lista de espera */
  http.post(`${PREFIX}/services/:slug/waitlist`, async ({ params, request }) => {
    const key = idempotencyKey(request);
    if (!key) return validationError(['Idempotency-Key']);
    const body = await parseBody(request, waitlistJoinSchema);
    if ('response' in body) return body.response;
    return guarded(() => {
      const product = productBySlug(String(params['slug']));
      if (!product) return notFoundError('Servicio');
      const now = Date.now();
      refreshState(state(), now);
      const previous = state().idempotency.get(`waitlist-join:${key}`);
      if (typeof previous === 'string') {
        const existing = state().waitlist.find((entry) => entry.id === previous);
        if (existing) return HttpResponse.json({ entry: toStoreWaitlist(state(), existing), waitlistAccessToken: existing.accessToken }, { status: 200 });
      }
      const { data } = body;
      assertWaitlistLimit(state(), data.customer.phone);
      const contactId = ensureContact(state(), data.customer);
      const entry = joinWaitlist(
        state(),
        {
          productId: product.id,
          startMs: Date.parse(data.startsAt),
          participants: data.participants,
          professionalId: data.professionalId ?? null,
          contactId,
          conversationId: knownConversation(data.conversationId, contactId),
        },
        now,
      );
      state().idempotency.set(`waitlist-join:${key}`, entry.id);
      return HttpResponse.json({ entry: toStoreWaitlist(state(), entry), waitlistAccessToken: entry.accessToken }, { status: 201 });
    });
  }),

  http.post(`${PREFIX}/waitlist/:id/access-sessions`, async ({ params, request }) => {
    const body = await parseBody(request, z.object({ waitlistAccessToken: z.string().min(1) }));
    if ('response' in body) return body.response;
    const entry = state().waitlist.find((candidate) => candidate.id === params['id']);
    if (!entry) return notFoundError('Entrada');
    if (entry.accessToken !== body.data.waitlistAccessToken) return apiError(401, 'invalid_access_token', 'El enlace de acceso no es válido.');
    state().sessions.add(`waitlist:${entry.id}`);
    return HttpResponse.json({ message: 'Sesión de consulta de la lista de espera autorizada.' });
  }),

  http.get(`${PREFIX}/waitlist/:id`, ({ params }) => {
    const found = ownEntry(String(params['id']));
    if (found instanceof Response) return found;
    refreshState(state(), Date.now());
    return HttpResponse.json(toStoreWaitlist(state(), found));
  }),

  http.post(`${PREFIX}/waitlist/:id/accept`, ({ params, request }) => {
    const found = ownEntry(String(params['id']));
    if (found instanceof Response) return found;
    const key = idempotencyKey(request);
    if (!key) return validationError(['Idempotency-Key']);
    return guarded(() => {
      const now = Date.now();
      refreshState(state(), now);
      const replay = replayOf('waitlist-accept', key);
      if (replay) return HttpResponse.json(storeCreatedOf(state(), replay, now), { status: 200 });
      if (found.status === 'expired' || (found.status === 'offered' && found.offerExpiresAt && Date.parse(found.offerExpiresAt) <= now)) {
        throw new BookingError(409, 'offer_expired', 'La oferta ya venció.');
      }
      if (found.status !== 'offered') throw new BookingError(409, 'invalid_transition', 'Esta entrada no tiene una oferta vigente.');

      const result = createBookings(
        state(),
        {
          productId: found.productId,
          startMs: Date.parse(found.startsAt),
          participants: found.participants,
          professionalId: found.professionalId,
          contactId: found.contactId,
          notes: null,
          conversationId: found.conversationId,
          source: found.conversationId ? 'assistant' : 'store',
          recurrence: null,
          fromPanel: true,
          excludeWaitlistId: found.id,
        },
        now,
      );
      const [first] = result.records;
      found.status = 'booked';
      found.bookingId = first?.id ?? null;
      found.offerExpiresAt = null;
      found.updatedAt = new Date(now).toISOString();
      remember('waitlist-accept', key, result);
      return HttpResponse.json(storeCreatedOf(state(), result, now), { status: 201 });
    });
  }),

  http.post(`${PREFIX}/waitlist/:id/cancel`, ({ params }) => {
    const found = ownEntry(String(params['id']));
    if (found instanceof Response) return found;
    return guarded(() => {
      const now = Date.now();
      refreshState(state(), now);
      if (found.status !== 'waiting' && found.status !== 'offered') throw new BookingError(409, 'invalid_transition', 'Esta entrada ya no se puede cancelar.');
      cancelWaitlistEntry(state(), found, now);
      return HttpResponse.json(toStoreWaitlist(state(), found));
    });
  }),
];

/** Datos del producto para la ficha pública: ¿se reserva? y con qué reglas. */
export const bookingInfoFor = (productId: string): components['schemas']['StoreBookingInfo'] | null => {
  const config = state().services[productId];
  if (!config?.isEnabled) return null;
  const { settings, professionals } = state();
  return {
    durationMinutes: config.durationMinutes,
    maxParticipantsPerBooking: config.maxParticipantsPerBooking,
    paymentMode: config.paymentMode,
    depositPercent: config.depositPercent,
    confirmationMode: settings.confirmationMode,
    cancellationWindowHours: settings.cancellationWindowHours,
    rescheduleWindowHours: settings.rescheduleWindowHours,
    maxReschedulesPerBooking: settings.maxReschedulesPerBooking,
    allowsRecurrence: config.allowsRecurrence,
    waitlistEnabled: settings.waitlistEnabled,
    professionals: professionals
      .filter((professional) => professional.isActive && config.professionalIds.includes(professional.id))
      .map((professional) => ({ id: professional.id, name: professional.name })),
  };
};

export const isBookableProduct = (productId: string): boolean => state().services[productId]?.isEnabled === true;
