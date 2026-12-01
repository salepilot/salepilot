import { Component, ErrorInfo, ReactNode } from 'react';
import { Button, Icon } from '@/shared/ui';
import { t } from '@/shared/i18n';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
}

/** Aísla fallos de render. No muestra el mensaje técnico al usuario. */
export class ErrorBoundary extends Component<Props, State> {
  public override state: State = { hasError: false };

  public static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  public override componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    // Aquí se reportaría al servicio de monitoreo cuando exista.
    void error;
    void errorInfo;
  }

  public handleReload = (): void => {
    window.location.reload();
  };

  public override render(): ReactNode {
    if (!this.state.hasError) return this.props.children;
    if (this.props.fallback) return this.props.fallback;

    return (
      <div role="alert" className="min-h-screen flex items-center justify-center bg-[var(--color-surface-subtle)] p-6">
        <div className="max-w-md w-full bg-[var(--color-surface)] rounded-2xl p-8 border border-[var(--color-border)] text-center space-y-4">
          <h1 className="text-xl font-bold text-[var(--color-text)]">{t('errorPages.unexpected.title')}</h1>
          <p className="text-sm text-[var(--color-text-muted)]">{t('errorPages.unexpected.body')}</p>
          <Button onClick={this.handleReload} className="w-full"><Icon name="RefreshCw" size="sm" />
            {t('errorPages.unexpected.reload')}
          </Button>
        </div>
      </div>
    );
  }
}
