import React from 'react';
import { Button } from '../../atoms/Button';

interface ResultStatesProps {
  type: 'no-results' | 'error' | 'success';
  title: string;
  description?: string;
  onRetry?: () => void;
  actionLabel?: string;
}

export const ResultStates: React.FC<ResultStatesProps> = ({
  type,
  title,
  description,
  onRetry,
  actionLabel,
}) => {
  return (
    <div className="flex flex-col items-center justify-center p-8 text-center gap-4">
      <div className="text-4xl">
        {type === 'no-results' && '🔍'}
        {type === 'error' && '⚠️'}
        {type === 'success' && '✅'}
      </div>
      <h2 className="text-xl font-bold">{title}</h2>
      {description && <p className="text-gray-600">{description}</p>}
      {type === 'error' && onRetry && (
        <Button onClick={onRetry}>{actionLabel || 'Reintentar'}</Button>
      )}
      {type === 'no-results' && actionLabel && onRetry && (
        <Button onClick={onRetry}>{actionLabel}</Button>
      )}
    </div>
  );
};
