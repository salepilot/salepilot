import React, { useEffect, useRef } from 'react';
import { storePath } from '@/shared/navigation';
import { useParams } from 'react-router-dom';
import { EmptyState, ErrorState, Skeleton, TextLink } from '@/shared/ui';
import { useStoreConfig } from '@/shared/commerce';
import { getPolicyText, isPolicyKey, POLICY_KEYS, type PolicyKey } from '@/shared/commerce/policies';
import { useTranslation } from '@/shared/i18n';
import { PAGE_WIDTH_CLASSES } from '@/shared/ui/responsive.constants';
import type { TranslationKey } from '@/shared/i18n/types';

const TITLE_KEYS: Record<PolicyKey, TranslationKey> = {
  shipping: 'storefront.footer.shipping',
  returns: 'storefront.footer.returns',
  warranty: 'storefront.footer.warranty',
  withdrawal: 'storefront.footer.withdrawal',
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

  return (
    <div className={`${PAGE_WIDTH_CLASSES.form} py-8 space-y-6`}>
      <header className="space-y-1">
        <h1 ref={h1Ref} tabIndex={-1} className="text-2xl font-bold text-[var(--color-text)] outline-none">
          {title}
        </h1>
        {config?.businessName && <p className="text-xs text-[var(--color-text-muted)]">{config.businessName}</p>}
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

      {otherPolicies.length > 0 && (
        <nav aria-label={t('storefront.legal.otherPolicies')} className="border-t border-[var(--color-border)] pt-4 space-y-2">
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

      <TextLink to={storePath.home()} standalone className="text-sm">
        {t('storefront.legal.backToStore')}
      </TextLink>
    </div>
  );
};
