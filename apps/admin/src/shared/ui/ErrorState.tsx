import { ErrorState as ErrorStateView } from '@salepilot/ui';
import { classifyError, getRequestId, retryAfterOf } from '@/shared/api';
import { useOnlineStatus } from '@/shared/hooks';
import { t } from '@/shared/i18n';

export interface ErrorStateProps {
  /** Error de la consulta: de aquí salen la causa (red, permiso, límite, servidor) y el `requestId`. */
  error?: unknown;
  title?: string;
  onRetry?: () => void;
  className?: string;
}

/**
 * Error con reintento y `requestId` visible (vista en packages/ui, R10-CP-06). Nunca muestra el mensaje crudo del
 * servidor: cada causa tiene su texto del catálogo.
 */
export const ErrorState = ({ error, title, onRetry, className = '' }: ErrorStateProps) => {
  const online = useOnlineStatus();
  const kind = classifyError(error, online);
  const retryAfter = retryAfterOf(error);

  const heading =
    title ?? (kind === 'offline' ? t('errors.offlineTitle') : kind === 'server' ? t('errors.serverTitle') : t('errors.generic'));
  const message =
    kind === 'offline'
      ? t('errors.offline')
      : kind === 'server'
        ? t('errors.server')
        : kind === 'forbidden'
          ? t('errors.forbidden')
          : kind === 'rate_limited'
            ? retryAfter !== undefined
              ? t('errors.rateLimitedIn', { seconds: retryAfter })
              : t('errors.rateLimited')
            : t('errors.network');

  return (
    <ErrorStateView
      title={heading}
      message={message}
      requestId={getRequestId(error)}
      requestIdLabel={t('errors.requestId')}
      onRetry={onRetry}
      retryLabel={t('common.retry')}
      className={className}
    />
  );
};
