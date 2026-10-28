import { WifiOff, RefreshCw } from 'lucide-react';
import { Button, Card } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';

export const OfflinePage = () => {
  const { t } = useTranslation();

  return (
    <div className="min-h-[70vh] flex items-center justify-center p-4">
      <Card className="max-w-md w-full p-8 text-center space-y-6">
        <WifiOff size={40} aria-hidden="true" className="mx-auto text-[var(--color-text-muted)]" />
        <div className="space-y-2" role="alert">
          <h1 className="text-2xl font-bold text-[var(--color-text)]">{t('errorPages.offline.title')}</h1>
          <p className="text-sm text-[var(--color-text-muted)] leading-relaxed">{t('errorPages.offline.body')}</p>
        </div>
        <Button variant="primary" fullWidth onClick={() => window.location.reload()}>
          <RefreshCw size={16} aria-hidden="true" className="mr-1.5" />
          <span>{t('errorPages.offline.retry')}</span>
        </Button>
      </Card>
    </div>
  );
};
