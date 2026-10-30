import React, { forwardRef } from 'react';
import { Icon } from './Icon';

export interface CheckboxProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label?: React.ReactNode;
  description?: React.ReactNode;
  error?: boolean;
}

export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(
  ({ className = '', label, description, error = false, id, disabled, checked, ...props }, ref) => {
    const generatedId = React.useId();
    const inputId = id || generatedId;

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
          <Icon 
            name="Check" 
            size="sm" 
            strokeWidth={3}
            className="text-white absolute pointer-events-none opacity-0 peer-checked:opacity-100 transition-opacity" 
          />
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

