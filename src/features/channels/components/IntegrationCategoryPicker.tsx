import React from 'react';
import { Icon } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import {
  INTEGRATION_GROUP_DESCRIPTIONS,
  INTEGRATION_GROUP_LABELS,
  INTEGRATION_GROUP_ORDER,
  type IntegrationGroup,
} from '../channels.constants';
import { INTEGRATION_GROUP_ICONS } from './IntegrationProviderIcon';

interface IntegrationCategoryPickerProps {
  onSelect: (group: IntegrationGroup) => void;
}

/** Primer paso del alta: se elige qué se quiere lograr; el proveedor se elige después, ya acotado. */
export const IntegrationCategoryPicker: React.FC<IntegrationCategoryPickerProps> = ({ onSelect }) => {
  const { t } = useTranslation();
  return (
    <section aria-labelledby="integration-category-title" className="space-y-3">
      <h2 id="integration-category-title" className="text-sm font-semibold text-[var(--color-text)]">
        {t('settings.chooseCategory')}
      </h2>
      <ul className={RESPONSIVE_GRID.form}>
        {INTEGRATION_GROUP_ORDER.map((group) => (
          <li key={group}>
            <button
              type="button"
              onClick={() => onSelect(group)}
              className="flex h-full min-h-[44px] w-full items-start gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-3 text-left transition-colors hover:border-[var(--color-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)]"
            >
              <span className="shrink-0 rounded-lg bg-[var(--color-primary-light)] p-2 text-[var(--color-primary)]">
                <Icon name={INTEGRATION_GROUP_ICONS[group]} size={18} />
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="text-sm font-semibold text-[var(--color-text)]">{t(INTEGRATION_GROUP_LABELS[group])}</span>
                <span className="text-xs text-[var(--color-text-muted)]">{t(INTEGRATION_GROUP_DESCRIPTIONS[group])}</span>
              </span>
              <Icon name="ChevronRight" size={16} className="mt-1 shrink-0 text-[var(--color-text-muted)]" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
};
