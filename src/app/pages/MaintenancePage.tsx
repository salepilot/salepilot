import { useEffect, useRef } from 'react';
import { useTranslation } from '@/shared/i18n';
import { formatDateTime } from '@/shared/i18n/formatters';
import { BrandLogo, Button, Card, Icon, TextLink } from '@/shared/ui';
import type { MaintenanceWindow } from '@/app/surface';

interface MaintenancePageProps {
  maintenance?: MaintenanceWindow;
  /** Referencia del error 503, si lo hubo. */
  requestId?: string;
  /** Segundos que pidió el servidor para reintentar. */
  retryAfterSeconds?: number;
  onRetry: () => void;
}

const formatWindow = (startsAt?: string, endsAt?: string): string | null => {
  const format = (value: string) => formatDateTime(new Date(value), { dateStyle: 'medium', timeStyle: 'short' });
  if (startsAt && endsAt) return `${format(startsAt)} — ${format(endsAt)}`;
  if (startsAt) return format(startsAt);
  return null;
};

/**
 * Estado de servicio no disponible o mantenimiento. Es una página completa, no una barra: la app
 * no se puede usar. El aviso previo de una ventana programada vive en `NoticeBar`.
 */
export const MaintenancePage = ({ maintenance, requestId, retryAfterSeconds, onRetry }: MaintenancePageProps) => {
  const { t } = useTranslation();
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
  }, []);

  const windowText = formatWindow(maintenance?.startsAt, maintenance?.endsAt);

  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-[var(--color-surface-subtle)] p-4 safe-padding-bottom">
      <Card className="w-full max-w-lg p-6 sm:p-8 text-center space-y-4">
        <BrandLogo variant="full" className="mx-auto h-10 w-[168px]" />
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--color-warning-bg)] text-[var(--color-warning-text)]">
          <Icon name="Wrench" size={24} />
        </span>
        <h1 ref={headingRef} tabIndex={-1} className="text-2xl font-extrabold text-[var(--color-text)] outline-none">
          {t('maintenance.title')}
        </h1>
        <p className="text-sm leading-relaxed text-[var(--color-text-muted)]">
          {maintenance?.message || t('maintenance.description')}
        </p>
        {windowText && (
          <p className="text-xs font-semibold text-[var(--color-text)]">
            {t('maintenance.window', { window: windowText })}
          </p>
        )}
        {retryAfterSeconds !== undefined && (
          <p className="text-xs text-[var(--color-text-muted)]">
            {t('maintenance.retryAfter', { seconds: retryAfterSeconds })}
          </p>
        )}
        {requestId && (
          <p className="text-[11px] text-[var(--color-text-subtle)]">
            {t('maintenance.requestId', { requestId })}
          </p>
        )}
        <div className="flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Button variant="primary" onClick={onRetry}>
            <Icon name="RefreshCw" size={16} />
            <span>{t('maintenance.retry')}</span>
          </Button>
          {maintenance?.statusUrl && (
            <TextLink href={maintenance.statusUrl} external underline="always" className="text-xs">
              {t('maintenance.status')}
            </TextLink>
          )}
        </div>
      </Card>
    </div>
  );
};
