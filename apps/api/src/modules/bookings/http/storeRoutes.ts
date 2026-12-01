import type { FastifyReply } from 'fastify';
import { z } from 'zod';
import type { JsonResponse, RouteModule } from '../../../http/contract/routeKit.js';
import type { BookingDeps } from '../application/ports.js';
import {
  acceptOffer,
  cancelStoreBooking,
  cancelStoreWaitlist,
  createStoreBooking,
  getStoreAvailability,
  getStoreBooking,
  getStoreQuote,
  getStoreWaitlist,
  joinWaitlist,
  openAccessSession,
  rescheduleStoreBooking,
} from '../application/storeUseCases.js';

const id = z.string().min(1).max(200);
const idParams = z.object({ id });
const slugParams = z.object({ slug: id });
const availabilityQuery = z.object({
  from: z.string(),
  to: z.string(),
  participants: z.coerce.number().int().min(1).default(1),
  professionalId: id.optional(),
  includeFull: z.preprocess((value) => (value === 'true' ? true : value === 'false' ? false : value), z.boolean()).default(false),
});
const quoteQuery = z.object({ participants: z.coerce.number().int().min(1).default(1) });

type Kind = 'booking' | 'waitlist';
const cookieName = (kind: Kind, recordId: string): string => `${kind}_${recordId}`;

const idempotencyKey = (headers: Record<string, unknown>): string | undefined => {
  const value = headers['idempotency-key'];
  return typeof value === 'string' ? value : undefined;
};

/**
 * Reservas de la tienda pública (sin sesión). El negocio sale del host; consultar o cambiar una reserva exige la sesión
 * corta en cookie `httpOnly` que sale de su token de acceso.
 */
export const createBookingStoreRoutes =
  (deps: BookingDeps, options: { cookieSecure: boolean }): RouteModule =>
  (app, kit) => {
    const grant = (reply: FastifyReply, kind: Kind, recordId: string, session: { value: string; expiresAt: Date }): void => {
      reply.setCookie(cookieName(kind, recordId), session.value, {
        httpOnly: true,
        secure: options.cookieSecure,
        sameSite: 'lax',
        path: `${kit.prefix}/store/${kind === 'booking' ? 'bookings' : 'waitlist'}`,
        expires: session.expiresAt,
      });
    };

    kit.define(app, 'getServiceAvailability', async (request) => {
      const { slug } = slugParams.parse(request.params);
      const body: JsonResponse<'getServiceAvailability', 200> = await getStoreAvailability(
        deps,
        request.host,
        request.ip,
        slug,
        availabilityQuery.parse(request.query),
      );
      return body;
    });

    kit.define(app, 'getServiceBookingQuote', async (request) => {
      const { slug } = slugParams.parse(request.params);
      const { participants } = quoteQuery.parse(request.query);
      const body: JsonResponse<'getServiceBookingQuote', 200> = await getStoreQuote(deps, request.host, slug, participants);
      return body;
    });

    kit.define(app, 'createStoreBooking', async (request, reply) => {
      const result = await createStoreBooking(deps, request.host, request.ip, idempotencyKey(request.headers), request.body);
      const body: JsonResponse<'createStoreBooking', 201> = result.body;
      return reply.code(result.status).send(body);
    });

    kit.define(app, 'createBookingAccessSession', async (request, reply) => {
      const params = idParams.parse(request.params);
      const session = await openAccessSession(deps, request.host, request.ip, 'booking', params.id, request.body.bookingAccessToken);
      grant(reply, 'booking', params.id, session);
      const body: JsonResponse<'createBookingAccessSession', 200> = { message: 'Sesión de consulta de reserva autorizada.' };
      return body;
    });

    kit.define(app, 'getStoreBooking', async (request) => {
      const params = idParams.parse(request.params);
      const body: JsonResponse<'getStoreBooking', 200> = await getStoreBooking(deps, request.host, params.id, request.cookies[cookieName('booking', params.id)]);
      return body;
    });

    kit.define(app, 'cancelStoreBooking', async (request) => {
      const params = idParams.parse(request.params);
      const body: JsonResponse<'cancelStoreBooking', 200> = await cancelStoreBooking(
        deps,
        request.host,
        params.id,
        request.cookies[cookieName('booking', params.id)],
        request.body ?? {},
      );
      return body;
    });

    kit.define(app, 'rescheduleStoreBooking', async (request) => {
      const params = idParams.parse(request.params);
      const body: JsonResponse<'rescheduleStoreBooking', 200> = await rescheduleStoreBooking(
        deps,
        request.host,
        params.id,
        request.cookies[cookieName('booking', params.id)],
        request.body,
      );
      return body;
    });

    kit.define(app, 'joinServiceWaitlist', async (request, reply) => {
      const { slug } = slugParams.parse(request.params);
      const result = await joinWaitlist(deps, request.host, request.ip, slug, idempotencyKey(request.headers), request.body);
      const body: JsonResponse<'joinServiceWaitlist', 201> = result.body;
      return reply.code(result.status).send(body);
    });

    kit.define(app, 'createWaitlistAccessSession', async (request, reply) => {
      const params = idParams.parse(request.params);
      const session = await openAccessSession(deps, request.host, request.ip, 'waitlist', params.id, request.body.waitlistAccessToken);
      grant(reply, 'waitlist', params.id, session);
      const body: JsonResponse<'createWaitlistAccessSession', 200> = { message: 'Sesión de consulta de la lista de espera autorizada.' };
      return body;
    });

    kit.define(app, 'getStoreWaitlistEntry', async (request) => {
      const params = idParams.parse(request.params);
      const body: JsonResponse<'getStoreWaitlistEntry', 200> = await getStoreWaitlist(deps, request.host, params.id, request.cookies[cookieName('waitlist', params.id)]);
      return body;
    });

    kit.define(app, 'acceptWaitlistOffer', async (request, reply) => {
      const params = idParams.parse(request.params);
      const result = await acceptOffer(
        deps,
        request.host,
        params.id,
        request.cookies[cookieName('waitlist', params.id)],
        idempotencyKey(request.headers),
      );
      // La reserva creada se abre con su propia sesión; la página la canjea con el token que va en la respuesta.
      const body: JsonResponse<'acceptWaitlistOffer', 201> = result.body;
      return reply.code(result.status).send(body);
    });

    kit.define(app, 'cancelStoreWaitlistEntry', async (request) => {
      const params = idParams.parse(request.params);
      const body: JsonResponse<'cancelStoreWaitlistEntry', 200> = await cancelStoreWaitlist(
        deps,
        request.host,
        params.id,
        request.cookies[cookieName('waitlist', params.id)],
      );
      return body;
    });
  };
