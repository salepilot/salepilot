import { WifiOff, RefreshCw } from 'lucide-react';
import { Button, Card } from '@/shared/ui';

export const OfflinePage = () => {
  const handleRetry = () => {
    window.location.reload();
  };

  return (
    <div className="min-h-[70vh] flex items-center justify-center p-4">
      <Card className="max-w-md w-full p-8 text-center space-y-6 shadow-xl border-[var(--color-border)]">
        <div className="w-16 h-16 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 mx-auto flex items-center justify-center border border-[var(--color-border)]">
          <WifiOff size={32} />
        </div>

        <div className="space-y-2">
          <h1 className="text-2xl font-extrabold text-[var(--color-text)]">
            Sin conexión a Internet
          </h1>
          <p className="text-xs sm:text-sm text-[var(--color-text-muted)] leading-relaxed">
            Parece que has perdido la conexión de red. Verifica tu red Wi-Fi o datos móviles para continuar usando SalePilot.
          </p>
        </div>

        <div className="pt-2">
          <Button variant="primary" fullWidth onClick={handleRetry} className="text-xs">
            <RefreshCw size={16} className="mr-1.5" />
            <span>Reintentar conexión</span>
          </Button>
        </div>
      </Card>
    </div>
  );
};
