import React from 'react';
import { Icon } from '../../atoms/Icon';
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
        {type === 'no-results' ? <Icon name="SearchX" size={48} /> : <Icon size="3xl" name="CircleCheck" className="text-[var(--color-success)]" />}
      </div>
      <h2 className="text-xl font-bold">{title}</h2>
      {description && <p className="text-[var(--color-text-muted)]">{description}</p>}
      {type === 'no-results' && actionLabel && onRetry && (
        <Button onClick={onRetry}><Icon name="ArrowRight" size="sm" />{actionLabel}</Button>
      )}
    </div>
  );
};
