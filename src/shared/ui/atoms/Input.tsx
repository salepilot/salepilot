import React, { forwardRef } from 'react';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  error?: boolean;
  startIcon?: React.ReactNode;
  endIcon?: React.ReactNode;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ className = '', error = false, startIcon, endIcon, disabled, id, ...props }, ref) => {
    return (
      <div className="relative flex items-center w-full">
        {startIcon && (
          <div className="absolute left-3.5 text-[var(--color-text-muted)] pointer-events-none flex items-center justify-center">
            {startIcon}
          </div>
        )}
        <input
          ref={ref}
          id={id}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          className={`w-full min-h-[44px] px-3.5 py-2.5 text-base bg-[var(--color-surface)] text-[var(--color-text)] border rounded-xl transition-colors duration-150 placeholder:text-[var(--color-text-subtle)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 disabled:opacity-50 disabled:bg-[var(--color-surface-subtle)] disabled:cursor-not-allowed ${
            startIcon ? 'pl-10' : ''
          } ${endIcon ? 'pr-10' : ''} ${
            error
              ? 'border-[var(--color-danger)] focus-visible:ring-[var(--color-danger)]'
              : 'border-[var(--color-border)] focus-visible:ring-[var(--color-primary)]'
          } ${className}`}
          {...props}
        />
        {endIcon && (
          <div className="absolute right-3.5 text-[var(--color-text-muted)] flex items-center justify-center pointer-events-none [&>button]:pointer-events-auto [&>a]:pointer-events-auto">
            {endIcon}
          </div>
        )}
      </div>
    );
  }
);

Input.displayName = 'Input';
