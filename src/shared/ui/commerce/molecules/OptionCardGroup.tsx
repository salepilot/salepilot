import React, { useId } from 'react';
import type { UseFormRegisterReturn } from 'react-hook-form';
import { Skeleton } from '../../atoms/Skeleton';
import { Icon } from '../../atoms/Icon';

export interface OptionCard {
  id: string;
  value: string;
  title: string;
  description?: string | undefined;
  trailing?: string | undefined;
  /** Miniatura decorativa (SVG con aria-hidden): con ella el grupo se muestra como galería de tarjetas. */
  preview?: React.ReactNode;
}

interface OptionCardGroupProps {
  /** Nombre del campo; también se usa para construir los ids de cada opción. */
  name: string;
  legend: string;
  options: readonly OptionCard[];
  /** Registro de React Hook Form. Si no se entrega, el grupo funciona como controlado. */
  register?: UseFormRegisterReturn | undefined;
  selectedValue?: string | undefined;
  onSelect?: ((value: string) => void) | undefined;
  isLoading?: boolean | undefined;
  emptyMessage: string;
  loadingMessage: string;
  error?: string | undefined;
}

/**
 * Grupo de opciones con radios nativos. Ninguna opción viene preseleccionada: la persona
 * elige conociendo antes el costo y el plazo (evita opciones preseleccionadas que perjudiquen).
 */
export const OptionCardGroup: React.FC<OptionCardGroupProps> = ({
  name,
  legend,
  options,
  register,
  selectedValue,
  onSelect,
  isLoading = false,
  emptyMessage,
  loadingMessage,
  error,
}) => {
  const errorId = useId();
  const isGallery = options.some((option) => option.preview);

  return (
    <fieldset className="space-y-3 border-none p-0 m-0" aria-describedby={error ? errorId : undefined} aria-busy={isLoading}>
      <legend className="text-base font-bold text-[var(--color-text)] mb-2">{legend}</legend>

      {isLoading ? (
        <div role="status" className="space-y-2">
          <span className="sr-only">{loadingMessage}</span>
          <Skeleton className="h-16 w-full rounded-xl" />
          <Skeleton className="h-16 w-full rounded-xl" />
        </div>
      ) : options.length === 0 ? (
        <p className="text-sm text-[var(--color-text-muted)]">{emptyMessage}</p>
      ) : (
        <div className="space-y-3">
        {options.map((option) => {
          const inputId = `${name}-${option.id}`;
          return (
            <label
              key={option.id}
              htmlFor={inputId}
              className={`${isGallery ? 'group relative items-center pr-12' : 'items-start'} flex gap-3 p-4 min-h-14 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] cursor-pointer has-[:checked]:border-[var(--color-primary)] has-[:checked]:ring-2 has-[:checked]:ring-[var(--color-primary)] has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[var(--color-primary)]`}
            >
              {option.preview && (
                <span aria-hidden="true" className="block w-24 shrink-0 overflow-hidden rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-surface-subtle)]">
                  {option.preview}
                </span>
              )}
              {isGallery && (
                <span aria-hidden="true" className="absolute right-3 top-1/2 hidden -translate-y-1/2 h-6 w-6 items-center justify-center rounded-full bg-[var(--color-primary)] text-[var(--color-primary-contrast)] group-has-[:checked]:flex">
                  <Icon name="Check" size={14} />
                </span>
              )}
              {register ? (
                <input
                  id={inputId}
                  type="radio"
                  value={option.value}
                  className={isGallery ? 'sr-only' : 'mt-1 h-4 w-4 shrink-0 accent-[var(--color-primary)]'}
                  {...register}
                />
              ) : (
                <input
                  id={inputId}
                  type="radio"
                  name={name}
                  value={option.value}
                  checked={selectedValue === option.value}
                  onChange={() => onSelect?.(option.value)}
                  className={isGallery ? 'sr-only' : 'mt-1 h-4 w-4 shrink-0 accent-[var(--color-primary)]'}
                />
              )}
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
          );
        })}
        </div>
      )}

      {error && (
        <p id={errorId} role="alert" className="text-xs font-medium text-[var(--color-danger)]">
          {error}
        </p>
      )}
    </fieldset>
  );
};
