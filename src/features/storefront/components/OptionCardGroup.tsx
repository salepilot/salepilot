import React, { useId } from 'react';
import type { UseFormRegisterReturn } from 'react-hook-form';
import { Skeleton } from '@/shared/ui';

export interface OptionCard {
  id: string;
  value: string;
  title: string;
  description?: string | undefined;
  trailing?: string | undefined;
}

interface OptionCardGroupProps {
  legend: string;
  register: UseFormRegisterReturn;
  options: readonly OptionCard[];
  isLoading?: boolean;
  emptyMessage: string;
  loadingMessage: string;
  error?: string | undefined;
}

/**
 * Grupo de opciones con radios. Ninguna opción viene preseleccionada: la persona elige
 * conociendo antes el costo y el plazo (evita opciones preseleccionadas que perjudiquen).
 */
export const OptionCardGroup: React.FC<OptionCardGroupProps> = ({
  legend,
  register,
  options,
  isLoading = false,
  emptyMessage,
  loadingMessage,
  error,
}) => {
  const errorId = useId();

  return (
    <fieldset className="space-y-3" aria-describedby={error ? errorId : undefined} aria-busy={isLoading}>
      <legend className="text-base font-bold text-[var(--color-text)] mb-1">{legend}</legend>

      {isLoading ? (
        <div role="status" className="space-y-2">
          <span className="sr-only">{loadingMessage}</span>
          <Skeleton className="h-16 w-full rounded-xl" />
          <Skeleton className="h-16 w-full rounded-xl" />
        </div>
      ) : options.length === 0 ? (
        <p className="text-sm text-[var(--color-text-muted)]">{emptyMessage}</p>
      ) : (
        options.map((option) => (
          <label
            key={option.id}
            htmlFor={`${register.name}-${option.id}`}
            className="flex items-start gap-3 p-4 min-h-[56px] rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] cursor-pointer has-[:checked]:border-[var(--color-primary)] has-[:checked]:ring-2 has-[:checked]:ring-[var(--color-primary)] has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[var(--color-primary)]"
          >
            <input
              id={`${register.name}-${option.id}`}
              type="radio"
              value={option.value}
              className="mt-1 h-4 w-4 shrink-0 accent-[var(--color-primary)]"
              {...register}
            />
            <span className="flex-1 min-w-0">
              <span className="block text-sm font-semibold text-[var(--color-text)]">{option.title}</span>
              {option.description && (
                <span className="block text-xs text-[var(--color-text-muted)] mt-0.5">{option.description}</span>
              )}
            </span>
            {option.trailing && (
              <span className="text-sm font-bold text-[var(--color-text)] shrink-0">{option.trailing}</span>
            )}
          </label>
        ))
      )}

      {error && (
        <p id={errorId} role="alert" className="text-xs font-medium text-[var(--color-danger)]">
          {error}
        </p>
      )}
    </fieldset>
  );
};
