import type { ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { ErrorBoundary } from './ErrorBoundary';

interface RouteErrorBoundaryProps {
  children: ReactNode;
  /** `inline` dentro de un marco con navegación; `screen` en superficies sin marco. */
  variant?: 'screen' | 'inline';
}

/** Un `ErrorBoundary` que se reinicia al navegar (la llave es la ubicación del router). Va dentro del router. */
export const RouteErrorBoundary = ({ children, variant = 'inline' }: RouteErrorBoundaryProps) => {
  const location = useLocation();
  return <ErrorBoundary resetKey={location.key} variant={variant}>{children}</ErrorBoundary>;
};
