import React, { useEffect, useRef } from 'react';
import { storePath } from '@/shared/navigation';
import { useParams } from 'react-router-dom';
import { Button, EmptyState, ErrorState, Icon, Skeleton, TextLink } from '@/shared/ui';
import { useStoreConfig } from '@/shared/commerce';
import { CONSUMER_AUTHORITY_URL, getPolicyText, isPolicyKey, POLICY_KEYS, policyVersionLabel, type PolicyKey } from '@/shared/commerce/policies';
import { useTranslation } from '@/shared/i18n';
import { LOCALE } from '@/shared/i18n/format.constants';
import { PAGE_WIDTH_CLASSES } from '@/shared/ui/responsive.constants';
import type { TranslationKey } from '@/shared/i18n/types';

const TITLE_KEYS: Record<PolicyKey, TranslationKey> = {
  terms: 'storefront.footer.terms',
  privacy: 'storefront.footer.privacy',
  shipping: 'storefront.footer.shipping',
  returns: 'storefront.footer.returns',
  warranty: 'storefront.footer.warranty',
  withdrawal: 'storefront.footer.withdrawal',
  paymentReversal: 'storefront.footer.paymentReversal',
  pqr: 'storefront.footer.pqr',
};

const formatUpdatedAt = (value: string | null | undefined): string | null => {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat(LOCALE, { year: 'numeric', month: 'long', day: 'numeric' }).format(date);
};

/** Muestra el texto de una política tal como lo aportó el negocio; no se genera ni se completa aquí. */
export const LegalPolicyPage: React.FC = () => {
  const { t } = useTranslation();
  const { key } = useParams<{ key: string }>();
  const { data: config, isLoading, error, refetch } = useStoreConfig();
  const h1Ref = useRef<HTMLHeadingElement>(null);

  const policyKey = isPolicyKey(key) ? key : undefined;
  const title = policyKey ? t(TITLE_KEYS[policyKey]) : t('storefront.legal.unavailableTitle');

  useEffect(() => {
    document.title = title;
    h1Ref.current?.focus({ preventScroll: true });
  }, [title, isLoading]);

  if (!policyKey) {
    return (
      <div className={`${PAGE_WIDTH_CLASSES.form} py-8 space-y-4 text-center`}>
        <h1 ref={h1Ref} tabIndex={-1} className="text-2xl font-bold text-[var(--color-text)] outline-none">
          {t('storefront.legal.unavailableTitle')}
        </h1>
        <p className="text-sm text-[var(--color-text-muted)]">{t('storefront.legal.unavailable')}</p>
        <TextLink to={storePath.home()} standalone className="text-sm">
          {t('storefront.legal.backToStore')}
        </TextLink>
      </div>
    );
  }

  const text = config ? getPolicyText(config, policyKey).trim() : '';
  const paragraphs = text ? text.split(/\n\s*\n/) : [];
  const otherPolicies = POLICY_KEYS.filter((policy) => policy !== policyKey);
  const version = policyVersionLabel(config);
  const updatedAt = formatUpdatedAt(config?.policiesUpdatedAt);

  const download = () => {
    if (!text) return;
    const heading = [
      title,
      config?.businessName ?? '',
      version ? `Versión ${version.replace(/^v/, '')}` : '',
      updatedAt ? `Actualizado: ${updatedAt}` : '',
      '',
    ].filter(Boolean).join('\n');
    const blob = new Blob([`${heading}\n${text}\n`]);
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${policyKey}.txt`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className={`${PAGE_WIDTH_CLASSES.form} py-8 space-y-6`}>
      <header className="space-y-2">
        <h1 ref={h1Ref} tabIndex={-1} className="text-2xl font-bold text-[var(--color-text)] outline-none">
          {title}
        </h1>
        {config?.businessName && <p className="text-xs text-[var(--color-text-muted)]">{config.businessName}</p>}
        <p className="text-xs text-[var(--color-text-muted)]">
          {version ? `${t('storefront.legal.version')}: ${version}` : t('storefront.legal.versionUnavailable')}
          {updatedAt ? ` · ${t('storefront.legal.updatedAt')}: ${updatedAt}` : ''}
        </p>
        {text && (
          <div className="flex flex-wrap gap-2 print:hidden">
            <Button variant="outline" size="sm" onClick={() => window.print()}>
              <Icon name="Printer" size="sm" />
              {t('storefront.legal.print')}
            </Button>
            <Button variant="outline" size="sm" onClick={download}>
              <Icon name="Download" size="sm" />
              {t('storefront.legal.download')}
            </Button>
          </div>
        )}
      </header>

      {isLoading ? (
        <div role="status" aria-busy="true" className="space-y-3">
          <Skeleton className="h-4 w-full rounded" />
          <Skeleton className="h-4 w-11/12 rounded" />
          <Skeleton className="h-4 w-10/12 rounded" />
        </div>
      ) : error ? (
        <ErrorState error={error} title={t('storefront.legal.loadError')} onRetry={() => void refetch()} />
      ) : paragraphs.length === 0 ? (
        <EmptyState title={t('storefront.legal.unavailableTitle')} description={t('storefront.legal.unavailable')} />
      ) : (
        <div className="space-y-4 text-sm leading-relaxed text-[var(--color-text)]">
          {paragraphs.map((paragraph, index) => (
            <p key={index} className="whitespace-pre-line">
              {paragraph}
            </p>
          ))}
        </div>
      )}

      <div className="border-t border-[var(--color-border)] pt-4 text-xs text-[var(--color-text-muted)]">
        {t('storefront.legal.sicBefore')}{' '}
        <TextLink href={CONSUMER_AUTHORITY_URL} external underline="always">
          {t('storefront.legal.sicLink')}
        </TextLink>
        {t('storefront.legal.sicAfter')}
      </div>

      {otherPolicies.length > 0 && (
        <nav aria-label={t('storefront.legal.otherPolicies')} className="border-t border-[var(--color-border)] pt-4 space-y-2 print:hidden">
          <h2 className="text-sm font-bold text-[var(--color-text)]">{t('storefront.legal.otherPolicies')}</h2>
          <ul className="flex flex-wrap gap-x-4 gap-y-2">
            {otherPolicies.map((policy) => (
              <li key={policy}>
                <TextLink to={storePath.policy(policy)} className="text-sm">
                  {t(TITLE_KEYS[policy])}
                </TextLink>
              </li>
            ))}
          </ul>
        </nav>
      )}

      <TextLink to={storePath.home()} standalone className="text-sm print:hidden">
        {t('storefront.legal.backToStore')}
      </TextLink>
    </div>
  );
};
