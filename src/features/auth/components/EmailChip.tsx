import { Button, Icon } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';

interface EmailChipProps {
  email: string;
  /** `verified`: el servidor ya comprobó el correo. `entered`: solo se escribió; no se afirma nada más. */
  status: 'verified' | 'entered';
  onChange: () => void;
  disabled?: boolean;
}

/**
 * Fila con el correo con el que se está trabajando y la salida para corregirlo. El estado se dice con
 * texto e icono (no solo color) y el control mide al menos 44 px; el correo largo se parte, no se corta.
 */
export const EmailChip = ({ email, status, onChange, disabled = false }: EmailChipProps) => {
  const { t } = useTranslation();
  const isVerified = status === 'verified';

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3">
      <span
        aria-hidden="true"
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
          isVerified ? 'bg-[var(--color-success-bg)] text-[var(--color-success-text)]' : 'bg-[var(--color-surface)] text-[var(--color-text-muted)]'
        }`}
      >
        <Icon name={isVerified ? 'CircleCheck' : 'Mail'} size={18} />
      </span>
      <div className="min-w-0 flex-1 basis-40">
        <p className="text-xs font-medium text-[var(--color-text-muted)]">
          {t(isVerified ? 'auth.signup.emailVerified' : 'auth.signup.emailEntered')}
        </p>
        <p className="break-all text-sm font-semibold text-[var(--color-text)]">{email}</p>
      </div>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={onChange}
        disabled={disabled}
        aria-label={t('auth.signup.changeEmail')}
        className="min-h-[44px] shrink-0"
      >
        <Icon name="Pencil" size={14} />
        <span>{t('auth.access.change')}</span>
      </Button>
    </div>
  );
};
