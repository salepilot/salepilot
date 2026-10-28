import React from 'react';
import { CheckCircle2, SearchX } from 'lucide-react';
import { Button } from '../../atoms/Button';
import { ErrorState } from '../../molecules/ErrorState';

interface ResultStatesProps {
  type: 'no-results' | 'error' | 'success';
  title: string;
  description?: string;
  onRetry?: () => void;
  actionLabel?: string;
  /** Error de la consulta: se usa para mostrar el requestId. */
  error?: unknown;
}

export const ResultStates: React.FC<ResultStatesProps> = ({
  type,
  title,
  description,
  onRetry,
  actionLabel,
  error,
}) => {
  if (type === 'error') {
    return (
      <ErrorState
        title={title}
        {...(description ? { message: description } : {})}
        error={error}
        {...(onRetry ? { onRetry } : {})}
      />
    );
  }

  return (
    <div className="flex flex-col items-center justify-center p-8 text-center gap-4">
      <div aria-hidden="true" className="text-[var(--color-text-muted)]">
        {type === 'no-results' ? <SearchX className="w-12 h-12" /> : <CheckCircle2 className="w-12 h-12 text-[var(--color-success)]" />}
      </div>
      <h2 className="text-xl font-bold">{title}</h2>
      {description && <p className="text-[var(--color-text-muted)]">{description}</p>}
      {type === 'no-results' && actionLabel && onRetry && (
        <Button onClick={onRetry}>{actionLabel}</Button>
      )}
    </div>
  );
};
