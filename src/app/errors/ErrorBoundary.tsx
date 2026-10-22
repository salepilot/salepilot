import { Component, ErrorInfo, ReactNode } from 'react';
import { Button } from '@/shared/ui';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error?: Error | undefined;
  errorInfo?: ErrorInfo | undefined;
}

export class ErrorBoundary extends Component<Props, State> {
  public override state: State = {
    hasError: false,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public override componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    // In production this would report to monitoring service
    void error;
    void errorInfo;
  }

  public handleReset = (): void => {
    this.setState({ hasError: false, error: undefined, errorInfo: undefined });
    window.location.reload();
  };

  public override render(): ReactNode {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-950 p-6">
          <div className="max-w-md w-full bg-white dark:bg-gray-900 rounded-2xl shadow-xl p-8 border border-gray-100 dark:border-gray-800 text-center space-y-4">
            <div className="w-16 h-16 bg-red-100 dark:bg-red-950/50 rounded-full flex items-center justify-center mx-auto text-red-600 dark:text-red-400 text-2xl font-bold">
              !
            </div>
            <h1 className="text-xl font-bold text-gray-900 dark:text-white">
              Ha ocurrido un error inesperado
            </h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              {this.state.error?.message || 'Lo sentimos, la aplicación no pudo procesar la solicitud.'}
            </p>
            <Button onClick={this.handleReset} className="w-full">
              Recargar página
            </Button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
