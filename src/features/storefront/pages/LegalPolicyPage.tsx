import React, { useEffect, useRef } from 'react';
import { storePath } from '@/shared/navigation';
import { Link, useParams } from 'react-router-dom';
import { EmptyState, ErrorState, Skeleton } from '@/shared/ui';
import { useStoreConfig } from '@/shared/commerce';
import { getPolicyText, isPolicyKey, type PolicyKey } from '@/shared/commerce/policies';
import { useTranslation } from '@/shared/i18n';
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

  const text = config && policyKey ? getPolicyText(config, policyKey).trim() : '';
  const paragraphs = text ? text.split(/\n\s*\n/) : [];

  return (
    <div className="w-full max-w-3xl mx-auto px-4 py-8 space-y-6">
      <h1 ref={h1Ref} tabIndex={-1} className="text-2xl font-bold text-[var(--color-text)] outline-none">
        {title}
      </h1>

      {isLoading ? (
        <div role="status" aria-busy="true" className="space-y-3">
          <Skeleton className="h-4 w-full rounded" />
          <Skeleton className="h-4 w-11/12 rounded" />
          <Skeleton className="h-4 w-10/12 rounded" />
        </div>
      ) : error ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : paragraphs.length === 0 ? (
        <EmptyState title={t('storefront.legal.unavailableTitle')} description={t('storefront.legal.unavailable')} />
      ) : (
        <div className="space-y-4 text-sm leading-relaxed text-[var(--color-text)]">
          {paragraphs.map((paragraph, index) => (
            <p key={index}>{paragraph}</p>
          ))}
        </div>
      )}

      <Link to={storePath.home()} className="inline-flex min-h-[44px] items-center underline text-[var(--color-primary)] text-sm">
        {t('storefront.legal.backToStore')}
      </Link>
    </div>
  );
};
