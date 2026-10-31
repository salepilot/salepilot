import React, { useEffect, useRef } from 'react';
import { ErrorState } from '../molecules/ErrorState';
import { PageHeader } from '../molecules/PageHeader';
import { Skeleton } from '../atoms/Skeleton';
import { useTranslation } from '@/shared/i18n';

export interface PageShellProps {
  title: string;
  description?: string | undefined;
  actions?: React.ReactNode;
  isLoading?: boolean | undefined;
  error?: Error | string | null | undefined;
  onRetry?: (() => void) | undefined;
  children: React.ReactNode;
  className?: string | undefined;
}

export const PageShell: React.FC<PageShellProps> = ({
  title,
  description,
  actions,
  isLoading = false,
  error,
  onRetry,
  children,
  className = '',
}) => {
  const { t } = useTranslation();
  const h1Ref = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    h1Ref.current?.focus({ preventScroll: true });
    document.title = t('routeTitles.template', { page: title, app: t('common.appName') });
  }, [title, t]);

  return (
    <div className={`space-y-6 ${className}`}>
      <PageHeader
        title={title}
        description={description}
        actions={actions}
        headingRef={h1Ref}
        className="border-b border-[var(--color-border)] pb-4"
      />

      {error ? (
        <ErrorState error={error} {...(onRetry ? { onRetry } : {})} />
      ) : isLoading ? (
        <div className="space-y-4" role="status" aria-busy="true" aria-label={t('common.loading')}>
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      ) : (
        <main>{children}</main>
      )}
    </div>
  );
};
