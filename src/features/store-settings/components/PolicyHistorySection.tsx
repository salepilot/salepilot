import React from 'react';
import { useTranslation } from '@/shared/i18n';
import { LOCALE } from '@/shared/i18n/format.constants';
import { usePolicyVersions } from '../api/useStoreSettings';
import { useSingleOpen } from '../hooks/useSingleOpen';
import { SettingsDisclosure } from './SettingsDisclosure';

const formatDate = (value: string): string => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(LOCALE, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
};

/** Historial inmutable de publicaciones de políticas; se carga solo al abrir la fila. */
export const PolicyHistorySection: React.FC = () => {
  const { t } = useTranslation();
  const { openId, toggle } = useSingleOpen<'history'>(null);
  const isOpen = openId === 'history';
  const { data: versions = [], isLoading, error } = usePolicyVersions(isOpen);

  return (
    <SettingsDisclosure
      headingLevel={2}
      title={t('storeSettings.form.policyHistoryTitle')}
      summary={
        isLoading
          ? t('storeSettings.form.policyHistoryLoading')
          : t('storeSettings.form.policyHistorySummary', { count: versions.length })
      }
      isOpen={isOpen}
      onToggle={() => toggle('history')}
    >
      {error ? (
        <p role="alert" className="text-sm text-[var(--color-danger-text)]">
          {t('storeSettings.form.policyHistoryError')}
        </p>
      ) : versions.length === 0 ? (
        <p className="text-sm text-[var(--color-text-muted)]">{t('storeSettings.form.policyHistoryEmpty')}</p>
      ) : (
        <ol className="space-y-2">
          {versions.map((version) => (
            <li
              key={version.id}
              className="flex flex-col gap-1 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-3 py-2 sm:flex-row sm:items-center sm:justify-between"
            >
              <span className="text-sm font-semibold text-[var(--color-text)]">
                {t('storeSettings.form.policyVersion', { version: version.version })}
                {version.isCurrent && (
                  <span className="ml-2 rounded-full bg-[var(--color-success-bg)] px-2 py-0.5 text-xs font-medium text-[var(--color-success-text)]">
                    {t('storeSettings.form.policyVersionCurrent')}
                  </span>
                )}
              </span>
              <span className="text-xs text-[var(--color-text-muted)]">
                {t('storeSettings.form.policyHistoryMeta', {
                  date: formatDate(version.publishedAt),
                  author: version.publishedByName,
                })}
              </span>
            </li>
          ))}
        </ol>
      )}
    </SettingsDisclosure>
  );
};
