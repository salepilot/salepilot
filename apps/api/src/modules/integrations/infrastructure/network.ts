import { lookup } from 'node:dns/promises';
import { request as httpRequest } from 'node:http';
import { request as httpsRequest } from 'node:https';
import { isIP } from 'node:net';
import { WEBHOOK_TIMEOUT_MS } from '../domain/rules.js';
import type { HttpClient } from '../../../shared/http/httpClient.js';
import type { HostResolver, WebhookTransport } from '../application/ports.js';

/** Resuelve el nombre con el DNS del sistema (A y AAAA): se necesitan TODAS las direcciones para comprobar que ninguna sea privada. */
export const createDnsResolver = (): HostResolver => ({
  addresses: async (host) => (await lookup(host, { all: true, verbatim: true })).map((entry) => entry.address),
});

const RESPONSE_DRAIN_BYTES = 64 * 1024;

/** Un intento de envío conectado a `address` (la ya comprobada como pública); el nombre del dominio solo viaja en `Host` y en el SNI. */
const postPinned = (url: string, headers: Readonly<Record<string, string>>, body: string, address: string): Promise<{ status: number }> =>
  new Promise((resolve, reject) => {
    const target = new URL(url);
    const secure = target.protocol === 'https:';
    if (!secure && target.protocol !== 'http:') {
      reject(new Error('unsupported_protocol'));
      return;
    }
    const family = isIP(address);
    if (family === 0) {
      reject(new Error('invalid_address'));
      return;
    }
    const send = secure ? httpsRequest : httpRequest;
    // Redirecciones: no se siguen (el cliente de Node no lo hace); la respuesta se devuelve tal cual.
    const req = send(
      {
        hostname: target.hostname,
        port: target.port === '' ? undefined : Number(target.port),
        path: `${target.pathname}${target.search}`,
        method: 'POST',
        headers: { ...headers, 'content-length': String(Buffer.byteLength(body)) },
        timeout: WEBHOOK_TIMEOUT_MS,
        // La conexión usa la dirección ya validada; no hay una segunda resolución que un DNS malicioso pueda cambiar.
        lookup: (_host, options, callback) => {
          if (options.all === true) callback(null, [{ address, family }]);
          else callback(null, address, family);
        },
        ...(secure ? { servername: isIP(target.hostname) === 0 ? target.hostname : undefined } : {}),
      },
      (response) => {
        let received = 0;
        response.on('data', (chunk: Buffer) => {
          received += chunk.length;
          if (received > RESPONSE_DRAIN_BYTES) response.destroy();
        });
        response.on('end', () => resolve({ status: response.statusCode ?? 0 }));
        response.on('close', () => resolve({ status: response.statusCode ?? 0 }));
        response.on('error', reject);
      },
    );
    req.on('timeout', () => req.destroy(new Error('timeout')));
    req.on('error', reject);
    req.end(body);
  });

/**
 * Envío al webhook del negocio: conectado a la dirección ya comprobada (sin resolver otra vez el nombre), sin seguir redirecciones (no se puede
 * saltar a una dirección interna), con tiempo límite y un reintento (cada evento lleva su id, el receptor puede ignorar repetidos). El cuerpo y
 * la firma nunca se registran. Con `http` (pruebas) se usa el cliente HTTP inyectado, que no fija la dirección.
 */
export const createWebhookTransport = (http?: HttpClient): WebhookTransport => ({
  post: async (url, headers, body, address) => {
    if (http) {
      const response = await http.request({ method: 'POST', url, headers, body, timeoutMs: WEBHOOK_TIMEOUT_MS, retries: 1, idempotent: true, maxBytes: 64 * 1024 });
      return { status: response.status };
    }
    try {
      return await postPinned(url, headers, body, address);
    } catch {
      return postPinned(url, headers, body, address);
    }
  },
});
