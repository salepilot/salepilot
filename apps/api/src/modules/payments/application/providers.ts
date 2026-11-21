import { AppError, invalidCredentials, notFound } from '../../../shared/errors.js';
import { PAYMENT_POLICY, checkWompiKeyShapes, keyHintOf } from '../domain/rules.js';
import type { PaymentProviderView, ProviderRecord, WompiSecrets } from '../domain/types.js';
import type { ProviderStore } from './ports.js';
import { FIELD, askWompi, unseal, type PaymentDeps, type SettingsView } from './deps.js';
import { closeTenantAttempts } from './attempts.js';

const NOT_CONNECTED = (provider: PaymentProviderView['provider']): PaymentProviderView => ({
  provider,
  status: 'not_connected',
  mode: null,
  keyHint: null,
  lastVerifiedAt: null,
});

const toProviderView = (record: ProviderRecord): PaymentProviderView => ({
  provider: 'wompi',
  status: record.status,
  mode: record.mode,
  keyHint: record.keyHint,
  lastVerifiedAt: record.lastVerifiedAt ? record.lastVerifiedAt.toISOString() : null,
});

/** Estado de cada pasarela del negocio, sin llaves. Mercado Pago aún no está implementado: siempre `not_connected`. */
export const listProviderViews = async (providers: ProviderStore, tenantId: string): Promise<PaymentProviderView[]> => {
  const wompi = await providers.find(tenantId, 'wompi');
  return [wompi ? toProviderView(wompi) : NOT_CONNECTED('wompi'), NOT_CONNECTED('mercadopago')];
};

/** Pasarela lista para cobrar. La usa el carrito para ofrecer `hosted_redirect`. */
export const hasConnectedGateway = async (providers: ProviderStore, tenantId: string): Promise<boolean> => {
  const record = await providers.find(tenantId, 'wompi');
  return record !== null && record.status === 'connected';
};
// ---------------------------------------------------------------------------
// Conectar, verificar y desconectar (panel, solo owner)
// ---------------------------------------------------------------------------

/**
 * Guarda las llaves de Wompi: primero lo que se sabe sin salir a la red (forma y modo), luego Wompi reconoce la llave pública
 * y por último se cifran por campo. Nada de esto se registra ni se devuelve.
 */
export const saveWompiCredentials = async (deps: PaymentDeps, tenantId: string, input: WompiSecrets): Promise<PaymentProviderView> => {
  await deps.gate.requireWritable(tenantId);
  const secrets: WompiSecrets = {
    publicKey: input.publicKey.trim(),
    privateKey: input.privateKey.trim(),
    eventsSecret: input.eventsSecret.trim(),
    integritySecret: input.integritySecret.trim(),
  };
  const { mode, problems } = checkWompiKeyShapes(secrets);
  if (mode === null || problems.length > 0) throw invalidCredentials(problems);

  if ((await askWompi(deps, { mode, publicKey: secrets.publicKey })) === 'rejected') {
    throw invalidCredentials([{ field: 'publicKey', error: 'Wompi no reconoce esta llave pública.' }]);
  }

  const now = deps.clock.now();
  const existing = await deps.providers.find(tenantId, 'wompi');
  const record: ProviderRecord = {
    tenantId,
    provider: 'wompi',
    status: 'connected',
    mode,
    keyHint: keyHintOf(secrets.publicKey),
    lastVerifiedAt: now,
    publicKey: secrets.publicKey,
    sealed: {
      privateKey: deps.cipher.encrypt({ tenantId, field: FIELD.privateKey }, secrets.privateKey),
      eventsSecret: deps.cipher.encrypt({ tenantId, field: FIELD.eventsSecret }, secrets.eventsSecret),
      integritySecret: deps.cipher.encrypt({ tenantId, field: FIELD.integritySecret }, secrets.integritySecret),
    },
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };
  await deps.providers.upsert(record);
  // Los enlaces ya entregados llevan la firma de las llaves anteriores: se cierran y se generan de nuevo al cobrar.
  if (existing) await closeTenantAttempts(deps, tenantId);
  return toProviderView(record);
};

/**
 * Vuelve a comprobar una pasarela guardada: que sus secretos se puedan leer y que Wompi siga reconociendo la llave pública.
 * `rejected` o secretos ilegibles la dejan en `invalid_credentials`; un fallo de red no cambia nada (se avisa con 502).
 */
const recheck = async (deps: PaymentDeps, record: ProviderRecord): Promise<ProviderRecord['status']> => {
  const readable = (['privateKey', 'eventsSecret', 'integritySecret'] as const).every(
    (field) => unseal(deps, record.tenantId, field, record.sealed[field]) !== null,
  );
  if (!readable) return 'invalid_credentials';
  return (await askWompi(deps, record)) === 'valid' ? 'connected' : 'invalid_credentials';
};

const applyStatus = async (deps: PaymentDeps, record: ProviderRecord, status: ProviderRecord['status']): Promise<ProviderRecord> => {
  const now = deps.clock.now();
  await deps.providers.setStatus(record.tenantId, 'wompi', status, now);
  // Una pasarela inválida no cuenta como método de pago: si era el único, la tienda publicada vuelve a borrador.
  if (status === 'invalid_credentials') await deps.store.revertIfNoPaymentMethod(record.tenantId);
  return { ...record, status, lastVerifiedAt: now };
};

export const verifyPaymentProvider = async (deps: PaymentDeps, tenantId: string, provider: PaymentProviderView['provider']): Promise<PaymentProviderView> => {
  await deps.gate.requireWritable(tenantId);
  const record = provider === 'wompi' ? await deps.providers.find(tenantId, 'wompi') : null;
  if (!record) throw notFound();
  return toProviderView(await applyStatus(deps, record, await recheck(deps, record)));
};

export const disconnectPaymentProvider = async (deps: PaymentDeps, tenantId: string, provider: PaymentProviderView['provider']): Promise<SettingsView> => {
  await deps.gate.requireWritable(tenantId);
  if (provider !== 'wompi' || !(await deps.providers.remove(tenantId, 'wompi'))) throw notFound();
  // Sin pasarela sus eventos darían 401: los cobros pendientes se cierran en lugar de quedar colgados hasta vencer.
  await closeTenantAttempts(deps, tenantId);
  await deps.store.revertIfNoPaymentMethod(tenantId);
  return deps.store.settings(tenantId);
};

/** Verificación diaria (PROPUESTA ajustable): marca `invalid_credentials` solo si Wompi las rechaza; un fallo de red no cambia nada. */
export const verifyConnectedProviders = async (deps: PaymentDeps): Promise<{ checked: number; invalidated: number; skipped: number }> => {
  const summary = { checked: 0, invalidated: 0, skipped: 0 };
  for (const record of await deps.providers.listConnectedOldestFirst(PAYMENT_POLICY.verifyBatch)) {
    try {
      const status = await recheck(deps, record);
      await applyStatus(deps, record, status);
      summary.checked += 1;
      if (status === 'invalid_credentials') summary.invalidated += 1;
    } catch (error) {
      if (!(error instanceof AppError)) throw error;
      summary.skipped += 1;
    }
  }
  return summary;
};
