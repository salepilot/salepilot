import type { TranslationKey } from '@/shared/i18n/types';
import type { PolicyKey } from '@/shared/commerce/policies';
import type { LegalDocumentKey } from '@/shared/commerce/legal';
import type { IconName } from '@/shared/ui';
import type { StorePolicyKey } from '../api/useStoreSettings';

/** Fila del índice de políticas: un documento escrito o el grupo de enlaces externos. */
export const POLICY_LINKS_ID = 'links';
export type PolicyRowId = StorePolicyKey | typeof POLICY_LINKS_ID;

export interface PolicyDocumentDefinition {
  key: StorePolicyKey;
  /** Clave de la página pública de la tienda (`/politicas/:key`). */
  publicKey: PolicyKey;
  icon: IconName;
  labelKey: TranslationKey;
  descriptionKey: TranslationKey;
}

/**
 * Los ocho documentos que la tienda publica, en el orden del contrato. Cada uno se edita y se guarda
 * por separado, como las políticas escritas de Shopify.
 */
export const POLICY_DOCUMENTS: readonly PolicyDocumentDefinition[] = [
  {
    key: 'terms',
    publicKey: 'terms',
    icon: 'ScrollText',
    labelKey: 'storeSettings.form.terms',
    descriptionKey: 'storeSettings.policies.description.terms',
  },
  {
    key: 'privacy',
    publicKey: 'privacy',
    icon: 'ShieldCheck',
    labelKey: 'storeSettings.form.privacy',
    descriptionKey: 'storeSettings.policies.description.privacy',
  },
  {
    key: 'shipping',
    publicKey: 'shipping',
    icon: 'Truck',
    labelKey: 'storeSettings.form.shipping',
    descriptionKey: 'storeSettings.policies.description.shipping',
  },
  {
    key: 'returns',
    publicKey: 'returns',
    icon: 'RotateCcw',
    labelKey: 'storeSettings.form.returns',
    descriptionKey: 'storeSettings.policies.description.returns',
  },
  {
    key: 'warranty',
    publicKey: 'warranty',
    icon: 'BadgeCheck',
    labelKey: 'storeSettings.form.warranty',
    descriptionKey: 'storeSettings.policies.description.warranty',
  },
  {
    key: 'rightOfWithdrawal',
    publicKey: 'withdrawal',
    icon: 'Undo2',
    labelKey: 'storeSettings.form.withdrawal',
    descriptionKey: 'storeSettings.policies.description.rightOfWithdrawal',
  },
  {
    key: 'paymentReversal',
    publicKey: 'paymentReversal',
    icon: 'Wallet',
    labelKey: 'storeSettings.form.paymentReversal',
    descriptionKey: 'storeSettings.policies.description.paymentReversal',
  },
  {
    key: 'pqr',
    publicKey: 'pqr',
    icon: 'MessageSquare',
    labelKey: 'storeSettings.form.pqr',
    descriptionKey: 'storeSettings.policies.description.pqr',
  },
] as const;

/** Documento del generador interno que corresponde a cada política escrita. */
export const POLICY_TEMPLATE_KEYS: Record<StorePolicyKey, LegalDocumentKey> = {
  terms: 'terms',
  privacy: 'privacy',
  shipping: 'shipping',
  returns: 'returns',
  warranty: 'warranty',
  rightOfWithdrawal: 'withdrawal',
  paymentReversal: 'paymentReversal',
  pqr: 'pqr',
};

export const findPolicyDocument = (key: StorePolicyKey): PolicyDocumentDefinition | undefined =>
  POLICY_DOCUMENTS.find((document) => document.key === key);

export const isPolicyRowId = (value: string | null | undefined): value is PolicyRowId =>
  value === POLICY_LINKS_ID || POLICY_DOCUMENTS.some((document) => document.key === value);
