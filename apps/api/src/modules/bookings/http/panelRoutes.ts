import { z } from 'zod';
import type { JsonResponse, RouteModule } from '../../../http/contract/routeKit.js';
import { unauthenticated } from '../../../shared/errors.js';
import {
  cancelSeries,
  createPanelBooking,
  getBooking,
  getPanelAvailability,
  getSettings,
  listBookings,
  listProfessionals,
  listServices,
  listWaitlist,
  removeFromWaitlist,
  reschedulePanelBooking,
  saveProfessional,
  updateService,
  updateSettings,
  updateStatus,
} from '../application/panelUseCases.js';
import { getActivation, requireServices, updateActivation } from '../application/activation.js';
import type { BookingDeps } from '../application/ports.js';

const id = z.string().min(1).max(200);
const idParams = z.object({ id });
const productParams = z.object({ productId: id });
const seriesParams = z.object({ seriesId: id });
const flag = z.preprocess((value) => (value === 'true' ? true : value === 'false' ? false : value), z.boolean());
const limit = z.coerce.number().int().min(1).max(500);
const cursor = z.string().max(500);
/** Un parámetro repetido llega como lista; uno solo, como texto. */
const listOf = <T extends z.ZodType>(item: T) => z.preprocess((value) => (value === undefined || Array.isArray(value) ? value : [value]), z.array(item).optional());
const bookingStatus = z.enum(['pending_payment', 'pending_confirmation', 'confirmed', 'completed', 'no_show', 'cancelled', 'expired']);
const waitlistStatus = z.enum(['waiting', 'offered', 'booked', 'expired', 'cancelled']);

const servicesQuery = z.object({ isEnabled: flag.optional(), q: z.string().optional(), cursor: cursor.optional(), limit: limit.optional() });
const bookingsQuery = z.object({
  status: listOf(bookingStatus),
  from: z.string().optional(),
  to: z.string().optional(),
  productId: id.optional(),
  professionalId: id.optional(),
  contactId: id.optional(),
  q: z.string().optional(),
  sort: z.enum(['startsAt_asc', 'startsAt_desc', 'createdAt_desc']).optional(),
  cursor: cursor.optional(),
  limit: limit.optional(),
});
const availabilityQuery = z.object({
  productId: id,
  from: z.string(),
  to: z.string(),
  participants: z.coerce.number().int().min(1).default(1),
  professionalId: id.optional(),
  includeFull: flag.default(false),
  excludeBookingId: id.optional(),
});
const professionalsQuery = z.object({ isActive: flag.optional() });
const waitlistQuery = z.object({
  status: listOf(waitlistStatus),
  productId: id.optional(),
  from: z.string().optional(),
  to: z.string().optional(),
  cursor: cursor.optional(),
  limit: limit.optional(),
});

const idempotencyKey = (headers: Record<string, unknown>): string | undefined => {
  const value = headers['idempotency-key'];
  return typeof value === 'string' ? value : undefined;
};

/** Agenda del panel. El negocio sale del token, nunca del cuerpo. */
export const createBookingPanelRoutes =
  (deps: BookingDeps): RouteModule =>
  (app, kit) => {
    const tenantOf = (auth: { tenantId: string } | null): string => {
      if (!auth) throw unauthenticated();
      return auth.tenantId;
    };

    kit.define(app, 'getBookingActivation', async (request) => {
      const body: JsonResponse<'getBookingActivation', 200> = await getActivation(deps, tenantOf(request.auth));
      return body;
    });

    kit.define(app, 'updateBookingActivation', async (request) => {
      const body: JsonResponse<'updateBookingActivation', 200> = await updateActivation(deps, tenantOf(request.auth), request.body);
      return body;
    });

    // Todo lo demás de la agenda exige que el negocio venda servicios (403 `services_not_enabled`).
    const define: typeof kit.define = (instance, id, handler) =>
      kit.define(instance, id, async (request, reply) => {
        await requireServices(deps, tenantOf(request.auth));
        return handler(request, reply);
      });

    define(app, 'getBookingSettings', async (request) => {
      const body: JsonResponse<'getBookingSettings', 200> = await getSettings(deps, tenantOf(request.auth));
      return body;
    });

    define(app, 'updateBookingSettings', async (request) => {
      const body: JsonResponse<'updateBookingSettings', 200> = await updateSettings(deps, tenantOf(request.auth), request.body);
      return body;
    });

    define(app, 'listBookableServices', async (request) => {
      const body: JsonResponse<'listBookableServices', 200> = await listServices(deps, tenantOf(request.auth), servicesQuery.parse(request.query));
      return body;
    });

    define(app, 'updateBookableService', async (request) => {
      const { productId } = productParams.parse(request.params);
      const body: JsonResponse<'updateBookableService', 200> = await updateService(deps, tenantOf(request.auth), productId, request.body);
      return body;
    });

    define(app, 'listBookings', async (request) => {
      const body: JsonResponse<'listBookings', 200> = await listBookings(deps, tenantOf(request.auth), bookingsQuery.parse(request.query));
      return body;
    });

    define(app, 'createBooking', async (request, reply) => {
      const body: JsonResponse<'createBooking', 201> = await createPanelBooking(deps, tenantOf(request.auth), idempotencyKey(request.headers), request.body);
      return reply.code(201).send(body);
    });

    define(app, 'getBookingAvailability', async (request) => {
      const { productId, ...input } = availabilityQuery.parse(request.query);
      const body: JsonResponse<'getBookingAvailability', 200> = await getPanelAvailability(deps, tenantOf(request.auth), productId, input);
      return body;
    });

    define(app, 'listBookingProfessionals', async (request) => {
      const { isActive } = professionalsQuery.parse(request.query);
      const body: JsonResponse<'listBookingProfessionals', 200> = await listProfessionals(deps, tenantOf(request.auth), isActive);
      return body;
    });

    define(app, 'createBookingProfessional', async (request, reply) => {
      const body: JsonResponse<'createBookingProfessional', 201> = await saveProfessional(deps, tenantOf(request.auth), null, request.body);
      return reply.code(201).send(body);
    });

    define(app, 'updateBookingProfessional', async (request) => {
      const params = idParams.parse(request.params);
      const body: JsonResponse<'updateBookingProfessional', 200> = await saveProfessional(deps, tenantOf(request.auth), params.id, request.body);
      return body;
    });

    define(app, 'cancelBookingSeries', async (request) => {
      const { seriesId } = seriesParams.parse(request.params);
      const body: JsonResponse<'cancelBookingSeries', 200> = await cancelSeries(deps, tenantOf(request.auth), seriesId, request.body);
      return body;
    });

    define(app, 'listWaitlistEntries', async (request) => {
      const body: JsonResponse<'listWaitlistEntries', 200> = await listWaitlist(deps, tenantOf(request.auth), waitlistQuery.parse(request.query));
      return body;
    });

    define(app, 'updateWaitlistEntryStatus', async (request) => {
      const params = idParams.parse(request.params);
      const body: JsonResponse<'updateWaitlistEntryStatus', 200> = await removeFromWaitlist(deps, tenantOf(request.auth), params.id);
      return body;
    });

    define(app, 'getBooking', async (request) => {
      const params = idParams.parse(request.params);
      const body: JsonResponse<'getBooking', 200> = await getBooking(deps, tenantOf(request.auth), params.id);
      return body;
    });

    define(app, 'updateBookingStatus', async (request) => {
      const params = idParams.parse(request.params);
      const body: JsonResponse<'updateBookingStatus', 200> = await updateStatus(deps, tenantOf(request.auth), params.id, request.body);
      return body;
    });

    define(app, 'rescheduleBooking', async (request) => {
      const params = idParams.parse(request.params);
      const body: JsonResponse<'rescheduleBooking', 200> = await reschedulePanelBooking(deps, tenantOf(request.auth), params.id, request.body);
      return body;
    });
  };
