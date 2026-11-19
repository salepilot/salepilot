import { Button, Icon } from '@salepilot/ui';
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

/** Error con reintento y `requestId` visible. Nunca muestra el mensaje crudo del servidor: cada causa tiene su texto. */
export const ErrorState = ({ error, title, onRetry, className = '' }: ErrorStateProps) => {
  const online = useOnlineStatus();
  const kind = classifyError(error, online);
  const retryAfter = retryAfterOf(error);
  const requestId = getRequestId(error);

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
    <div
      role="alert"
      className={`flex flex-col items-center justify-center rounded-2xl border border-[var(--color-danger)]/20 bg-[var(--color-danger-bg)] p-6 text-center text-[var(--color-text)] ${className}`}
    >
      <div className="mb-3 flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[var(--color-surface)] text-[var(--color-danger)]">
        <Icon name="TriangleAlert" size="lg" />
      </div>
      <h2 className="mb-1 text-base font-semibold">{heading}</h2>
      <p className="mb-3 max-w-md text-sm text-[var(--color-text-muted)]">{message}</p>
      {requestId ? (
        <p className="mb-4 max-w-full break-all rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1 font-mono text-xs text-[var(--color-text-subtle)]">
          {t('errors.requestId')}: {requestId}
        </p>
      ) : null}
      {onRetry ? (
        <Button variant="danger" size="sm" onClick={onRetry}>
          <Icon name="RefreshCw" size="sm" />
          {t('common.retry')}
        </Button>
      ) : null}
    </div>
  );
};
