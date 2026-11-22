import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Button } from '../atoms/Button';

import { useTranslation } from '@/shared/i18n';
import { getRequestId } from '@/shared/api/errors';
import { ApiError } from '@/shared/api/client';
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

export const ErrorState: React.FC<ErrorStateProps> = ({
  title,
  message,
  requestId,
  error,
  onRetry,
  className = '',
}) => {
  const { t } = useTranslation();
  const isOnline = useOnlineStatus();
  const status = error instanceof ApiError ? error.status : undefined;
  const isServerError = status !== undefined && status >= 500;
  const displayTitle = title || (!isOnline ? t('errors.offlineTitle') : isServerError ? t('errors.serverTitle') : t('errors.generic'));
  // El texto depende de la causa: sin conexión, servidor, permiso, límite o fallo de red.
  const hasKnownCause = isServerError || status === 403 || status === 429;
  const causeMessage = isServerError
    ? t('errors.server')
    : status === 403
      ? t('errors.forbidden')
      : status === 429
        ? t('errors.rateLimited')
        : t('errors.network');
  // Un `message` propio no oculta un 403, un 429 ni un 5xx: esas causas tienen su texto y su acción.
  const displayMessage = !isOnline ? t('errors.offline') : hasKnownCause ? causeMessage : message || causeMessage;
  const displayRequestId = requestId ?? getRequestId(error);

  return (
    <div
      role="alert"
      className={`flex flex-col items-center justify-center text-center p-6 rounded-2xl border border-[var(--color-danger)]/20 bg-[var(--color-danger-bg)] text-[var(--color-text)] my-4 ${className}`}
    >
      <div className="w-12 h-12 rounded-full bg-[var(--color-surface)] border border-[var(--color-danger)]/30 text-[var(--color-danger)] flex items-center justify-center mb-3 shrink-0">
        <AlertTriangle className="w-6 h-6" />
      </div>
      <h3 className="text-base font-semibold text-[var(--color-text)] mb-1">{displayTitle}</h3>
      <p className="text-sm text-[var(--color-text-muted)] max-w-md mb-3">{displayMessage}</p>

      {displayRequestId && (
        <p className="text-xs font-mono text-[var(--color-text-subtle)] bg-[var(--color-surface)] px-2.5 py-1 rounded-md border border-[var(--color-border)] mb-4">
          {t('errors.requestId')}: {displayRequestId}
        </p>
      )}

      {onRetry && (
        <Button variant="danger" size="sm" onClick={onRetry}>
          <RefreshCw className="w-4 h-4 mr-1.5" />
          {t('common.retry')}
        </Button>
      )}
    </div>
  );
};
