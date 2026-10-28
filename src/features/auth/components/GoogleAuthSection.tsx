import { Button } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { MethodIcon } from './MethodIcon';
import { isGoogleAuthEnabled, startGoogleAuth, type GoogleIntent } from '../model/google';

interface GoogleAuthSectionProps {
  intent: GoogleIntent;
  disabled?: boolean;
}

/** «Continuar con Google» y el separador «o». No renderiza nada si la bandera está apagada. */
export const GoogleAuthSection = ({ intent, disabled = false }: GoogleAuthSectionProps) => {
  const { t } = useTranslation();
  if (!isGoogleAuthEnabled()) return null;

  return (
    <div className="space-y-4">
      <Button type="button" variant="outline" fullWidth disabled={disabled} onClick={() => startGoogleAuth(intent)}>
        <span className="inline-flex items-center gap-2">
          <MethodIcon method="google" />
          {t('auth.access.google')}
        </span>
      </Button>
      <div className="flex items-center gap-3 text-xs text-[var(--color-text-muted)]" aria-hidden="true">
        <span className="h-px flex-1 bg-[var(--color-border)]" />
        <span>{t('auth.access.or')}</span>
        <span className="h-px flex-1 bg-[var(--color-border)]" />
      </div>
    </div>
  );
};
