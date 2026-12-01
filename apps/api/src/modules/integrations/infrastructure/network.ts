import { lookup } from 'node:dns/promises';
import { WEBHOOK_TIMEOUT_MS } from '../domain/rules.js';
import type { HttpClient } from '../../../shared/http/httpClient.js';
import type { HostResolver, WebhookTransport } from '../application/ports.js';

/** Resuelve el nombre con el DNS del sistema (A y AAAA): se necesitan TODAS las direcciones para comprobar que ninguna sea privada. */
export const createDnsResolver = (): HostResolver => ({
  addresses: async (host) => (await lookup(host, { all: true, verbatim: true })).map((entry) => entry.address),
});

/**
 * Envío al webhook del negocio por el cliente HTTP único: sin seguir redirecciones (no se puede saltar a una dirección interna), con tiempo
 * límite y un reintento (cada evento lleva su id, el receptor puede ignorar repetidos). El cuerpo y la firma nunca se registran.
 */
export const createWebhookTransport = (http: HttpClient): WebhookTransport => ({
  post: async (url, headers, body) => {
    const response = await http.request({ method: 'POST', url, headers, body, timeoutMs: WEBHOOK_TIMEOUT_MS, retries: 1, idempotent: true, maxBytes: 64 * 1024 });
    return { status: response.status };
  },
});
