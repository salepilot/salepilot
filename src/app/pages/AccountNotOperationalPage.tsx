import { useEffect, useRef } from 'react';
import { useTranslation } from '@/shared/i18n';
import { usePageTitle } from '@/shared/navigation';
import { BrandLogo, Button, Card, Icon, TextLink } from '@/shared/ui';
import { ACCOUNT_SUPPORT_EMAIL } from './accountNotOperational.constants';

interface AccountNotOperationalPageProps {
  /** Referencia del error 403, si el servidor la dio. */
  requestId?: string;
  onRetry: () => void;
  /** Salida: cerrar la sesión. La pone quien monta la pantalla dentro de los proveedores de sesión. */
  onLogout?: () => void;
}

/**
 * Pantalla completa cuando la plataforma suspendió el negocio (403 `account_not_operational`): el panel no opera.
 * No muestra el motivo de la suspensión (es interno); da el canal de soporte y deja reintentar. Los datos se conservan.
 */
export const AccountNotOperationalPage = ({ requestId, onRetry, onLogout }: AccountNotOperationalPageProps) => {
  const { t } = useTranslation();
  const headingRef = useRef<HTMLHeadingElement>(null);

  usePageTitle(t('accountNotOperational.title'));
  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
  }, []);

  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-[var(--color-surface-subtle)] p-4 safe-padding-bottom">
      <Card className="w-full max-w-lg p-6 sm:p-8 text-center space-y-4">
        <BrandLogo variant="full" className="mx-auto h-10 w-[168px]" />
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--color-warning-bg)] text-[var(--color-warning-text)]">
          <Icon name="Lock" size={24} />
        </span>
        <h1 ref={headingRef} tabIndex={-1} className="text-2xl font-extrabold text-[var(--color-text)] outline-none">
          {t('accountNotOperational.title')}
        </h1>
        <p className="text-sm leading-relaxed text-[var(--color-text-muted)]">{t('accountNotOperational.description')}</p>
        {requestId && (
          <p className="text-xs text-[var(--color-text-muted)]">{t('accountNotOperational.requestId', { requestId })}</p>
        )}
        <div className="flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Button variant="primary" onClick={() => window.location.assign(`mailto:${ACCOUNT_SUPPORT_EMAIL}`)}>
            <Icon name="Mail" size={16} />
            <span>{t('accountNotOperational.support')}</span>
          </Button>
          <Button variant="secondary" onClick={onRetry}>
            <Icon name="RefreshCw" size={16} />
            <span>{t('accountNotOperational.retry')}</span>
          </Button>
        </div>
        {onLogout && (
          <Button variant="ghost" onClick={onLogout}>
            <Icon name="LogOut" size={16} />
            <span>{t('layout.logout')}</span>
          </Button>
        )}
        <TextLink href={`mailto:${ACCOUNT_SUPPORT_EMAIL}`} underline="always" className="text-xs">
          {ACCOUNT_SUPPORT_EMAIL}
        </TextLink>
      </Card>
    </div>
  );
};
