import { z } from 'zod';
import { UpstreamError, type HttpClient } from '../http/httpClient.js';

/** Transacción tal como la informa Wompi al consultarla directamente. */
export interface RemoteTransaction {
  status: string;
  reference: string;
  amountCents: number;
  currency: string;
}

const transactionResponse = z.object({
  data: z.object({ status: z.string(), reference: z.string(), amount_in_cents: z.number().int(), currency: z.string() }),
});

export const trimSlash = (url: string): string => url.replace(/\/+$/, '');

/**
 * `GET /transactions/{id}` es público en Wompi (sin llave). Se usa para no creer solo en el evento: el estado, la referencia y el
 * monto que cuentan son los que la pasarela confirma al consultarla. `null` si no la conoce. Lanza `UpstreamError` por red,
 * tiempo, 429 o 5xx, o si la respuesta no tiene la forma esperada.
 */
export const fetchWompiTransaction = async (http: HttpClient, apiUrl: string, transactionId: string): Promise<RemoteTransaction | null> => {
  const response = await http.request({ method: 'GET', url: `${trimSlash(apiUrl)}/transactions/${encodeURIComponent(transactionId)}` });
  if (response.status === 429 || response.status >= 500) throw new UpstreamError('Wompi', 'status', response.status);
  if (!response.ok) return null;
  const parsed = transactionResponse.safeParse(response.json());
  if (!parsed.success) throw new UpstreamError('Wompi', 'invalid_response', response.status);
  const { status, reference, amount_in_cents, currency } = parsed.data.data;
  return { status, reference, amountCents: amount_in_cents, currency };
};
