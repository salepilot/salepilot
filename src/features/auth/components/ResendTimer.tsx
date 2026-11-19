import { useEffect, useState } from 'react';
import { Button, Icon } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';

export const RESEND_COOLDOWN_SECONDS = 30;
const TICK_MS = 1000;

interface ResendTimerProps {
  onResend: () => void | Promise<void>;
  /** Segundos de espera; el servidor puede imponer más con Retry-After. */
  cooldownSeconds?: number;
  disabled?: boolean;
}

/** Botón de reenvío con cuenta regresiva visible. Arranca bloqueado porque el código acaba de enviarse. */
export const ResendTimer = ({ onResend, cooldownSeconds = RESEND_COOLDOWN_SECONDS, disabled = false }: ResendTimerProps) => {
  const { t } = useTranslation();
  const [remaining, setRemaining] = useState(cooldownSeconds);
  const [isResending, setIsResending] = useState(false);

  useEffect(() => {
    if (remaining <= 0) return;
    const timer = window.setTimeout(() => setRemaining((seconds) => seconds - 1), TICK_MS);
    return () => window.clearTimeout(timer);
  }, [remaining]);

  const handleClick = async () => {
    setIsResending(true);
    try {
      await onResend();
    } finally {
      setIsResending(false);
      setRemaining(cooldownSeconds);
    }
  };

  if (remaining > 0) {
    return <p className="text-xs text-[var(--color-text-muted)]">{t('auth.signup.resendIn', { seconds: remaining })}</p>;
  }

  return (
    <Button type="button" variant="ghost" onClick={() => void handleClick()} disabled={disabled} isLoading={isResending}><Icon name="RotateCw" size="sm" />
      {t('auth.signup.resend')}
    </Button>
  );
};
