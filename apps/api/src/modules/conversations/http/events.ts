import type { RouteModule } from '../../../http/contract/routeKit.js';
import { unauthenticated } from '../../../shared/errors.js';
import type { EventBus, StoredEvent } from '../infrastructure/eventBus.js';

/** PROPUESTA (ajustable): un latido cada 25 s mantiene viva la conexión detrás de proxies que cortan las inactivas. */
export const HEARTBEAT_MS = 25_000;
/** PROPUESTA (ajustable): la conexión se renueva cada 15 minutos; quien perdió el acceso deja de recibir avisos. */
export const MAX_STREAM_MS = 15 * 60_000;

const frame = (event: StoredEvent): string => `id: ${event.id}\nevent: ${event.type}\ndata: ${JSON.stringify(event.data)}\n\n`;

const lastEventId = (header: unknown): number => {
  const value = Number(Array.isArray(header) ? header[0] : header);
  return Number.isInteger(value) && value >= 0 ? value : 0;
};

/**
 * `GET /events`: canal SSE del panel. Solo entrega eventos del negocio de la sesión (sale del token) y reanuda con
 * `Last-Event-ID`. Los eventos llevan identificadores, no datos personales: el panel pide el detalle por la API normal.
 */
export const createPanelEventsRoutes =
  (bus: EventBus, heartbeatMs: number = HEARTBEAT_MS, maxStreamMs: number = MAX_STREAM_MS): RouteModule =>
  (app, kit) => {
    const streams = new Set<() => void>();
    // Sin esto el cierre del servidor espera a conexiones que nunca terminan.
    app.addHook('preClose', async () => {
      for (const end of [...streams]) end();
    });

    kit.define(app, 'listenPanelEvents', async (request, reply) => {
      if (!request.auth) throw unauthenticated();
      const { tenantId } = request.auth;
      const inherited = reply.getHeaders();
      reply.hijack();
      const raw = reply.raw;
      // Al tomar el control de la respuesta, los hooks de salida (CORS) ya no corren: se conservan los encabezados puestos.
      for (const [name, value] of Object.entries(inherited)) {
        if (value !== undefined) raw.setHeader(name, value);
      }
      raw.writeHead(200, {
        'content-type': 'text/event-stream; charset=utf-8',
        'cache-control': 'no-cache, no-transform',
        connection: 'keep-alive',
        // Sin esto, un proxy nginx guarda la respuesta y el panel no ve nada hasta que se llena el búfer.
        'x-accel-buffering': 'no',
        'x-request-id': request.id,
      });
      raw.write(': conectado\n\n');
      for (const event of bus.since(tenantId, lastEventId(request.headers['last-event-id']))) raw.write(frame(event));

      const unsubscribe = bus.subscribe(tenantId, (event) => {
        raw.write(frame(event));
      });
      const beat = setInterval(() => raw.write(': latido\n\n'), heartbeatMs);
      const close = (): void => {
        clearInterval(beat);
        clearTimeout(expiry);
        unsubscribe();
        streams.delete(end);
      };
      const end = (): void => {
        close();
        raw.end();
      };
      const expiry = setTimeout(end, maxStreamMs);
      streams.add(end);
      raw.on('close', close);
      request.raw.on('close', close);
      return reply;
    });
  };
