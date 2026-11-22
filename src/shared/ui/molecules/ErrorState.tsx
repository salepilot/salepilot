import React from 'react';
import { ErrorState as ErrorStateView, classifyError } from '@salepilot/ui';
import { useTranslation } from '@/shared/i18n';
import { getRequestId } from '@/shared/api/errors';
import { useOnlineStatus } from '@/shared/hooks/useOnlineStatus';

export interface ErrorStateProps {
  title?: string;
  message?: string;
  requestId?: string;
  /** Error de la consulta: de aquí se toma el requestId si no se pasa uno explícito. */
  error?: unknown;
  onRetry?: () => void;
  className?: string;
}

/**
 * Error del panel con reintento y `requestId` visible. La vista vive en packages/ui (compartida con apps/admin,
 * R10-CP-06); aquí se eligen los textos del catálogo según la causa.
 */
export const ErrorState: React.FC<ErrorStateProps> = ({ title, message, requestId, error, onRetry, className = '' }) => {
  const { t } = useTranslation();
  const isOnline = useOnlineStatus();
  const kind = classifyError(error, isOnline);
  const isServerError = kind === 'server';
  const displayTitle = title || (!isOnline ? t('errors.offlineTitle') : isServerError ? t('errors.serverTitle') : t('errors.generic'));
  // El texto depende de la causa: sin conexión, servidor, permiso, límite o fallo de red.
  const hasKnownCause = isServerError || kind === 'forbidden' || kind === 'rate_limited';
  const causeMessage = isServerError
    ? t('errors.server')
    : kind === 'forbidden'
      ? t('errors.forbidden')
      : kind === 'rate_limited'
        ? t('errors.rateLimited')
        : t('errors.network');
  // Un `message` propio no oculta un 403, un 429 ni un 5xx: esas causas tienen su texto y su acción.
  const displayMessage = !isOnline ? t('errors.offline') : hasKnownCause ? causeMessage : message || causeMessage;

  return (
    <ErrorStateView
      title={displayTitle}
      message={displayMessage}
      requestId={requestId ?? getRequestId(error)}
      requestIdLabel={t('errors.requestId')}
      onRetry={onRetry}
      retryLabel={t('common.retry')}
      headingLevel="h3"
      className={`my-4 ${className}`}
    />
  );
};
