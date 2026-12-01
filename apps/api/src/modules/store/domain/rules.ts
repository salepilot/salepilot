import type { FieldError } from '../../../shared/errors.js';
import type {
  ReadinessKey,
  StoreDeliveryOption,
  StoreDeliveryOptionInput,
  StoreLegalData,
  StoreManualPayments,
  StorePolicies,
  StorePurchaseRules,
  StoreSettingsChange,
} from './types.js';

/**
 * PROPUESTA (ajustable): límites de la tienda. Los montos de las reglas de compra salen del contrato (0 a
 * 100.000.000 COP); el resto son valores razonables que se cambian aquí y no en el código que los usa.
 */
export const STORE_LIMITS = {
  maxMoneyCop: 100_000_000,
  /** Pocos negocios necesitan más de un par de intentos para encontrar un slug libre. */
  slugAttempts: 6,
  /** Productos del catálogo público por página. */
  pageSize: 24,
  maxPageSize: 60,
  /** Sugerencias de búsqueda. */
  suggestionsLimit: 6,
  /** Productos relacionados en la ficha. */
  relatedLimit: 4,
  /** A partir de esta existencia total o menos, la ficha avisa «pocas unidades». */
  lowStockThreshold: 5,
  /** Búsqueda: largo máximo del texto. */
  maxQueryLength: 100,
  /** Opciones de entrega que puede definir un negocio (contrato 0.4.6). */
  maxDeliveryOptions: 5,
} as const;

/** Subdominios que no pueden ser una tienda: los usa el producto. */
export const RESERVED_SLUGS: readonly string[] = [
  'app',
  'api',
  'www',
  'admin',
  'panel',
  'mail',
  'static',
  'cdn',
  'assets',
  'media',
  'status',
  'soporte',
  'ayuda',
];

/** PROPUESTA (ajustable): texto de entrega mientras el negocio no configure opciones de entrega (B12b). */
export const DEFAULT_ESTIMATED_DELIVERY = 'El plazo de entrega se confirma antes de pagar.';

const SLUG_MAX = 40;

/** Minúsculas, sin tildes, solo letras, números y guiones. Un nombre sin letras ni números da `tienda`. */
export const slugifyStoreName = (value: string): string => {
  const base = value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, SLUG_MAX)
    .replace(/-+$/g, '');
  return base.length > 0 ? base : 'tienda';
};

export const isReservedSlug = (slug: string): boolean => RESERVED_SLUGS.includes(slug);

/** Minúsculas y sin tildes: la búsqueda pública no distingue mayúsculas ni acentos (igual que la del catálogo). */
export const normalizeSearch = (value: string): string =>
  value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();

const isFilled = (value: string | null | undefined): boolean => (value ?? '').trim().length > 0;

export const isLegalDataComplete = (legal: StoreLegalData): boolean =>
  [legal.companyName, legal.nit, legal.address, legal.phone, legal.supportEmail].every(isFilled);

export const arePoliciesComplete = (policies: StorePolicies): boolean => Object.values(policies).every(isFilled);

export const hasPaymentMethod = (manual: StoreManualPayments, hasConnectedGateway: boolean): boolean =>
  hasConnectedGateway || manual.bankTransfer.isEnabled || manual.cashOnDelivery.isEnabled;

export const hasEnabledDeliveryOption = (options: readonly StoreDeliveryOption[]): boolean =>
  options.some((option) => option.isEnabled);

export interface ReadinessFacts {
  legalData: StoreLegalData;
  legalReviewedDate: string | null;
  policies: StorePolicies;
  manualPayments: StoreManualPayments;
  /** Hay una pasarela en estado `connected` (una en `invalid_credentials` no cuenta). */
  hasConnectedGateway: boolean;
  deliveryOptions: readonly StoreDeliveryOption[];
  hasVisibleProduct: boolean;
}

/**
 * Requisitos para publicar. El RUT no cuenta (es opcional). Basta una pasarela conectada o un método manual activo. La entrega exige al menos una opción activa (contrato 0.4.6).
 */
export const evaluateReadiness = (facts: ReadinessFacts): Array<{ key: ReadinessKey; isMet: boolean }> => [
  { key: 'legal_data', isMet: isLegalDataComplete(facts.legalData) },
  { key: 'legal_review', isMet: facts.legalReviewedDate !== null },
  { key: 'policies', isMet: arePoliciesComplete(facts.policies) },
  { key: 'delivery_method', isMet: hasEnabledDeliveryOption(facts.deliveryOptions) },
  { key: 'payment_method', isMet: hasPaymentMethod(facts.manualPayments, facts.hasConnectedGateway) },
  { key: 'visible_product', isMet: facts.hasVisibleProduct },
];

const FIELD_REQUIRED = 'Este campo es obligatorio.';

/** `https://…` o vacío (la tienda se puede guardar sin enlaces; publicar exige que alguien los revise). */
const isHttpsUrlOrEmpty = (value: string): boolean => {
  if (value.trim() === '') return true;
  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
};

const isValidDate = (value: string): boolean => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`));

/** Enlaces externos de las políticas: https o vacío. */
export const validatePolicyLinks = (links: Pick<StoreSettingsChange, 'pqrChannelUrl' | 'termsUrl' | 'privacyUrl'>): FieldError[] =>
  (['pqrChannelUrl', 'termsUrl', 'privacyUrl'] as const)
    .filter((field) => !isHttpsUrlOrEmpty(links[field]))
    .map((field) => ({ field, error: 'Escribe una dirección que empiece por https://.' }));

/** Valida los cambios de `PUT /store-settings`. Devuelve un error por campo; vacío si todo está bien. */
export const validateSettingsChange = (change: StoreSettingsChange): FieldError[] => {
  const problems: FieldError[] = validatePolicyLinks(change);
  if (change.legalReviewedDate !== null && !isValidDate(change.legalReviewedDate)) {
    problems.push({ field: 'legalReviewedDate', error: 'Usa el formato AAAA-MM-DD.' });
  }
  const avatar = change.assistant.avatarUrl;
  if (avatar !== null && avatar !== '' && !isHttpsUrlOrEmpty(avatar)) {
    problems.push({ field: 'assistantAvatarUrl', error: 'Escribe una dirección que empiece por https://.' });
  }
  return problems;
};

/** Reglas de compra: montos en pesos enteros y, si hay ambas, el envío gratis no puede ser menor que el mínimo. */
export const validatePurchaseRules = (rules: StorePurchaseRules): FieldError[] => {
  const problems: FieldError[] = [];
  for (const field of ['freeShippingFromCop', 'minimumOrderCop'] as const) {
    const value = rules[field];
    if (value !== null && (!Number.isInteger(value) || value < 0 || value > STORE_LIMITS.maxMoneyCop)) {
      problems.push({ field, error: 'Escribe un monto entero en pesos, entre 0 y 100.000.000.' });
    }
  }
  const { freeShippingFromCop: free, minimumOrderCop: minimum } = rules;
  if (problems.length === 0 && free !== null && minimum !== null && free < minimum) {
    problems.push({ field: 'freeShippingFromCop', error: 'El envío gratis debe ser igual o mayor que la compra mínima.' });
  }
  return problems;
};

/** Transferencia activa exige banco, cuenta y titular; los textos los aporta la gente. */
export const validateManualPayments = (payments: StoreManualPayments): FieldError[] => {
  const problems: FieldError[] = [];
  const transfer = payments.bankTransfer;
  if (transfer.isEnabled) {
    if (!isFilled(transfer.bankName)) problems.push({ field: 'bankTransfer.bankName', error: FIELD_REQUIRED });
    if (!isFilled(transfer.accountNumber)) problems.push({ field: 'bankTransfer.accountNumber', error: FIELD_REQUIRED });
    if (!isFilled(transfer.holderName)) problems.push({ field: 'bankTransfer.holderName', error: FIELD_REQUIRED });
  }
  return problems;
};

/**
 * Opciones de entrega: nombre con texto, montos en pesos enteros y ids que no se repiten. El contrato ya valida largos y
 * límites; aquí se cubre lo que el esquema no puede (espacios en blanco y duplicados).
 */
export const validateDeliveryOptions = (items: readonly StoreDeliveryOptionInput[]): FieldError[] => {
  const problems: FieldError[] = [];
  if (items.length > STORE_LIMITS.maxDeliveryOptions) {
    problems.push({ field: 'items', error: `Puedes definir hasta ${STORE_LIMITS.maxDeliveryOptions} opciones de entrega.` });
  }
  const seen = new Set<string>();
  items.forEach((item, index) => {
    if (!isFilled(item.name)) problems.push({ field: `items.${index}.name`, error: FIELD_REQUIRED });
    if (!isFilled(item.estimatedDays)) problems.push({ field: `items.${index}.estimatedDays`, error: FIELD_REQUIRED });
    if (!Number.isInteger(item.costCop) || item.costCop < 0 || item.costCop > STORE_LIMITS.maxMoneyCop) {
      problems.push({ field: `items.${index}.costCop`, error: 'Escribe un monto entero en pesos, entre 0 y 100.000.000.' });
    }
    if (item.id !== undefined) {
      if (seen.has(item.id)) problems.push({ field: `items.${index}.id`, error: 'Esta opción está repetida.' });
      seen.add(item.id);
    }
  });
  return problems;
};

/** Slug del host `slug.dominio`: el primer nivel, sin puerto. `null` si el host no es de la forma esperada. */
export const slugFromHost = (hostWithPort: string, domains: readonly string[]): string | null => {
  const host = hostWithPort.toLowerCase().replace(/:\d+$/, '');
  for (const domain of domains) {
    const suffix = `.${domain.toLowerCase()}`;
    if (host.endsWith(suffix)) {
      const label = host.slice(0, -suffix.length);
      return /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(label) ? label : null;
    }
  }
  return null;
};
