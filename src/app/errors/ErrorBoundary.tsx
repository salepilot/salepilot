import { Component, createRef, ErrorInfo, ReactNode } from 'react';
import { Button, Icon } from '@/shared/ui';
import { t } from '@/shared/i18n';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
  /**
   * Al cambiar esta llave (p. ej. la ubicación del router) el aviso se retira y se vuelve a pintar la pantalla:
   * un error en una pantalla no queda pegado al navegar a otra.
   */
  resetKey?: unknown;
  /** `screen` ocupa toda la ventana (superficie sin marco); `inline` vive dentro del marco y conserva la navegación. */
  variant?: 'screen' | 'inline';
  /** Gancho de reporte: recibe el error y la pila de componentes; nunca se muestra a la persona. */
  onError?: (error: Error, errorInfo: ErrorInfo) => void;
}

interface State {
  hasError: boolean;
}

const HOME_PATH = '/';

/** Aísla fallos de render. No muestra el mensaje técnico al usuario. */
export class ErrorBoundary extends Component<Props, State> {
  public override state: State = { hasError: false };

  private readonly headingRef = createRef<HTMLHeadingElement>();

  public static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  public override componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    this.props.onError?.(error, errorInfo);
  }

  public override componentDidUpdate(prevProps: Props, prevState: State): void {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false });
      return;
    }
    // El aviso lleva el foco a su título para que lectores de pantalla y teclado lo encuentren.
    if (this.state.hasError && !prevState.hasError) this.headingRef.current?.focus({ preventScroll: true });
  }

  public handleRetry = (): void => {
    this.setState({ hasError: false });
  };

  public handleReload = (): void => {
    window.location.reload();
  };

  public handleHome = (): void => {
    window.location.assign(HOME_PATH);
  };

  public override render(): ReactNode {
    if (!this.state.hasError) return this.props.children;
    if (this.props.fallback) return this.props.fallback;

    const isScreen = (this.props.variant ?? 'screen') === 'screen';
    return (
      <div
        role="alert"
        className={`flex items-center justify-center p-6 ${isScreen ? 'min-h-screen bg-[var(--color-surface-subtle)]' : 'min-h-[50vh]'}`}
      >
        <div className="max-w-md w-full bg-[var(--color-surface)] rounded-2xl p-8 border border-[var(--color-border)] text-center space-y-4">
          <h1 ref={this.headingRef} tabIndex={-1} className="text-xl font-bold text-[var(--color-text)] outline-none">
            {t('errorPages.unexpected.title')}
          </h1>
          <p className="text-sm text-[var(--color-text-muted)]">{t('errorPages.unexpected.body')}</p>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button onClick={this.handleRetry} className="w-full"><Icon name="RefreshCw" size="sm" />
              {t('errorPages.unexpected.retry')}
            </Button>
            <Button variant="outline" onClick={this.handleHome} className="w-full"><Icon name="House" size="sm" />
              {t('errorPages.unexpected.home')}
            </Button>
          </div>
          <Button variant="ghost" onClick={this.handleReload} className="w-full">
            {t('errorPages.unexpected.reload')}
          </Button>
        </div>
      </div>
    );
  }
}
