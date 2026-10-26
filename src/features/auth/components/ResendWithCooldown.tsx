import React, { useState, useEffect } from 'react';
import { Button } from '@/shared/ui';
import { apiClient } from '@/shared/api';
import { RefreshCw, CheckCircle2 } from 'lucide-react';

interface ResendWithCooldownProps {
  email?: string;
  cooldownSeconds?: number;
}

export const ResendWithCooldown: React.FC<ResendWithCooldownProps> = ({
  email,
  cooldownSeconds = 60,
}) => {
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const interval = setInterval(() => {
      setSecondsLeft((prev) => prev - 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [secondsLeft]);

  const handleResend = async () => {
    if (!email || secondsLeft > 0 || isLoading) return;
    setIsLoading(true);
    setMessage(null);

    try {
      const response = await apiClient.POST('/auth/resend-verification', {
        body: { email },
      });

      const feedback = response.data?.message || 'Si la cuenta requiere verificación, se ha reenviado el mensaje.';
      setMessage(feedback);
      setSecondsLeft(cooldownSeconds);
    } catch {
      setMessage('Si la cuenta requiere verificación, se ha reenviado el mensaje.');
      setSecondsLeft(cooldownSeconds);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-2 text-center pt-2">
      {message && (
        <div
          role="status"
          className="p-2.5 bg-emerald-50 text-emerald-800 text-xs rounded-xl flex items-center justify-center gap-1.5 border border-emerald-200"
        >
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>{message}</span>
        </div>
      )}

      {secondsLeft > 0 ? (
        <p className="text-xs text-[var(--color-text-muted)]">
          Puedes solicitar un nuevo enlace en{' '}
          <span className="font-bold text-[var(--color-text)]">{secondsLeft} segundos</span>
        </p>
      ) : (
        <Button
          variant="outline"
          size="sm"
          onClick={handleResend}
          isLoading={isLoading}
          disabled={!email || isLoading}
          className="w-full text-xs"
        >
          <RefreshCw className="w-3.5 h-3.5 mr-1.5" />
          <span>Reenviar correo de verificación</span>
        </Button>
      )}
    </div>
  );
};
