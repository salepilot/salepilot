import { panelPath } from '@/shared/navigation';
import type { TranslationKey } from '@/shared/i18n/types';
import { STORE_TABS, STORE_TAB_PARAM } from '../api/storeSettings.constants';
import type { ReadinessKey } from '../api/useStoreSettings';

export const READINESS_LABEL_KEYS: Record<ReadinessKey, TranslationKey> = {
  legal_data: 'storeSettings.readiness.legalData',
  legal_review: 'storeSettings.readiness.legalReview',
  policies: 'storeSettings.readiness.policies',
  delivery_method: 'storeSettings.readiness.deliveryMethod',
  payment_method: 'storeSettings.readiness.paymentMethod',
  visible_product: 'storeSettings.readiness.visibleProduct',
};

const RESOLVING_TAB: Partial<Record<ReadinessKey, string>> = {
  legal_data: STORE_TABS.legal,
  legal_review: STORE_TABS.legal,
  policies: STORE_TABS.policies,
  payment_method: STORE_TABS.payments,
  delivery_method: STORE_TABS.purchase,
};

export const getReadinessHref = (key: ReadinessKey): string | undefined => {
  if (key === 'visible_product') return panelPath.catalog();
  const tab = RESOLVING_TAB[key];
  return tab ? `${panelPath.storeSettings()}?${STORE_TAB_PARAM}=${tab}` : undefined;
};
