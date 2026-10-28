import React, { useState, useEffect } from 'react';
import { Button } from '@/shared/ui';
import { apiClient } from '@/shared/api';
import { useTranslation } from '@/shared/i18n';
import { RefreshCw, CheckCircle2 } from 'lucide-react';

interface ResendWithCooldownProps {
  email?: string;
  cooldownSeconds?: number;
}

const DEFAULT_COOLDOWN_SECONDS = 60;
const TICK_MS = 1000;

/** Reenvía el correo de verificación. La respuesta es siempre neutra para no revelar si el correo existe. */
export const ResendWithCooldown: React.FC<ResendWithCooldownProps> = ({ email, cooldownSeconds = DEFAULT_COOLDOWN_SECONDS }) => {
  const { t } = useTranslation();
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const interval = setInterval(() => setSecondsLeft((previous) => previous - 1), TICK_MS);
    return () => clearInterval(interval);
  }, [secondsLeft]);

  const handleResend = async () => {
    if (!email || secondsLeft > 0 || isLoading) return;
    setIsLoading(true);
    setMessage(null);
    try {
      const { data } = await apiClient.POST('/auth/resend-verification', { body: { email } });
      setMessage(data?.message || t('auth.resend.neutral'));
    } catch {
      setMessage(t('auth.resend.neutral'));
    } finally {
      setSecondsLeft(cooldownSeconds);
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-2 text-center pt-2">
      {message && (
        <p role="status" className="p-2.5 bg-[var(--color-success-bg)] text-[var(--color-success-text)] text-xs rounded-xl flex items-center justify-center gap-1.5">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{message}</span>
        </p>
      )}

      {secondsLeft > 0 ? (
        <p className="text-xs text-[var(--color-text-muted)]">{t('auth.resend.cooldown', { seconds: secondsLeft })}</p>
      ) : (
        <Button variant="outline" size="sm" onClick={() => void handleResend()} isLoading={isLoading} disabled={!email || isLoading} className="w-full text-xs">
          <RefreshCw className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
          <span>{t('auth.resend.button')}</span>
        </Button>
      )}
    </div>
  );
};
