import { useEffect, useRef } from 'react';
import { Button, Card, Icon } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { useOnlineStatus } from '@/shared/hooks';

export const OfflinePage = () => {
  const { t } = useTranslation();
  const isOnline = useOnlineStatus();
  const h1Ref = useRef<HTMLHeadingElement>(null);

  const title = isOnline ? t('errorPages.offline.restoredTitle') : t('errorPages.offline.title');

  useEffect(() => {
    document.title = title;
    h1Ref.current?.focus({ preventScroll: true });
  }, [title]);

  return (
    <div className="min-h-[70vh] flex items-center justify-center p-4">
      <Card className="max-w-md w-full p-8 text-center space-y-6">
        <Icon
          name={isOnline ? 'Wifi' : 'WifiOff'}
          size={40}
          className={`mx-auto ${isOnline ? 'text-[var(--color-success-text)]' : 'text-[var(--color-text-muted)]'}`}
        />
        <div className="space-y-2" role={isOnline ? 'status' : 'alert'}>
          <h1 ref={h1Ref} tabIndex={-1} className="text-2xl font-bold text-[var(--color-text)] outline-none">
            {title}
          </h1>
          <p className="text-sm text-[var(--color-text-muted)] leading-relaxed">
            {isOnline ? t('errorPages.offline.restoredBody') : t('errorPages.offline.body')}
          </p>
        </div>
        <Button variant="primary" fullWidth onClick={() => window.location.reload()}>
          <Icon name={isOnline ? 'ArrowRight' : 'RefreshCw'} size={16} />
          <span>{isOnline ? t('errorPages.offline.continue') : t('errorPages.offline.retry')}</span>
        </Button>
      </Card>
    </div>
  );
};
