import React, { forwardRef } from 'react';

export interface SwitchProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label?: React.ReactNode;
  description?: React.ReactNode;
  error?: boolean;
}

export const Switch = forwardRef<HTMLInputElement, SwitchProps>(
  ({ className = '', label, description, error = false, id, disabled, checked, ...props }, ref) => {
    const generatedId = React.useId();
    const switchId = id || generatedId;

    return (
      <div className="flex items-center justify-between gap-4 min-h-[44px] py-1 select-none">
        {(label || description) && (
          <label htmlFor={switchId} className="cursor-pointer text-sm flex-1">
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
        <div className="relative inline-flex items-center shrink-0">
          <input
            type="checkbox"
            role="switch"
            ref={ref}
            id={switchId}
            disabled={disabled}
            checked={checked}
            aria-checked={checked}
            aria-invalid={error ? true : undefined}
            className="peer sr-only"
            {...props}
          />
          {/* Es una etiqueta del input: sin ella, el track visible no recibe clics ni toques cuando no hay `label`. */}
          {/* eslint-disable-next-line jsx-a11y/label-has-associated-control -- pista visual del interruptor: su nombre accesible es el de la etiqueta de arriba, no se repite aquí */}
          <label
            htmlFor={switchId}
            className={`block w-12 h-7 rounded-full bg-[var(--color-border-strong)] peer-checked:bg-[var(--color-primary)] peer-checked:[&>span]:translate-x-6 transition-colors duration-200 cursor-pointer peer-disabled:opacity-50 peer-disabled:cursor-not-allowed peer-focus-visible:ring-2 peer-focus-visible:ring-offset-2 peer-focus-visible:ring-[var(--color-primary)] ${className}`}
          >
            <span className="block w-5 h-5 bg-white rounded-full shadow-sm transform transition-transform duration-200 translate-x-1 translate-y-1" />
          </label>
        </div>
      </div>
    );
  }
);

