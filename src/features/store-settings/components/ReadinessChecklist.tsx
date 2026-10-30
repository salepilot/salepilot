import React from 'react';
import { Icon, TextLink } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { panelPath } from '@/shared/navigation';
import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import type { TranslationKey } from '@/shared/i18n/types';
import { STORE_TABS, STORE_TAB_PARAM, type StoreTab } from '../api/storeSettings.constants';
import type { ReadinessKey, StoreSettings } from '../api/useStoreSettings';

const LABEL_KEYS: Record<ReadinessKey, TranslationKey> = {
  legal_data: 'storeSettings.readiness.legalData',
  legal_review: 'storeSettings.readiness.legalReview',
  policies: 'storeSettings.readiness.policies',
  delivery_method: 'storeSettings.readiness.deliveryMethod',
  payment_method: 'storeSettings.readiness.paymentMethod',
  visible_product: 'storeSettings.readiness.visibleProduct',
};

/** Pestaña de esta pantalla que resuelve cada requisito; «producto visible» enlaza al Catálogo. */
const RESOLVING_TAB: Partial<Record<ReadinessKey, StoreTab>> = {
  legal_data: STORE_TABS.legal,
  legal_review: STORE_TABS.legal,
  policies: STORE_TABS.policies,
};

/** Entrega y pago los fija el servidor: todavía no hay dónde configurarlos desde el panel. */
const SERVER_MANAGED: readonly ReadinessKey[] = ['delivery_method', 'payment_method'];

const tabPath = (tab: StoreTab): string => `${panelPath.storeSettings()}?${STORE_TAB_PARAM}=${tab}`;

interface ReadinessChecklistProps {
  readiness: StoreSettings['readiness'];
}

/** Requisitos de publicación tal como los calcula el servidor; el front solo los muestra y lleva a resolverlos. */
export const ReadinessChecklist: React.FC<ReadinessChecklistProps> = ({ readiness }) => {
  const { t } = useTranslation();
  const total = readiness.items.length;
  const met = readiness.items.filter((item) => item.isMet).length;

  return (
    <section aria-labelledby="readiness-title" className="space-y-4">
      <div className="space-y-2">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="readiness-title" className="text-base font-bold text-[var(--color-text)]">
            {t('storeSettings.readiness.title')}
          </h2>
          <p className="text-sm font-semibold text-[var(--color-text-muted)]">
            {t('storeSettings.progress', { met, total })}
          </p>
        </div>
        <div
          role="progressbar"
          aria-label={t('storeSettings.progressLabel')}
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={met}
          className="h-2 w-full overflow-hidden rounded-full bg-[var(--color-surface-subtle)]"
        >
          <div
            className="h-full rounded-full bg-[var(--color-success-text)] transition-[width]"
            style={{ width: total === 0 ? '0%' : `${(met / total) * 100}%` }}
          />
        </div>
      </div>

      <ul className={`${RESPONSIVE_GRID.form} text-sm`}>
        {readiness.items.map((item) => {
          const label = t(LABEL_KEYS[item.key]);
          const tab = RESOLVING_TAB[item.key];
          const needsAction = !item.isMet;

          let content: React.ReactNode = label;
          if (needsAction && tab) content = <TextLink to={tabPath(tab)}>{label}</TextLink>;
          else if (needsAction && item.key === 'visible_product') content = <TextLink to={panelPath.catalog()}>{label}</TextLink>;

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
              <span className="flex-1 min-w-0">
                {content}
                {needsAction && SERVER_MANAGED.includes(item.key) && (
                  <span className="block text-xs text-[var(--color-text-muted)]">
                    {t('storeSettings.readiness.serverManaged')}
                  </span>
                )}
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
