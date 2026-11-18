import { UpstreamError, type HttpClient } from '../../../shared/http/httpClient.js';
import { z } from 'zod';
import type { WompiGateway } from '../application/ports.js';

export interface WompiGatewayOptions {
  sandboxApiUrl: string;
  liveApiUrl: string;
  http: HttpClient;
}

const transactionResponse = z.object({
  data: z.object({ status: z.string(), reference: z.string(), amount_in_cents: z.number().int(), currency: z.string() }),
});

const trimSlash = (url: string): string => url.replace(/\/+$/, '');

/**
 * Wompi por el cliente HTTP común. Implementada, sin validar contra el proveedor.
 * `GET /merchants/{llave pública}` es público: Wompi lo usa para obtener el comercio y su token de aceptación; una llave que
 * no reconoce responde 4xx. Las llaves de modo `test` van al sandbox y las de `live` a producción. Los secretos nunca viajan.
 */
export const createWompiGateway = (options: WompiGatewayOptions): WompiGateway => {
  const baseOf = (mode: 'test' | 'live'): string => trimSlash(mode === 'live' ? options.liveApiUrl : options.sandboxApiUrl);

  return {
  checkMerchant: async (mode, publicKey) => {
    const base = baseOf(mode);
    const response = await options.http.request({ method: 'GET', url: `${base}/merchants/${encodeURIComponent(publicKey)}` });
    if (response.ok) return 'valid';
    // 429 y 5xx no dicen nada de la llave: se tratan como fallo del proveedor y no como llave rechazada.
    if (response.status === 429 || response.status >= 500) throw new UpstreamError('Wompi', 'status', response.status);
    return 'rejected';
  },

  // `GET /transactions/{id}` es público en Wompi (sin llave). Se usa para no creer solo en el evento: el estado, la referencia y
  // el monto que cuentan son los que la pasarela confirma al consultarla.
  fetchTransaction: async (mode, transactionId) => {
    const response = await options.http.request({ method: 'GET', url: `${baseOf(mode)}/transactions/${encodeURIComponent(transactionId)}` });
    if (response.status === 429 || response.status >= 500) throw new UpstreamError('Wompi', 'status', response.status);
    if (!response.ok) return null;
    const parsed = transactionResponse.safeParse(response.json());
    if (!parsed.success) throw new UpstreamError('Wompi', 'invalid_response', response.status);
    const { status, reference, amount_in_cents, currency } = parsed.data.data;
    return { status, reference, amountCents: amount_in_cents, currency };
  },

  // `POST /transactions/{id}/void` con la llave privada del negocio. Un POST no se reintenta: repetirlo podría anular dos veces.
  voidTransaction: async (mode, privateKey, transactionId, amountCents) => {
    const response = await options.http.request({
      method: 'POST',
      url: `${baseOf(mode)}/transactions/${encodeURIComponent(transactionId)}/void`,
      headers: { authorization: `Bearer ${privateKey}`, 'content-type': 'application/json' },
      body: JSON.stringify({ amount_in_cents: amountCents }),
    });
    if (response.status === 429 || response.status >= 500) throw new UpstreamError('Wompi', 'status', response.status);
    return response.ok ? 'accepted' : 'rejected';
  },
  };
};
