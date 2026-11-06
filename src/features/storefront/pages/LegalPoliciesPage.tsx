import React, { useEffect, useRef } from 'react';
import { storePath } from '@/shared/navigation';
import { Card, Icon, Skeleton, TextLink } from '@/shared/ui';
import { useStoreConfig } from '@/shared/commerce';
import {
  CONSUMER_AUTHORITY_URL,
  getPolicyText,
  POLICY_KEYS,
  policyPath,
  policyVersionLabel,
  safeExternalUrl,
  type PolicyKey,
} from '@/shared/commerce/policies';
import { useTranslation } from '@/shared/i18n';
import { LOCALE } from '@/shared/i18n/format.constants';
import { PAGE_WIDTH_CLASSES, RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import { POLICY_DESCRIPTION_KEYS, POLICY_ICONS, POLICY_TITLE_KEYS } from './legalPolicies.constants';

const formatUpdatedAt = (value: string | null | undefined): string | null => {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat(LOCALE, { year: 'numeric', month: 'long', day: 'numeric' }).format(date);
};

const externalPolicyUrl = (config: NonNullable<ReturnType<typeof useStoreConfig>['data']>, key: PolicyKey): string | undefined => {
  if (key === 'terms') return safeExternalUrl(config.termsUrl);
  if (key === 'privacy') return safeExternalUrl(config.privacyUrl);
  if (key === 'pqr') return safeExternalUrl(config.pqrChannelUrl);
  return undefined;
};

/** Índice de todos los documentos legales de la tienda, con versión, vigencia y acceso a cada uno. */
export const LegalPoliciesPage: React.FC = () => {
  const { t } = useTranslation();
  const { data: config, isLoading, error, refetch } = useStoreConfig();
  const h1Ref = useRef<HTMLHeadingElement>(null);
  const version = policyVersionLabel(config);
  const updatedAt = formatUpdatedAt(config?.policiesUpdatedAt);

  useEffect(() => {
    document.title = `${t('storefront.legalHub.title')} | ${config?.businessName || t('storefront.header.title')}`;
    h1Ref.current?.focus({ preventScroll: true });
  }, [config?.businessName, t]);

  return (
    <div className={`${PAGE_WIDTH_CLASSES.form} space-y-8 py-8`}>
      <header className="space-y-3">
        <p className="text-xs font-bold uppercase tracking-widest text-[var(--color-primary)]">
          {t('storefront.legalHub.eyebrow')}
        </p>
        <h1 ref={h1Ref} tabIndex={-1} className="text-3xl font-bold text-[var(--color-text)] outline-none">
          {t('storefront.legalHub.title')}
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-[var(--color-text-muted)]">
          {t('storefront.legalHub.description')}
        </p>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--color-text-muted)]">
          <span>
            {version ? `${t('storefront.legal.version')}: ${version}` : t('storefront.legal.versionUnavailable')}
            {updatedAt ? ` · ${t('storefront.legal.updatedAt')}: ${updatedAt}` : ''}
          </span>
          <span aria-hidden="true">{t('storefront.legalHub.metaSeparator')}</span>
          <span>{t('storefront.legalHub.documentCount', { count: POLICY_KEYS.length })}</span>
        </div>
      </header>

      {isLoading ? (
        <div role="status" aria-busy="true" className={RESPONSIVE_GRID.plans}>
          {Array.from({ length: 6 }, (_, index) => (
            <Skeleton key={index} className="h-44 rounded-2xl" />
          ))}
        </div>
      ) : error ? (
        <div role="alert" className="rounded-2xl border border-[var(--color-danger)]/30 bg-[var(--color-danger-bg)] p-4 text-sm text-[var(--color-danger-text)]">
          {t('storefront.legalHub.loadError')}{' '}
          <button type="button" className="font-bold underline" onClick={() => void refetch()}>
            {t('storefront.legalHub.retry')}
          </button>
        </div>
      ) : (
        <ul className={`${RESPONSIVE_GRID.plans} list-none`}>
          {POLICY_KEYS.map((key) => {
            const text = config ? getPolicyText(config, key).trim() : '';
            const external = config ? externalPolicyUrl(config, key) : undefined;
            const available = Boolean(text || external);
            return (
              <li key={key}>
                <Card className="flex h-full flex-col gap-3 p-5">
                  <div className="flex items-start justify-between gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--color-primary-light)] text-[var(--color-primary)]">
                      <Icon name={POLICY_ICONS[key]} size={20} />
                    </span>
                    <span className="rounded-full border border-[var(--color-border)] px-2 py-0.5 text-[11px] font-medium text-[var(--color-text-muted)]">
                      {t('storefront.legalHub.document')}
                    </span>
                  </div>
                  <h2 className="text-base font-bold text-[var(--color-text)]">{t(POLICY_TITLE_KEYS[key])}</h2>
                  <p className="flex-1 text-sm leading-relaxed text-[var(--color-text-muted)]">
                    {t(POLICY_DESCRIPTION_KEYS[key])}
                  </p>
                  {available ? (
                    text ? (
                      <TextLink to={policyPath(key)} standalone className="text-sm">
                        {t('storefront.legalHub.read')}
                      </TextLink>
                    ) : (
                      <TextLink href={external ?? ''} external standalone className="text-sm">
                        {t('storefront.legalHub.read')}
                      </TextLink>
                    )
                  ) : (
                    <span className="text-sm text-[var(--color-text-subtle)]">{t('storefront.legalHub.unavailable')}</span>
                  )}
                </Card>
              </li>
            );
          })}
        </ul>
      )}

      <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-4 text-sm text-[var(--color-text-muted)]">
        {t('storefront.legal.sicBefore')}{' '}
        <TextLink href={CONSUMER_AUTHORITY_URL} external underline="always">
          {t('storefront.legal.sicLink')}
        </TextLink>
        {t('storefront.legal.sicAfter')}
      </div>

      <TextLink to={storePath.home()} standalone className="text-sm">
        {t('storefront.legal.backToStore')}
      </TextLink>
    </div>
  );
};
