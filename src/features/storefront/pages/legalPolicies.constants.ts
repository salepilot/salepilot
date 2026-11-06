import type { PolicyKey } from '@/shared/commerce/policies';
import type { IconName } from '@/shared/ui/atoms/Icon';
import type { TranslationKey } from '@/shared/i18n/types';

/** Título visible de cada documento legal; compartido por el centro legal y la página de detalle. */
export const POLICY_TITLE_KEYS: Record<PolicyKey, TranslationKey> = {
  terms: 'storefront.footer.terms',
  privacy: 'storefront.footer.privacy',
  shipping: 'storefront.footer.shipping',
  returns: 'storefront.footer.returns',
  warranty: 'storefront.footer.warranty',
  withdrawal: 'storefront.footer.withdrawal',
  paymentReversal: 'storefront.footer.paymentReversal',
  pqr: 'storefront.footer.pqr',
};

export const POLICY_DESCRIPTION_KEYS: Record<PolicyKey, TranslationKey> = {
  terms: 'storefront.legalHub.termsDescription',
  privacy: 'storefront.legalHub.privacyDescription',
  shipping: 'storefront.legalHub.shippingDescription',
  returns: 'storefront.legalHub.returnsDescription',
  warranty: 'storefront.legalHub.warrantyDescription',
  withdrawal: 'storefront.legalHub.withdrawalDescription',
  paymentReversal: 'storefront.legalHub.paymentReversalDescription',
  pqr: 'storefront.legalHub.pqrDescription',
};

export const POLICY_ICONS = {
  terms: 'FileText',
  privacy: 'ShieldCheck',
  shipping: 'Truck',
  returns: 'RefreshCw',
  warranty: 'BadgeCheck',
  withdrawal: 'Undo2',
  paymentReversal: 'CreditCard',
  pqr: 'MessageSquare',
} as const satisfies Record<PolicyKey, IconName>;
