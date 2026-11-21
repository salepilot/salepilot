import { AppError, paymentProviderError } from '../../../shared/errors.js';
import type { FieldCipher } from '../../../shared/crypto/fieldCipher.js';
import { UpstreamError } from '../../../shared/http/httpClient.js';
import type { ProviderRecord } from '../domain/types.js';
import type { AttemptStore, Clock, IncidentStore, PayableOrders, ProviderStore, RefundLimiter, RefundStore, StoreBridge, WebhookLimiter, WompiGateway, WriteGate } from './ports.js';

export interface PaymentDeps {
  providers: ProviderStore;
  attempts: AttemptStore;
  incidents: IncidentStore;
  refunds: RefundStore;
  refundLimiter: RefundLimiter;
  webhookLimiter: WebhookLimiter;
  wompi: WompiGateway;
  orders: PayableOrders;
  store: StoreBridge;
  cipher: FieldCipher;
  gate: WriteGate;
  clock: Clock;
  /** Base del Web Checkout de Wompi (`WOMPI_CHECKOUT_URL`). */
  checkoutBaseUrl: string;
  /**
   * Antes de marcar `paid` o `refunded` se consulta la transacción directamente en la pasarela y debe coincidir con el evento.
   * Solo se apaga si la consulta de Wompi resultara incompatible al validar con una cuenta real.
   */
  confirmTransactions: boolean;
}


export type SettingsView = Awaited<ReturnType<StoreBridge['settings']>>;

export const FIELD = {
  privateKey: 'wompi.privateKey',
  eventsSecret: 'wompi.eventsSecret',
  integritySecret: 'wompi.integritySecret',
} as const;

export const connectedWompi = async (deps: PaymentDeps, tenantId: string): Promise<ProviderRecord | null> => {
  const record = await deps.providers.find(tenantId, 'wompi');
  return record && record.status === 'connected' ? record : null;
};

/**
 * Descifra un secreto. Sin llave de cifrado configurada (503) el error sale tal cual: no es culpa de las llaves de la persona.
 * Cualquier otro fallo (valor alterado, llave maestra cambiada) significa que lo guardado ya no se puede leer.
 */
export const unseal = (deps: PaymentDeps, tenantId: string, field: keyof typeof FIELD, sealed: string): string | null => {
  try {
    return deps.cipher.decrypt({ tenantId, field: FIELD[field] }, sealed);
  } catch (error) {
    if (error instanceof AppError) throw error;
    return null;
  }
};

export const askWompi = async (deps: PaymentDeps, record: Pick<ProviderRecord, 'mode' | 'publicKey'>): Promise<'valid' | 'rejected'> => {
  try {
    return await deps.wompi.checkMerchant(record.mode, record.publicKey);
  } catch (error) {
    if (error instanceof UpstreamError) throw paymentProviderError();
    throw error;
  }
};
