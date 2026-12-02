import type { components } from '@salepilot/contract';
import { newId } from '../../../shared/ids.js';
import {
  forbidden,
  storeNotReady,
  validationFailed,
  versionConflict,
  notFound,
} from '../../../shared/errors.js';
import {
  DEFAULT_APPEARANCE,
  DEFAULT_MANUAL_PAYMENTS,
  DEFAULT_PURCHASE_RULES,
  EMPTY_LEGAL_DATA,
  EMPTY_POLICIES,
} from '../domain/defaults.js';
import type { ExtensionDefinition } from '../domain/extensions.js';
import {
  STORE_LIMITS,
  evaluateReadiness,
  hasPaymentMethod,
  isReservedSlug,
  slugifyStoreName,
  validateDeliveryOptions,
  validateManualPayments,
  validatePurchaseRules,
  validateSettingsChange,
} from '../domain/rules.js';
import type {
  StoreDeliveryOption,
  StoreDeliveryOptionInput,
  StoreManualPayments,
  StorePolicies,
  StorePurchaseRules,
  StoreSettingsChange,
  StoreSettingsRecord,
} from '../domain/types.js';
import type {
  AppearanceStore,
  BookingDirectory,
  Clock,
  PaymentProviderDirectory,
  PolicyVersionStore,
  PeopleDirectory,
  StoreFiles,
  StorefrontCatalog,
  StoreSettingsStore,
  TenantDirectory,
  WriteGate,
} from './ports.js';
import { recordPolicyVersion } from './policyUseCases.js';

export interface StoreDeps {
  settings: StoreSettingsStore;
  catalog: StorefrontCatalog;
  appearance: AppearanceStore;
  policyVersions: PolicyVersionStore;
  /** Agenda: qué productos se reservan y con qué reglas (la implementa el módulo de reservas vía `compose.ts`). */
  bookings: BookingDirectory;
  /** Extensiones que SalePilot registró y revisó. */
  extensions: readonly ExtensionDefinition[];
  files: StoreFiles;
  people: PeopleDirectory;
  payments: PaymentProviderDirectory;
  tenants: TenantDirectory;
  gate: WriteGate;
  clock: Clock;
  /** Dirección pública de la tienda de un slug (por ejemplo, `https://{slug}.salepilot.co`). */
  publicUrlOf(slug: string): string;
  /** Dirección pública de este API: la usan los webhooks de las pasarelas. */
  apiPublicUrl: string;
  /** Dominios bajo los que viven las tiendas (`salepilot.co`, `localhost`): el subdominio es el slug. */
  storeDomains: readonly string[];
  /** Plantillas que la plataforma tiene encendidas (banderas del Control Plane). Sin este puerto todas se permiten. */
  templates?: { allowed(tenantId: string, templateId: string): Promise<boolean> };
}

export type StoreSettingsView = components['schemas']['StoreSettings'];
export type StorePaymentSettingsView = components['schemas']['StorePaymentSettings'];

const initialRecord = (tenantId: string, slug: string, now: Date): StoreSettingsRecord => ({
  tenantId,
  slug,
  status: 'draft',
  suspendedReason: null,
  version: 1,
  legalData: EMPTY_LEGAL_DATA,
  policies: EMPTY_POLICIES,
  policiesVersion: 1,
  policiesUpdatedAt: null,
  pqrChannelUrl: '',
  termsUrl: '',
  privacyUrl: '',
  assistant: { enabled: false, displayName: null, welcomeMessage: null, chatStyle: 'classic', avatarUrl: null },
  legalReviewedDate: null,
  appearance: DEFAULT_APPEARANCE,
  publishedAppearance: DEFAULT_APPEARANCE,
  publishedAppearanceVersionId: null,
  rutFile: null,
  purchaseRules: DEFAULT_PURCHASE_RULES,
  manualPayments: DEFAULT_MANUAL_PAYMENTS,
  deliveryOptions: [],
  enabledExtensions: [],
  createdAt: now,
  updatedAt: now,
});

/** El slug inicial sale del nombre del negocio; si está ocupado o reservado se le agrega un sufijo corto. */
const candidateSlug = (base: string, attempt: number): string => {
  const root = isReservedSlug(base) ? `${base}-tienda` : base;
  return attempt === 0 ? root : `${root.slice(0, 33)}-${newId('s').slice(-4).toLowerCase()}`;
};

/**
 * Configuración de la tienda del negocio; la crea la primera vez (borrador, sin textos legales). Crear dos a la vez
 * es seguro: el índice único por negocio deja una sola y la otra petición la lee.
 */
export const ensureSettings = async (deps: StoreDeps, tenantId: string): Promise<StoreSettingsRecord> => {
  const existing = await deps.settings.findByTenant(tenantId);
  if (existing) return existing;

  const base = slugifyStoreName((await deps.tenants.nameOf(tenantId)) ?? '');
  for (let attempt = 0; attempt < STORE_LIMITS.slugAttempts; attempt += 1) {
    const record = initialRecord(tenantId, candidateSlug(base, attempt), deps.clock.now());
    const result = await deps.settings.insert(record);
    if (result === 'created') return record;
    if (result === 'exists') break;
  }
  const created = await deps.settings.findByTenant(tenantId);
  if (!created) throw new Error('No se pudo crear la configuración de la tienda.');
  return created;
};

/** Una pasarela solo cuenta como método de pago si está conectada: con llaves rechazadas no se puede cobrar. */
const hasConnectedGateway = async (deps: StoreDeps, tenantId: string): Promise<boolean> =>
  (await deps.payments.list(tenantId)).some((provider) => provider.status === 'connected');

export const toView = async (deps: StoreDeps, record: StoreSettingsRecord): Promise<StoreSettingsView> => {
  const items = evaluateReadiness({
    legalData: record.legalData,
    legalReviewedDate: record.legalReviewedDate,
    policies: record.policies,
    manualPayments: record.manualPayments,
    hasConnectedGateway: await hasConnectedGateway(deps, record.tenantId),
    deliveryOptions: record.deliveryOptions,
    hasVisibleProduct: await deps.catalog.hasVisibleProduct(record.tenantId),
  });
  return {
    appearance: record.appearance,
    publishedAppearance: record.publishedAppearance,
    status: record.status,
    suspendedReason: record.suspendedReason,
    slug: record.slug,
    publicUrl: deps.publicUrlOf(record.slug),
    version: record.version,
    legalData: record.legalData,
    policies: record.policies,
    policiesVersion: record.policiesVersion,
    policiesUpdatedAt: record.policiesUpdatedAt ? record.policiesUpdatedAt.toISOString() : null,
    pqrChannelUrl: record.pqrChannelUrl,
    termsUrl: record.termsUrl,
    privacyUrl: record.privacyUrl,
    assistantEnabled: record.assistant.enabled,
    assistantDisplayName: record.assistant.displayName,
    assistantWelcomeMessage: record.assistant.welcomeMessage,
    assistantChatStyle: record.assistant.chatStyle,
    assistantAvatarUrl: record.assistant.avatarUrl,
    legalReviewedDate: record.legalReviewedDate,
    readiness: { isReady: items.every((item) => item.isMet), items },
  };
};

/** Dirección estable y autenticada de la copia del RUT; la lectura redirige a una dirección temporal del almacenamiento. */
export const rutDownloadUrl = (deps: StoreDeps): string => `${deps.apiPublicUrl.replace(/\/+$/, '')}/api/v1/store-settings/rut`;

export const getSettings = async (deps: StoreDeps, tenantId: string): Promise<StoreSettingsView> =>
  toView(deps, await ensureSettings(deps, tenantId));

const policyTexts = (policies: StorePolicies): string[] => [
  policies.terms,
  policies.privacy,
  policies.shipping,
  policies.returns,
  policies.warranty,
  policies.rightOfWithdrawal,
  policies.paymentReversal,
  policies.pqr,
];

export const updateSettings = async (
  deps: StoreDeps,
  tenantId: string,
  change: StoreSettingsChange,
  userId: string,
): Promise<StoreSettingsView> => {
  await deps.gate.requireWritable(tenantId);
  const problems = validateSettingsChange(change);
  const current = await ensureSettings(deps, tenantId);
  // El enlace al RUT solo puede ser el de la copia que subió este negocio (o vacío): nunca una dirección ajena.
  const rutUrl = change.legalData.rutFileUrl;
  if (rutUrl !== undefined && rutUrl !== '' && (current.rutFile === null || rutUrl !== rutDownloadUrl(deps))) {
    problems.push({ field: 'legalData.rutFileUrl', error: 'Sube la copia del RUT desde el panel.' });
  }
  if (problems.length > 0) throw validationFailed(problems);

  const published = policyTexts(current.policies);
  const policiesDiffer = policyTexts(change.policies).some((text, index) => text !== published[index]);
  // Un formulario cargado antes de que alguien publicara un documento no puede devolver el texto anterior.
  if (policiesDiffer && change.policiesVersion !== undefined && change.policiesVersion !== current.policiesVersion) {
    throw versionConflict();
  }
  if (policiesDiffer) await recordPolicyVersion(deps, current, null);

  const result = await deps.settings.applyChange(tenantId, change, deps.clock.now());
  if (result === 'conflict') throw versionConflict();
  if (result === 'missing') throw notFound();
  if (policiesDiffer) await recordPolicyVersion(deps, result, userId);
  return toView(deps, result);
};

/** Publica solo si cumple todos los requisitos (422 `store_not_ready` con `details.missing`). */
export const publishStore = async (deps: StoreDeps, tenantId: string): Promise<StoreSettingsView> => {
  await deps.gate.requireWritable(tenantId);
  const record = await ensureSettings(deps, tenantId);
  const view = await toView(deps, record);
  const missing = view.readiness.items.filter((item) => !item.isMet).map((item) => item.key);
  if (missing.length > 0) throw storeNotReady(missing);
  // Una tienda suspendida no se reactiva sola: la decide quien la suspendió.
  if (record.status === 'suspended') throw forbidden();

  const published = await deps.settings.setStatus(tenantId, 'published', deps.clock.now());
  if (published === 'missing') throw notFound();
  return toView(deps, published);
};

export const unpublishStore = async (deps: StoreDeps, tenantId: string): Promise<StoreSettingsView> => {
  await deps.gate.requireWritable(tenantId);
  await ensureSettings(deps, tenantId);
  const draft = await deps.settings.setStatus(tenantId, 'draft', deps.clock.now());
  if (draft === 'missing') throw notFound();
  return toView(deps, draft);
};

export const getPurchaseRules = async (deps: StoreDeps, tenantId: string): Promise<StorePurchaseRules> =>
  (await ensureSettings(deps, tenantId)).purchaseRules;

export const updatePurchaseRules = async (
  deps: StoreDeps,
  tenantId: string,
  rules: StorePurchaseRules,
): Promise<StorePurchaseRules> => {
  await deps.gate.requireWritable(tenantId);
  const problems = validatePurchaseRules(rules);
  if (problems.length > 0) throw validationFailed(problems);

  await ensureSettings(deps, tenantId);
  const saved = await deps.settings.setPurchaseRules(
    tenantId,
    { freeShippingFromCop: rules.freeShippingFromCop, minimumOrderCop: rules.minimumOrderCop },
    deps.clock.now(),
  );
  if (saved === 'missing') throw notFound();
  return saved.purchaseRules;
};

export const getDeliveryOptions = async (deps: StoreDeps, tenantId: string): Promise<{ items: StoreDeliveryOption[] }> => ({
  items: (await ensureSettings(deps, tenantId)).deliveryOptions,
});

/**
 * Reemplaza la lista. Un `id` solo se conserva si ya era de esta tienda: un id desconocido se trata como una opción nueva
 * (el cliente no elige ids). Conservar el id mantiene vigentes los borradores de checkout que ya eligieron esa opción.
 */
export const updateDeliveryOptions = async (
  deps: StoreDeps,
  tenantId: string,
  input: { items: StoreDeliveryOptionInput[] },
): Promise<{ items: StoreDeliveryOption[] }> => {
  await deps.gate.requireWritable(tenantId);
  const problems = validateDeliveryOptions(input.items);
  if (problems.length > 0) throw validationFailed(problems);

  const current = await ensureSettings(deps, tenantId);
  const known = new Set(current.deliveryOptions.map((option) => option.id));
  const items: StoreDeliveryOption[] = input.items.map((option) => ({
    id: option.id !== undefined && known.has(option.id) ? option.id : newId('del'),
    name: option.name.trim(),
    costCop: option.costCop,
    estimatedDays: option.estimatedDays.trim(),
    isEnabled: option.isEnabled,
  }));
  const saved = await deps.settings.setDeliveryOptions(tenantId, items, deps.clock.now());
  if (saved === 'missing') throw notFound();
  return { items: saved.deliveryOptions };
};

/** Estado de las pasarelas (nunca llaves), métodos manuales y la dirección de eventos para pegar en el panel de la pasarela. */
const toPaymentSettings = async (deps: StoreDeps, record: StoreSettingsRecord): Promise<StorePaymentSettingsView> => ({
  providers: await deps.payments.list(record.tenantId),
  manualMethods: record.manualPayments,
  webhookUrl: `${deps.apiPublicUrl.replace(/\/+$/, '')}/webhooks/pagos/${record.tenantId}`,
});

export const getPaymentSettings = async (deps: StoreDeps, tenantId: string): Promise<StorePaymentSettingsView> =>
  toPaymentSettings(deps, await ensureSettings(deps, tenantId));

/**
 * Una tienda publicada necesita al menos un método de pago: si el negocio desconecta la pasarela, esta queda con llaves
 * rechazadas o se desactivan los métodos manuales y no queda ninguno, vuelve a borrador (`store_not_ready` al publicar de nuevo).
 */
export const revertIfNoPaymentMethod = async (deps: StoreDeps, tenantId: string): Promise<void> => {
  const record = await deps.settings.findByTenant(tenantId);
  if (!record || record.status !== 'published') return;
  if (hasPaymentMethod(record.manualPayments, await hasConnectedGateway(deps, tenantId))) return;
  await deps.settings.setStatus(tenantId, 'draft', deps.clock.now());
};

export const updateManualPayments = async (
  deps: StoreDeps,
  tenantId: string,
  payments: StoreManualPayments,
): Promise<StorePaymentSettingsView> => {
  await deps.gate.requireWritable(tenantId);
  const problems = validateManualPayments(payments);
  if (problems.length > 0) throw validationFailed(problems);

  await ensureSettings(deps, tenantId);
  const saved = await deps.settings.setManualPayments(
    tenantId,
    {
      bankTransfer: { ...payments.bankTransfer },
      cashOnDelivery: { ...payments.cashOnDelivery },
    },
    deps.clock.now(),
  );
  if (saved === 'missing') throw notFound();
  await revertIfNoPaymentMethod(deps, tenantId);
  return toPaymentSettings(deps, saved);
};
