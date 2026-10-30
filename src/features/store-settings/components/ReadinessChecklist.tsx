import React from 'react';
import { Icon, TextLink } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { panelPath } from '@/shared/navigation';
import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import type { TranslationKey } from '@/shared/i18n/types';
import { SETTINGS_SECTION_IDS } from '../api/storeSettings.constants';
import type { ReadinessKey, StoreSettings } from '../api/useStoreSettings';

const LABEL_KEYS: Record<ReadinessKey, TranslationKey> = {
  legal_data: 'storeSettings.readiness.legalData',
  legal_review: 'storeSettings.readiness.legalReview',
  policies: 'storeSettings.readiness.policies',
  delivery_method: 'storeSettings.readiness.deliveryMethod',
  payment_method: 'storeSettings.readiness.paymentMethod',
  visible_product: 'storeSettings.readiness.visibleProduct',
};

/** Requisitos que se resuelven en esta misma pantalla; «producto visible» enlaza al Catálogo y entrega y pago los fija el servidor. */
const SECTION_ANCHORS: Partial<Record<ReadinessKey, string>> = {
  legal_data: SETTINGS_SECTION_IDS.legal,
  legal_review: SETTINGS_SECTION_IDS.review,
  policies: SETTINGS_SECTION_IDS.policies,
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
      <ul className={`${RESPONSIVE_GRID.form} text-sm`}>
        {readiness.items.map((item) => {
          const label = t(LABEL_KEYS[item.key]);
          const anchor = SECTION_ANCHORS[item.key];

          return (
            <li
              key={item.key}
              className="p-3 bg-[var(--color-surface-subtle)] rounded-xl border border-[var(--color-border)] flex items-center gap-2.5"
            >
              {item.isMet ? (
                <Icon size={16} name="CircleCheck" className="w-4 h-4 text-[var(--color-success-text)] shrink-0" />
              ) : (
                <Icon size={16} name="Circle" className="w-4 h-4 text-[var(--color-warning-text)] shrink-0" />
              )}
              <span className="flex-1">
                {anchor ? <TextLink href={`#${anchor}`}>{label}</TextLink> : item.key === 'visible_product' && !item.isMet ? <TextLink to={panelPath.catalog()}>{label}</TextLink> : label}
              </span>
              <span className="text-xs font-semibold text-[var(--color-text-muted)]">
                {item.isMet ? t('storeSettings.readiness.met') : t('storeSettings.readiness.pending')}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
};
