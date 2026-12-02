import React, { useEffect } from 'react';
import { ErrorState } from '../molecules/ErrorState';
import { PageHeader } from '../molecules/PageHeader';
import { Skeleton } from '../atoms/Skeleton';
import { useTranslation } from '../i18n/index';

export interface PageShellProps {
  title: string;
  description?: string | undefined;
  actions?: React.ReactNode;
  isLoading?: boolean | undefined;
  error?: Error | string | null | undefined;
  onRetry?: (() => void) | undefined;
  children: React.ReactNode;
  className?: string | undefined;
  /** Muestra dentro del catálogo: encabezado `h5`, sin título de documento y sin landmark `main` (la página ya tiene los suyos). */
  embedded?: boolean | undefined;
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
  embedded = false,
}) => {
  const { t } = useTranslation();

  useEffect(() => {
    if (embedded) return;
    document.title = t('routeTitles.template', { page: title, app: t('common.appName') });
  }, [title, t, embedded]);
  const Content = embedded ? 'div' : 'main';

  return (
    <div className={`space-y-6 ${className}`}>
      <PageHeader
        title={title}
        description={description}
        actions={actions}
        className="pb-4"
        headingLevel={embedded ? 'h5' : 'h1'}
      />

      {error ? (
        <ErrorState error={error} {...(onRetry ? { onRetry } : {})} />
      ) : isLoading ? (
        <div className="space-y-4" role="status" aria-busy="true" aria-label={t('common.loading')}>
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      ) : (
        <Content>{children}</Content>
      )}
    </div>
  );
};
