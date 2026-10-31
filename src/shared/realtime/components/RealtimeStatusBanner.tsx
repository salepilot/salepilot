import { useRealtime } from '../RealtimeContext';
import { useTranslation } from '@/shared/i18n';
import { NoticeBar } from '@/shared/ui/molecules/NoticeBar';

export const RealtimeStatusBanner = () => {
  const { t } = useTranslation();
  const { status } = useRealtime();

  if (status === 'connected' || status === 'connecting') {
    return null;
  }

  const isReconnecting = status === 'reconnecting';
  const text = isReconnecting ? t('realtime.reconnecting') : t('realtime.offline');

  return (
    <NoticeBar
      tone="warning"
      role="status"
      icon={<span className="inline-block h-2 w-2 rounded-full bg-current animate-pulse" />}
      message={text}
    />
  );
};
