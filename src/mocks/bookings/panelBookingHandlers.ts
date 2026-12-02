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
  refreshState,
  rescheduleRecord,
} from './domain';
import { apiError, calendarDate, customerSchema, guarded, isoInstant, notFoundError, notesSchema, parseBody, recurrenceSchema, validationError, venueSchema } from './http';
import { toPanelBooking, toPanelWaitlist } from './records';
import { sellsServicesOf } from './state';
import type { BookableServiceConfig, BookingRecord, BookingState, BookingStatus } from './state';
import { computeSlots } from './engine';
import { DAY_MS, clockToMinutes, dateKeyOf, dateKeyStart, localParts, toBogotaIso } from './time';

type Schemas = components['schemas'];

const PREFIX = '/api/v1/bookings';
const DEFAULT_LIMIT = 20;
const MAX_RANGE_DAYS = 31;
const state = (): BookingState => db.bookings;

/* ---------- Validación de horarios ---------- */

const clock = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const interval = z.object({ start: clock, end: clock }).refine((value) => clockToMinutes(value.start) < clockToMinutes(value.end), 'Un intervalo debe terminar después de empezar');
const dayHours = z.object({
  weekday: z.number().int().min(1).max(7),
  intervals: z.array(interval).max(6),
});
const closureInput = z.object({ startDate: calendarDate, endDate: calendarDate, reason: z.string().max(120).nullable() }).refine((value) => value.startDate <= value.endDate, 'La fecha final no puede ser anterior a la inicial');
const weekly = z.array(dayHours).length(7);

/** Los intervalos de un mismo día no pueden solaparse. */
const withoutOverlaps = (days: z.infer<typeof weekly>): boolean =>
  days.every((day) => {
    const sorted = [...day.intervals].sort((a, b) => clockToMinutes(a.start) - clockToMinutes(b.start));
    return sorted.every((current, index) => index === 0 || clockToMinutes(sorted[index - 1]?.end ?? '00:00') <= clockToMinutes(current.start));
  });

const settingsSchema = z.object({
  version: z.number().int(),
  slotIntervalMinutes: z.union([z.literal(5), z.literal(10), z.literal(15), z.literal(20), z.literal(30), z.literal(60)]),
  leadTimeMinutes: z.number().int().min(0).max(10080),
  horizonDays: z.number().int().min(1).max(365),
  confirmationMode: z.enum(['automatic', 'manual']),
  cancellationWindowHours: z.number().int().min(0).max(720),
  rescheduleWindowHours: z.number().int().min(0).max(720),
  maxReschedulesPerBooking: z.number().int().min(0).max(5),
  paymentHoldMinutes: z.number().int().min(5).max(120),
  waitlistEnabled: z.boolean(),
  waitlistOfferMinutes: z.number().int().min(5).max(1440),
  weeklyHours: weekly.refine(withoutOverlaps, 'Los intervalos de un día se solapan'),
  closures: z.array(closureInput).max(200),
});

const serviceSchema = z
  .object({
    isEnabled: z.boolean(),
    durationMinutes: z.number().int().min(5).max(720),
    bufferMinutes: z.number().int().min(0).max(240),
    capacityPerSlot: z.number().int().min(1).max(50),
    maxParticipantsPerBooking: z.number().int().min(1).max(50),
    paymentMode: z.enum(['none', 'online', 'deposit', 'on_site']),
    depositPercent: z.number().int().min(10).max(90).nullable(),
    professionalIds: z.array(z.string()).max(50),
    allowsRecurrence: z.boolean(),
    kind: z.enum(['appointment', 'event']).optional(),
    ownHours: weekly.nullable().optional(),
  })
  .refine((value) => value.kind !== 'event' || !value.allowsRecurrence, { path: ['allowsRecurrence'], message: 'Un evento no se repite' })
  .refine((value) => !value.ownHours || withoutOverlaps(value.ownHours), { path: ['ownHours'], message: 'Los intervalos de un día se solapan' })
  .refine((value) => value.maxParticipantsPerBooking <= value.capacityPerSlot, { path: ['maxParticipantsPerBooking'], message: 'No puede superar el cupo' })
  .refine((value) => (value.paymentMode === 'deposit') === (value.depositPercent !== null), { path: ['depositPercent'], message: 'El depósito aplica solo con pago por depósito' });

const professionalSchema = z.object({
  name: z.string().trim().min(2).max(80),
  isActive: z.boolean(),
  weeklyHours: weekly.refine(withoutOverlaps, 'Los intervalos de un día se solapan').nullable(),
  closures: z.array(closureInput).max(200),
});

/* ---------- Paginación ---------- */

const pageOf = <T>(items: T[], url: URL): { items: T[]; nextCursor: string | null } => {
  const offset = Number(url.searchParams.get('cursor')?.replace('cur_', '') ?? '0') || 0;
  const limit = Math.min(100, Math.max(1, Number(url.searchParams.get('limit') ?? DEFAULT_LIMIT) || DEFAULT_LIMIT));
  return { items: items.slice(offset, offset + limit), nextCursor: offset + limit < items.length ? `cur_${offset + limit}` : null };
};

/* ---------- Transiciones del panel ---------- */

const TRANSITIONS: Record<BookingStatus, readonly BookingStatus[]> = {
  pending_payment: ['cancelled'],
  pending_confirmation: ['confirmed', 'cancelled'],
  confirmed: ['completed', 'no_show', 'cancelled'],
  completed: [],
  no_show: [],
  cancelled: [],
  expired: [],
};

const OPEN_STATUSES: readonly BookingStatus[] = ['pending_payment', 'pending_confirmation', 'confirmed'];

const serviceView = (productId: string, config: BookableServiceConfig | undefined): Schemas['BookableService'] | null => {
  const product = db.products.find((candidate) => candidate.id === productId);
  if (!product) return null;
  const base: BookableServiceConfig = config ?? {
    isEnabled: false,
    durationMinutes: 60,
    bufferMinutes: 0,
    capacityPerSlot: 1,
    maxParticipantsPerBooking: 1,
    paymentMode: 'on_site',
    depositPercent: null,
    professionalIds: [],
    allowsRecurrence: false,
    kind: 'appointment',
    ownHours: null,
    updatedAt: product.updatedAt,
  };
  return { ...base, productId: product.id, productName: product.name, productSlug: product.slug, priceCop: product.priceCop };
};

const findBooking = (id: string): BookingRecord | undefined => state().bookings.find((record) => record.id === id);

const SERVICES_NOT_ENABLED = 'services_not_enabled';
const activationBody = z.object({ sellsServices: z.boolean() }).strict();
const activationView = (): Schemas['BookingActivation'] => ({ sellsServices: sellsServicesOf(state()), isDeclared: state().sellsServicesDeclared !== null });
/** Con el negocio sin servicios, nada de `/bookings/*` (salvo la activación) responde: devuelve 403 como el servidor. */
const requireServices = () =>
  sellsServicesOf(state()) ? undefined : apiError(403, SERVICES_NOT_ENABLED, 'Este negocio no vende servicios con cita. Actívalo en «Mi tienda» para usar la agenda.');

export const panelBookingHandlers = [
  /* Activación: ¿el negocio vende servicios con cita? */
  http.get(`${PREFIX}/activation`, () => HttpResponse.json(activationView())),

  http.put(`${PREFIX}/activation`, async ({ request }) => {
    const parsed = await parseBody(request, activationBody);
    if ('response' in parsed) return parsed.response;
    if (!parsed.data.sellsServices) {
      const count = state().bookings.filter((record) => OPEN_STATUSES.includes(record.status) && new Date(record.endsAt).getTime() > Date.now()).length;
      if (count > 0) return apiError(409, 'open_bookings_exist', 'Hay reservas abiertas. Atiéndelas o cancélalas antes de desactivar la agenda.', { count });
    }
    state().sellsServicesDeclared = parsed.data.sellsServices;
    return HttpResponse.json(activationView());
  }),

  /* Todo lo demás exige que el negocio venda servicios */
  http.all(PREFIX, () => requireServices()),
  http.all(`${PREFIX}/*`, () => requireServices()),

  /* Ajustes de la agenda */
  http.get(`${PREFIX}/settings`, () => HttpResponse.json(state().settings)),

  http.put(`${PREFIX}/settings`, async ({ request }) => {
    const body = await parseBody(request, settingsSchema);
    if ('response' in body) return body.response;
    const current = state().settings;
    if (body.data.version !== current.version) return apiError(409, 'version_conflict', 'Otra persona cambió la agenda. Recarga para ver los cambios.');
    return guarded(() => {
      const { weeklyHours, closures, ...rules } = body.data;
      // Una reserva abierta que quede fuera del nuevo horario bloquea el cambio: el negocio decide qué hacer con ella.
      const outside = state().bookings.filter((record) => {
        if (!OPEN_STATUSES.includes(record.status)) return false;
        const startMs = Date.parse(record.startsAt);
        const parts = localParts(startMs);
        const key = dateKeyOf(startMs);
        const day = weeklyHours.find((candidate) => candidate.weekday === parts.weekday);
        const minute = parts.hour * 60 + parts.minute;
        const closed = closures.some((closure) => closure.startDate <= key && key <= closure.endDate);
        return closed || !(day?.intervals ?? []).some((slot) => clockToMinutes(slot.start) <= minute && minute < clockToMinutes(slot.end));
      });
      if (outside.length > 0) {
        throw new BookingError(409, 'bookings_outside_new_hours', 'Hay reservas que quedan fuera del nuevo horario.', { bookingIds: outside.map((record) => record.id) });
      }
      state().settings = {
        ...current,
        ...rules,
        weeklyHours,
        closures: closures.map((closure) => ({ ...closure, id: `clo_${100 + ++state().counters.closure}` })),
        version: current.version + 1,
      };
      return HttpResponse.json(state().settings);
    });
  }),

  /* Servicios reservables */
  http.get(`${PREFIX}/services`, ({ request }) => {
    const url = new URL(request.url);
    const q = (url.searchParams.get('q') ?? '').trim().toLowerCase();
    const enabledFilter = url.searchParams.get('isEnabled');
    const items = db.products
      .filter((product) => product.status === 'active')
      .map((product) => serviceView(product.id, state().services[product.id]))
      .flatMap((view) => (view ? [view] : []))
      .filter((view) => (q ? view.productName.toLowerCase().includes(q) : true))
      .filter((view) => (enabledFilter === null ? true : view.isEnabled === (enabledFilter === 'true')))
      // Primero los que ya tienen reserva activa.
      .sort((a, b) => Number(b.isEnabled) - Number(a.isEnabled) || a.productName.localeCompare(b.productName));
    return HttpResponse.json(pageOf(items, url));
  }),

  http.put(`${PREFIX}/services/:productId`, async ({ params, request }) => {
    const body = await parseBody(request, serviceSchema);
    if ('response' in body) return body.response;
    const productId = String(params['productId']);
    const product = db.products.find((candidate) => candidate.id === productId && candidate.status === 'active');
    if (!product) return notFoundError('Producto');
    const unknownProfessional = body.data.professionalIds.some((id) => !state().professionals.some((professional) => professional.id === id));
    if (unknownProfessional) return validationError(['professionalIds']);
    const requiresGateway = body.data.paymentMode === 'online' || body.data.paymentMode === 'deposit';
    const hasGateway = db.storePayments.providers.some((provider) => provider.status === 'connected');
    if (requiresGateway && !hasGateway) {
      return apiError(422, 'payment_not_configured', 'La tienda no tiene un método de pago configurado para el cobro en línea.');
    }
    state().services[productId] = { ...body.data, updatedAt: new Date().toISOString() };
    return HttpResponse.json(serviceView(productId, state().services[productId]));
  }),

  /* Disponibilidad para el panel: sin antelación mínima y con la reserva propia excluida al reprogramar */
  http.get(`${PREFIX}/availability`, ({ request }) =>
    guarded(() => {
      const url = new URL(request.url);
      const from = calendarDate.safeParse(url.searchParams.get('from'));
      const to = calendarDate.safeParse(url.searchParams.get('to'));
      const productId = url.searchParams.get('productId');
      if (!productId || !from.success || !to.success || to.data < from.data) return validationError(['productId', 'from', 'to']);
      if ((dateKeyStart(to.data) - dateKeyStart(from.data)) / DAY_MS + 1 > MAX_RANGE_DAYS) {
        return apiError(422, 'range_too_large', `El rango máximo es de ${MAX_RANGE_DAYS} días.`);
      }
      if (!db.products.some((product) => product.id === productId)) return notFoundError('Producto');
      if (!state().services[productId]?.isEnabled) return apiError(422, 'service_not_bookable', 'Este servicio no se puede reservar.');
      const now = Date.now();
      refreshState(state(), now);
      const slots = computeSlots(
        state(),
        {
          productId,
          from: from.data,
          to: to.data,
          participants: Math.max(1, Number(url.searchParams.get('participants') ?? '1') || 1),
          professionalId: url.searchParams.get('professionalId'),
          includeFull: url.searchParams.get('includeFull') === 'true',
          ignoreLeadTime: true,
          excludeBookingId: url.searchParams.get('excludeBookingId') ?? undefined,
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

  /* Profesionales */
  http.get(`${PREFIX}/professionals`, ({ request }) => {
    const isActive = new URL(request.url).searchParams.get('isActive');
    return HttpResponse.json({ items: state().professionals.filter((professional) => (isActive === null ? true : professional.isActive === (isActive === 'true'))) });
  }),

  http.post(`${PREFIX}/professionals`, async ({ request }) => {
    const body = await parseBody(request, professionalSchema);
    if ('response' in body) return body.response;
    state().counters.professional += 1;
    const professional: Schemas['BookingProfessional'] = {
      id: `pro_${state().counters.professional}`,
      ...body.data,
      closures: body.data.closures.map((closure) => ({ ...closure, id: `clo_${100 + ++state().counters.closure}` })),
      createdAt: new Date().toISOString(),
    };
    state().professionals.push(professional);
    return HttpResponse.json(professional, { status: 201 });
  }),

  http.put(`${PREFIX}/professionals/:id`, async ({ params, request }) => {
    const body = await parseBody(request, professionalSchema);
    if ('response' in body) return body.response;
    const index = state().professionals.findIndex((candidate) => candidate.id === params['id']);
    const current = state().professionals[index];
    if (!current) return notFoundError('Profesional');
    const updated: Schemas['BookingProfessional'] = {
      ...current,
      ...body.data,
      closures: body.data.closures.map((closure) => ({ ...closure, id: `clo_${100 + ++state().counters.closure}` })),
    };
    state().professionals[index] = updated;
    return HttpResponse.json(updated);
  }),

  /* Reservas */
  http.get(PREFIX, ({ request }) => {
    const url = new URL(request.url);
    refreshState(state(), Date.now());
    const statuses = url.searchParams.getAll('status');
    const from = url.searchParams.get('from');
    const to = url.searchParams.get('to');
    const q = (url.searchParams.get('q') ?? '').trim().toLowerCase();
    const sort = url.searchParams.get('sort') ?? 'startsAt_asc';
    const items = state()
      .bookings.filter((record) => (statuses.length > 0 ? statuses.includes(record.status) : true))
      .filter((record) => (from ? dateKeyOf(Date.parse(record.startsAt)) >= from : true))
      .filter((record) => (to ? dateKeyOf(Date.parse(record.startsAt)) <= to : true))
      .filter((record) => (url.searchParams.get('productId') ? record.productId === url.searchParams.get('productId') : true))
      .filter((record) => (url.searchParams.get('professionalId') ? record.professionalId === url.searchParams.get('professionalId') : true))
      .filter((record) => (url.searchParams.get('contactId') ? record.contactId === url.searchParams.get('contactId') : true))
      .filter((record) => (q ? [record.bookingNumber, record.contactName, record.contactPhone].some((value) => value.toLowerCase().includes(q)) : true))
      .sort((a, b) =>
        sort === 'createdAt_desc' ? b.createdAt.localeCompare(a.createdAt) : sort === 'startsAt_desc' ? b.startsAt.localeCompare(a.startsAt) : a.startsAt.localeCompare(b.startsAt),
      );
    const page = pageOf(items, url);
    return HttpResponse.json({ items: page.items.map(toPanelBooking), nextCursor: page.nextCursor });
  }),

  http.post(PREFIX, async ({ request }) => {
    const key = request.headers.get('Idempotency-Key');
    if (!key) return validationError(['Idempotency-Key']);
    const body = await parseBody(
      request,
      z.object({
        productId: z.string().min(1),
        startsAt: isoInstant,
        participants: z.number().int().min(1),
        professionalId: z.string().nullable().optional(),
        recurrence: recurrenceSchema.nullable().optional(),
        contactId: z.string().nullable().optional(),
        customer: customerSchema.nullable().optional(),
        notes: notesSchema,
        venue: venueSchema,
      }),
    );
    if ('response' in body) return body.response;
    return guarded(() => {
      const now = Date.now();
      refreshState(state(), now);
      const previous = state().idempotency.get(`panel-booking:${key}`);
      if (Array.isArray(previous)) {
        const records = previous.flatMap((id) => state().bookings.filter((record) => record.id === id));
        if (records[0]) return HttpResponse.json(toPanelBooking(records[0]), { status: 201 });
      }
      const { data } = body;
      if (!data.contactId && !data.customer) return validationError(['contactId', 'customer']);
      const contactId = data.contactId ?? ensureContact(state(), data.customer ?? { fullName: '', phone: '' });
      const result = createBookings(
        state(),
        {
          productId: data.productId,
          startMs: Date.parse(data.startsAt),
          participants: data.participants,
          professionalId: data.professionalId ?? null,
          contactId,
          notes: data.notes ?? null,
          venue: data.venue ?? null,
          conversationId: null,
          source: 'panel',
          recurrence: data.recurrence ?? null,
          fromPanel: true,
        },
        now,
      );
      state().idempotency.set(`panel-booking:${key}`, result.records.map((record) => record.id));
      const [first] = result.records;
      return first ? HttpResponse.json(toPanelBooking(first), { status: 201 }) : validationError(['body']);
    });
  }),

  http.get(`${PREFIX}/waitlist`, ({ request }) => {
    const url = new URL(request.url);
    refreshState(state(), Date.now());
    const statuses = url.searchParams.getAll('status');
    const from = url.searchParams.get('from');
    const to = url.searchParams.get('to');
    const items = state()
      .waitlist.filter((entry) => (statuses.length > 0 ? statuses.includes(entry.status) : true))
      .filter((entry) => (url.searchParams.get('productId') ? entry.productId === url.searchParams.get('productId') : true))
      .filter((entry) => (from ? dateKeyOf(Date.parse(entry.startsAt)) >= from : true))
      .filter((entry) => (to ? dateKeyOf(Date.parse(entry.startsAt)) <= to : true))
      .sort((a, b) => a.startsAt.localeCompare(b.startsAt) || a.createdAt.localeCompare(b.createdAt));
    const page = pageOf(items, url);
    return HttpResponse.json({ items: page.items.map((entry) => toPanelWaitlist(state(), entry)), nextCursor: page.nextCursor });
  }),

  http.put(`${PREFIX}/waitlist/:id/status`, async ({ params, request }) => {
    const body = await parseBody(request, z.object({ status: z.literal('cancelled') }));
    if ('response' in body) return body.response;
    const entry = state().waitlist.find((candidate) => candidate.id === params['id']);
    if (!entry) return notFoundError('Entrada');
    return guarded(() => {
      if (entry.status !== 'waiting' && entry.status !== 'offered') throw new BookingError(409, 'invalid_transition', 'Esta entrada ya no se puede cancelar.');
      cancelWaitlistEntry(state(), entry, Date.now());
      return HttpResponse.json(toPanelWaitlist(state(), entry));
    });
  }),

  http.post(`${PREFIX}/series/:seriesId/cancel`, async ({ params, request }) => {
    const body = await parseBody(request, z.object({ fromBookingId: z.string().min(1), reason: z.string().trim().min(1).max(300) }));
    if ('response' in body) return body.response;
    return guarded(() => {
      const from = findBooking(body.data.fromBookingId);
      if (!from || from.seriesId !== params['seriesId']) return notFoundError('Reserva');
      const now = Date.now();
      refreshState(state(), now);
      const targets = state().bookings.filter(
        (record) => record.seriesId === from.seriesId && (record.seriesIndex ?? 0) >= (from.seriesIndex ?? 0) && OPEN_STATUSES.includes(record.status),
      );
      if (targets.length === 0) throw new BookingError(409, 'invalid_transition', 'No quedan ocurrencias abiertas para cancelar.');
      for (const record of targets) cancelRecord(state(), record, 'business', body.data.reason, now);
      return HttpResponse.json({ items: targets.map(toPanelBooking) });
    });
  }),

  http.get(`${PREFIX}/:id`, ({ params }) => {
    refreshState(state(), Date.now());
    const record = findBooking(String(params['id']));
    return record ? HttpResponse.json(toPanelBooking(record)) : notFoundError('Reserva');
  }),

  http.put(`${PREFIX}/:id/status`, async ({ params, request }) => {
    const body = await parseBody(request, z.object({ status: z.enum(['confirmed', 'cancelled', 'completed', 'no_show']), reason: z.string().trim().max(300).nullable().optional() }));
    if ('response' in body) return body.response;
    const record = findBooking(String(params['id']));
    if (!record) return notFoundError('Reserva');
    return guarded(() => {
      const now = Date.now();
      refreshState(state(), now);
      const { status, reason } = body.data;
      if (!TRANSITIONS[record.status].includes(status)) throw new BookingError(409, 'invalid_transition', 'Ese cambio de estado no está permitido.');
      if ((status === 'completed' || status === 'no_show') && now < Date.parse(record.startsAt)) {
        throw new BookingError(409, 'invalid_transition', 'Solo se puede marcar después de la hora de inicio.');
      }
      if (status === 'cancelled') {
        if (!reason) return validationError(['reason']);
        cancelRecord(state(), record, 'business', reason, now);
      } else {
        record.status = status;
        record.updatedAt = new Date(now).toISOString();
      }
      return HttpResponse.json(toPanelBooking(record));
    });
  }),

  http.post(`${PREFIX}/:id/reschedule`, async ({ params, request }) => {
    const body = await parseBody(request, z.object({ startsAt: isoInstant, professionalId: z.string().nullable().optional() }));
    if ('response' in body) return body.response;
    const record = findBooking(String(params['id']));
    if (!record) return notFoundError('Reserva');
    return guarded(() => {
      const now = Date.now();
      refreshState(state(), now);
      if (!['pending_payment', 'pending_confirmation', 'confirmed'].includes(record.status)) {
        throw new BookingError(409, 'invalid_transition', 'Esta reserva ya no se puede reprogramar.');
      }
      rescheduleRecord(state(), record, Date.parse(body.data.startsAt), body.data.professionalId, now, { byCustomer: false });
      return HttpResponse.json(toPanelBooking(record));
    });
  }),
];
