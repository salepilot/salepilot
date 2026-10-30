import React, { useEffect, useRef } from 'react';
import { ErrorState } from '../molecules/ErrorState';
import { APP_CONTAINER_CLASSES } from '../responsive.constants';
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

  const errorProps: {
    title: string;
    message: string;
    onRetry?: () => void;
  } = {
    title: t('errors.generic'),
    message: typeof error === 'string' ? error : (error?.message || t('errors.generic')),
  };

  if (onRetry) {
    errorProps.onRetry = onRetry;
  }

  return (
    <div className={`${APP_CONTAINER_CLASSES} space-y-6 py-4 sm:py-6 lg:py-8 ${className}`}>
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[var(--color-border)]">
        <div>
          <h1
            ref={h1Ref}
            tabIndex={-1}
            className="text-xl sm:text-2xl font-bold text-[var(--color-text)] focus-visible:outline-none"
          >
            {title}
          </h1>
          {description && (
            <p className="text-sm text-[var(--color-text-muted)] mt-1">
              {description}
            </p>
          )}
        </div>
        {actions && <div className="flex items-center gap-2.5 shrink-0">{actions}</div>}
      </header>

      {error ? (
        <ErrorState {...errorProps} />
      ) : isLoading ? (
        <div className="space-y-4" aria-busy="true" aria-label={t('common.loading')}>
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      ) : (
        <main>{children}</main>
      )}
    </div>
  );
};
