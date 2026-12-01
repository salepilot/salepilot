import React, { forwardRef } from 'react';
import { Check } from 'lucide-react';

export interface CheckboxProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label?: React.ReactNode;
  description?: React.ReactNode;
  error?: boolean;
}

export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(
  ({ className = '', label, description, error = false, id, disabled, checked, ...props }, ref) => {
    const generatedId = React.useId();
    const inputId = id || generatedId;

    // Sin texto visible (selección en tablas y tarjetas) el área táctil es de 44×44 px: el campo ocupa todo el cuadro
    // y la casilla de 24 px que se ve es un dibujo encima (WCAG 2.5.8).
    if (!label && !description) {
      return (
        <div className="relative flex h-11 w-11 shrink-0 items-center justify-center select-none">
          <input
            type="checkbox"
            ref={ref}
            id={inputId}
            disabled={disabled}
            checked={checked}
            aria-invalid={error ? true : undefined}
            className={`peer absolute inset-0 m-0 h-full w-full cursor-pointer appearance-none opacity-0 disabled:cursor-not-allowed ${className}`}
            {...props}
          />
          <span
            aria-hidden="true"
            className={`pointer-events-none flex h-6 w-6 items-center justify-center rounded-md border bg-[var(--color-surface)] transition-all peer-focus-visible:ring-2 peer-focus-visible:ring-offset-2 peer-focus-visible:ring-[var(--color-primary)] peer-checked:border-[var(--color-primary)] peer-checked:bg-[var(--color-primary)] peer-disabled:opacity-50 ${
              error ? 'border-[var(--color-danger)]' : 'border-[var(--color-border-strong)]'
            }`}
          />
          <Check className="pointer-events-none absolute h-4 w-4 stroke-[3] text-white opacity-0 transition-opacity peer-checked:opacity-100" />
        </div>
      );
    }

    return (
      <div className="flex items-start gap-3 min-h-[44px] py-1.5 select-none">
        <div className="relative flex items-center justify-center pt-0.5">
          <input
            type="checkbox"
            ref={ref}
            id={inputId}
            disabled={disabled}
            checked={checked}
            aria-invalid={error ? true : undefined}
            className={`peer appearance-none w-6 h-6 rounded-md border bg-[var(--color-surface)] transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[var(--color-primary)] disabled:opacity-50 disabled:cursor-not-allowed checked:bg-[var(--color-primary)] checked:border-[var(--color-primary)] ${
              error ? 'border-[var(--color-danger)]' : 'border-[var(--color-border-strong)]'
            } ${className}`}
            {...props}
          />
          <Check className="w-4 h-4 text-white absolute pointer-events-none opacity-0 peer-checked:opacity-100 stroke-[3] transition-opacity" />
        </div>
        {(label || description) && (
          <label htmlFor={inputId} className="cursor-pointer text-sm leading-tight flex-1 pt-1">
            {label && (
              <span className="font-medium text-[var(--color-text)] block">{label}</span>
            )}
            {description && (
              <span className="text-xs text-[var(--color-text-muted)] mt-0.5 block">
                {description}
              </span>
            )}
          </label>
        )}
      </div>
    );
  }
);

