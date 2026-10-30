import React from 'react';
import { CheckCircle2, Circle } from 'lucide-react';
import { useTranslation } from '@/shared/i18n';
import { Icon } from '@/shared/ui';
import type { TranslationKey } from '@/shared/i18n/types';
import type { ReadinessKey, StoreSettings } from '../api/useStoreSettings';

const LABEL_KEYS: Record<ReadinessKey, TranslationKey> = {
  legal_data: 'storeSettings.readiness.legalData',
  legal_review: 'storeSettings.readiness.legalReview',
  policies: 'storeSettings.readiness.policies',
  delivery_method: 'storeSettings.readiness.deliveryMethod',
  payment_method: 'storeSettings.readiness.paymentMethod',
  visible_product: 'storeSettings.readiness.visibleProduct',
};

interface ReadinessChecklistProps {
  readiness: StoreSettings['readiness'];
}

/** Requisitos de publicación tal como los calcula el servidor; el front solo los muestra. */
export const ReadinessChecklist: React.FC<ReadinessChecklistProps> = ({ readiness }) => {
  const { t } = useTranslation();

  return (
    <section aria-labelledby="readiness-title" className="space-y-3">
      <h2 id="readiness-title" className="text-base font-bold text-[var(--color-text)]">
        {t('storeSettings.readiness.title')}
      </h2>
      <ul className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
        {readiness.items.map((item) => (
          <li
            key={item.key}
            className="p-3 bg-[var(--color-surface-subtle)] rounded-xl border border-[var(--color-border)] flex items-center gap-2.5"
          >
            {item.isMet ? (
              <Icon icon={CheckCircle2} size="xs" variant="success" aria-hidden="true" className="shrink-0" />
            ) : (
              <Icon icon={Circle} size="xs" variant="warning" aria-hidden="true" className="shrink-0" />
            )}
            <span className="flex-1">{t(LABEL_KEYS[item.key])}</span>
            <span className="text-xs font-semibold text-[var(--color-text-muted)]">
              {item.isMet ? t('storeSettings.readiness.met') : t('storeSettings.readiness.pending')}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
};
