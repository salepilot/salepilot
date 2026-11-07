import React, { useEffect, useState } from 'react';
import { Badge, Icon } from '@/shared/ui';
import { formatRelativeTime, useTranslation } from '@/shared/i18n';

const CLOCK_TICK_MS = 60_000;
const DUE_NOW_THRESHOLD_MS = 60_000;

interface ResponseDueBadgeProps {
  /** Límite que calcula el servidor; `null` si no hay respuesta pendiente de una persona. */
  dueAt: Date | null;
}

/**
 * Plazo para responder al cliente. Una señal, un significado: «vence pronto» (aviso) o «vencida» (peligro).
 * El texto acompaña siempre al color. El reloj local solo decide cuándo repintar; el plazo lo define el servidor.
 */
export const ResponseDueBadge: React.FC<ResponseDueBadgeProps> = ({ dueAt }) => {
  const { t } = useTranslation();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!dueAt) return undefined;
    const timer = setInterval(() => setNow(Date.now()), CLOCK_TICK_MS);
    return () => clearInterval(timer);
  }, [dueAt]);

  if (!dueAt) return null;

  const remainingMs = dueAt.getTime() - now;
  const isOverdue = remainingMs <= -DUE_NOW_THRESHOLD_MS;
  const isDueNow = !isOverdue && remainingMs < DUE_NOW_THRESHOLD_MS;
  const when = isDueNow ? '' : formatRelativeTime(dueAt);
  const label = isDueNow
    ? t('conversations.responseDue.now')
    : isOverdue
      ? t('conversations.responseDue.overdue', { when })
      : t('conversations.responseDue.upcoming', { when });

  return (
    <Badge variant={isOverdue ? 'danger' : 'warning'} size="sm" className="gap-1">
      <Icon name="Clock" size={11} />
      {label}
    </Badge>
  );
};
