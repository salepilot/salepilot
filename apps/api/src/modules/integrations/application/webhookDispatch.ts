import { newId } from '../../../shared/ids.js';
import { isPublicIp, signWebhookBody } from '../domain/rules.js';
import type { IntegrationRecord } from '../domain/types.js';
import type { HostResolver, IntegrationStore, WebhookTransport, Clock } from './ports.js';
import type { FieldCipher } from '../../../shared/crypto/fieldCipher.js';
import { secretField } from '../domain/rules.js';

export interface WebhookDeps {
  store: IntegrationStore;
  cipher: FieldCipher;
  resolver: HostResolver;
  transport: WebhookTransport;
  clock: Clock;
}

/** Evento del negocio que se envía a su webhook propio. `data` no lleva datos personales del cliente (solo identificadores y estados). */
export interface WebhookEvent {
  type: string;
  tenantId: string;
  data: Readonly<Record<string, unknown>>;
}

/** Entrega firmada a UN webhook. Devuelve si el negocio la aceptó (2xx). Nunca lanza: un fallo deja la conexión con error y no frena nada. */
const deliver = async (deps: WebhookDeps, record: IntegrationRecord, event: WebhookEvent): Promise<boolean> => {
  try {
    if (record.endpointUrl === null) return false;
    // El DNS pudo cambiar después de guardar la dirección: se vuelve a comprobar que solo apunte a direcciones públicas.
    const addresses = await deps.resolver.addresses(new URL(record.endpointUrl).hostname);
    if (addresses.length === 0 || !addresses.every(isPublicIp)) return false;
    const secret = deps.cipher.decrypt({ tenantId: record.tenantId, field: secretField(record.id, 'signingSecret') }, record.sealed['signingSecret'] ?? '');
    const now = deps.clock.now();
    const timestamp = String(Math.floor(now.getTime() / 1000));
    const eventId = newId('evt');
    const body = JSON.stringify({ id: eventId, type: event.type, occurredAt: now.toISOString(), data: event.data });
    const response = await deps.transport.post(
      record.endpointUrl,
      {
        'content-type': 'application/json',
        'x-salepilot-event': event.type,
        'x-salepilot-event-id': eventId,
        'x-salepilot-timestamp': timestamp,
        'x-salepilot-signature': signWebhookBody(secret, timestamp, body),
      },
      body,
      addresses[0] ?? '',
    );
    return response.status >= 200 && response.status < 300;
  } catch {
    return false;
  }
};

/**
 * Envía el evento a cada webhook propio conectado del negocio. Cada entrega marca su conexión: aceptada, `connected` con la fecha de
 * sincronización; no aceptada, `sync_error` con `provider_unavailable`. Un fallo nunca revierte el cambio que originó el evento.
 */
export const dispatchWebhookEvent = async (deps: WebhookDeps, event: WebhookEvent): Promise<number> => {
  const hooks = await deps.store.listConnected(event.tenantId, ['custom_webhook']);
  let accepted = 0;
  for (const hook of hooks) {
    const ok = await deliver(deps, hook, event);
    const now = deps.clock.now();
    if (ok) accepted += 1;
    await deps.store.update(event.tenantId, hook.id, ok ? { status: 'connected', lastErrorCode: null, lastSyncAt: now } : { status: 'sync_error', lastErrorCode: 'provider_unavailable' }, now);
  }
  return accepted;
};
