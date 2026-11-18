import { UpstreamError, type HttpClient } from '../../../shared/http/httpClient.js';
import type { WompiGateway } from '../application/ports.js';

export interface WompiGatewayOptions {
  sandboxApiUrl: string;
  liveApiUrl: string;
  http: HttpClient;
}

const trimSlash = (url: string): string => url.replace(/\/+$/, '');

/**
 * Wompi por el cliente HTTP común. Implementada, sin validar contra el proveedor.
 * `GET /merchants/{llave pública}` es público: Wompi lo usa para obtener el comercio y su token de aceptación; una llave que
 * no reconoce responde 4xx. Las llaves de modo `test` van al sandbox y las de `live` a producción. Los secretos nunca viajan.
 */
export const createWompiGateway = (options: WompiGatewayOptions): WompiGateway => ({
  checkMerchant: async (mode, publicKey) => {
    const base = trimSlash(mode === 'live' ? options.liveApiUrl : options.sandboxApiUrl);
    const response = await options.http.request({ method: 'GET', url: `${base}/merchants/${encodeURIComponent(publicKey)}` });
    if (response.ok) return 'valid';
    // 429 y 5xx no dicen nada de la llave: se tratan como fallo del proveedor y no como llave rechazada.
    if (response.status === 429 || response.status >= 500) throw new UpstreamError('Wompi', 'status', response.status);
    return 'rejected';
  },
});
