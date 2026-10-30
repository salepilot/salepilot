import React from 'react';
import { CheckCircle2, SearchX } from 'lucide-react';
import { Button } from '../../atoms/Button';
import { Icon } from '../../atoms/Icon';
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
        <Icon 
          icon={type === 'no-results' ? SearchX : CheckCircle2} 
          size="xl" 
          variant={type === 'success' ? 'success' : 'muted'} 
        />
      </div>
      <h2 className="text-xl font-bold">{title}</h2>
      {description && <p className="text-[var(--color-text-muted)]">{description}</p>}
      {type === 'no-results' && actionLabel && onRetry && (
        <Button onClick={onRetry}>{actionLabel}</Button>
      )}
    </div>
  );
};
