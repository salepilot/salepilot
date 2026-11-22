import { useEffect, useState } from 'react';
import { Button } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { MethodIcon } from './MethodIcon';
import { isGoogleAuthEnabled, startGoogleAuth, type GoogleIntent } from '../model/google';

interface GoogleAuthSectionProps {
  intent: GoogleIntent;
  layout?: 'provider-first' | 'provider-alternative' | undefined;
  disabled?: boolean | undefined;
  /** Avisa al formulario hermano para que deshabilite sus acciones mientras se redirige a Google. */
  onBusyChange?: ((isBusy: boolean) => void) | undefined;
}

/** «Continuar con Google» y el separador «o». No renderiza nada si la bandera está apagada. */
export const GoogleAuthSection = ({ intent, layout = 'provider-first', disabled = false, onBusyChange }: GoogleAuthSectionProps) => {
  const { t } = useTranslation();
  const [isRedirecting, setIsRedirecting] = useState(false);

  /** Si el navegador restaura la pantalla desde la caché (volver desde Google), se libera el botón. */
  useEffect(() => {
    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted) setIsRedirecting(false);
    };
    window.addEventListener('pageshow', handlePageShow);
    return () => window.removeEventListener('pageshow', handlePageShow);
  }, []);

  useEffect(() => {
    onBusyChange?.(isRedirecting);
  }, [isRedirecting, onBusyChange]);

  if (!isGoogleAuthEnabled()) return null;

  const handleClick = () => {
    setIsRedirecting(true);
    startGoogleAuth(intent);
  };

  const separator = (
    <div className="flex items-center gap-3 text-xs text-[var(--color-text-muted)]" aria-hidden="true">
      <span className="h-px flex-1 bg-[var(--color-border)]" />
      <span>{t('auth.access.or')}</span>
      <span className="h-px flex-1 bg-[var(--color-border)]" />
    </div>
  );

  return (
    <div className="space-y-4">
      {layout === 'provider-alternative' && separator}
      <Button
        type="button"
        variant="outline"
        fullWidth
        disabled={disabled || isRedirecting}
        isLoading={isRedirecting}
        onClick={handleClick}
      >
        <span className="inline-flex items-center gap-2">
          <MethodIcon method="google" />
          {t('auth.access.google')}
        </span>
      </Button>
      {layout === 'provider-first' && separator}
    </div>
  );
};
