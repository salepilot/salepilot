import type { HttpClient } from '../../../shared/http/httpClient.js';
import { fetchWompiTransaction } from '../../../shared/wompi/transactions.js';
import type { BillingGateway } from '../application/billingService.js';

export interface WompiBillingOptions {
  /** Llaves de la cuenta de la plataforma; sin ellas la pasarela queda desconectada (`account: null`). */
  publicKey: string | undefined;
  integritySecret: string | undefined;
  eventsSecret: string | undefined;
  sandboxApiUrl: string;
  liveApiUrl: string;
  checkoutBaseUrl: string;
  http: HttpClient;
}

/**
 * Wompi de la cuenta de la PLATAFORMA (suscripciones). El modo sale del prefijo de la llave pública (`pub_test_` → sandbox,
 * `pub_prod_` → producción). Solo consulta transacciones (público en Wompi): ninguna llave privada viaja ni se guarda aquí.
 */
export const createWompiBilling = (options: WompiBillingOptions): BillingGateway => {
  const { publicKey, integritySecret, eventsSecret } = options;
  if (publicKey === undefined || integritySecret === undefined || eventsSecret === undefined) {
    return { account: null, fetchTransaction: async () => null };
  }
  const apiUrl = publicKey.startsWith('pub_prod_') ? options.liveApiUrl : options.sandboxApiUrl;
  return {
    account: { publicKey, integritySecret, eventsSecret, checkoutBaseUrl: options.checkoutBaseUrl },
    fetchTransaction: (transactionId) => fetchWompiTransaction(options.http, apiUrl, transactionId),
  };
};
