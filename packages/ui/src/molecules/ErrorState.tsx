import { RefreshCw, TriangleAlert } from 'lucide-react';
import { Button } from '../atoms/Button';

export interface ErrorStateProps {
  /** Título ya traducido según la causa (sin conexión, servidor, genérico). */
  title: string;
  /** Mensaje ya traducido según la causa; nunca el texto crudo del servidor. */
  message: string;
  /** Id de solicitud del servidor para soporte; si llega, se muestra con `requestIdLabel`. */
  requestId?: string | undefined;
  /** Etiqueta del id de solicitud («ID de solicitud»). */
  requestIdLabel: string;
  onRetry?: (() => void) | undefined;
  /** Texto del botón de reintento («Reintentar»); obligatorio si hay `onRetry`. */
  retryLabel?: string | undefined;
  /** Nivel del título según la jerarquía de la pantalla (por defecto `h2`). */
  headingLevel?: 'h2' | 'h3' | undefined;
  className?: string | undefined;
}

/**
 * Estado de error presentacional, compartido por el panel y el Control Plane: icono, título, mensaje, `requestId`
 * visible y reintento (icono + texto). Cada app decide los textos según la causa (`classifyError`).
 */
export const ErrorState = ({
  title,
  message,
  requestId,
  requestIdLabel,
  onRetry,
  retryLabel,
  headingLevel = 'h2',
  className = '',
}: ErrorStateProps) => {
  const Heading = headingLevel;
  return (
    <div
      role="alert"
      className={`flex flex-col items-center justify-center rounded-2xl border border-[var(--color-danger)]/20 bg-[var(--color-danger-bg)] p-6 text-center text-[var(--color-text)] ${className}`}
    >
      <div className="mb-3 flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-[var(--color-danger)]/30 bg-[var(--color-surface)] text-[var(--color-danger)]">
        <TriangleAlert className="h-6 w-6" aria-hidden="true" />
      </div>
      <Heading className="mb-1 text-base font-semibold text-[var(--color-text)]">{title}</Heading>
      <p className="mb-3 max-w-md text-sm text-[var(--color-text-muted)]">{message}</p>
      {requestId ? (
        <p className="mb-4 max-w-full break-all rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1 font-mono text-xs text-[var(--color-text-subtle)]">
          {requestIdLabel}: {requestId}
        </p>
      ) : null}
      {onRetry ? (
        <Button variant="danger" size="sm" onClick={onRetry}>
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          {retryLabel}
        </Button>
      ) : null}
    </div>
  );
};
