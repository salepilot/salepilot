import React from 'react';
import { useSingleOpen } from '../hooks/useSingleOpen';
import { SettingsDisclosure } from './SettingsDisclosure';
import { Icon, TextLink } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import type { ReadinessKey, StoreSettings } from '../api/useStoreSettings';
import { getReadinessHref, READINESS_LABEL_KEYS } from '../model/readinessNavigation';

/** La entrega la fija el servidor: todavía no hay dónde configurarla desde el panel. */
const SERVER_MANAGED: readonly ReadinessKey[] = ['delivery_method'];

interface ReadinessChecklistProps {
  readiness: StoreSettings['readiness'];
}

/** Requisitos de publicación tal como los calcula el servidor; el front solo los muestra y lleva a resolverlos. */
export const ReadinessChecklist: React.FC<ReadinessChecklistProps> = ({ readiness }) => {
  const { t } = useTranslation();
  const total = readiness.items.length;
  const met = readiness.items.filter((item) => item.isMet).length;
  const pendingItems = readiness.items.filter((item) => !item.isMet);
  const metItems = readiness.items.filter((item) => item.isMet);
  const { openId, toggle } = useSingleOpen<'met'>(null);

  const renderItem = (item: (typeof readiness.items)[number]) => {
    const label = t(READINESS_LABEL_KEYS[item.key]);
    const href = getReadinessHref(item.key);
    const needsAction = !item.isMet;

    let content: React.ReactNode = label;
    if (needsAction && href) content = <TextLink to={href}>{label}</TextLink>;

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
            <span className="block text-xs text-[var(--color-text-muted)]">{t('storeSettings.readiness.serverManaged')}</span>
          )}
        </span>
        <span className="text-xs font-semibold text-[var(--color-text-muted)]">
          {item.isMet ? t('storeSettings.readiness.met') : t('storeSettings.readiness.pending')}
        </span>
      </li>
    );
  };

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

      {pendingItems.length > 0 ? (
        <ul className={`${RESPONSIVE_GRID.form} text-sm`}>{pendingItems.map(renderItem)}</ul>
      ) : (
        <p role="status" className="text-sm font-medium text-[var(--color-success-text)]">
          {t('storeSettings.readiness.allMet')}
        </p>
      )}

      {metItems.length > 0 && (
        <SettingsDisclosure
          headingLevel={3}
          title={t('storeSettings.readiness.metGroup')}
          summary={t('storeSettings.readiness.metCount', { count: metItems.length, total })}
          isOpen={openId === 'met'}
          onToggle={() => toggle('met')}
        >
          <ul className={`${RESPONSIVE_GRID.form} text-sm`}>{metItems.map(renderItem)}</ul>
        </SettingsDisclosure>
      )}
    </section>
  );
};
