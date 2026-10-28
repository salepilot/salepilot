import { useRealtime } from '../RealtimeContext';
import { useTranslation } from '@/shared/i18n';

export const RealtimeStatusBanner = () => {
  const { t } = useTranslation();
  const { status } = useRealtime();

  if (status === 'connected' || status === 'connecting') {
    return null;
  }

  const isReconnecting = status === 'reconnecting';
  const text = isReconnecting ? t('realtime.reconnecting') : t('realtime.offline');

  return (
    <div
      role="status"
      aria-live="polite"
      className="bg-[var(--color-warning-bg)] text-[var(--color-warning-text)] px-4 py-1.5 text-xs font-medium text-center shadow-sm flex items-center justify-center gap-2"
    >
      <span aria-hidden="true" className="inline-block w-2 h-2 rounded-full bg-[var(--color-warning-text)] animate-pulse" />
      <span>{text}</span>
    </div>
  );
};
