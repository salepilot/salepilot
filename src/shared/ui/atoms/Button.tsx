import React from 'react';
import { Loader2 } from 'lucide-react';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger' | 'outline' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  isLoading?: boolean;
  fullWidth?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
  children,
  variant = 'primary',
  size = 'md',
  isLoading = false,
  fullWidth = false,
  className = '',
  disabled,
  type = 'button',
  ...props
}) => {
  const baseStyles =
    "relative inline-flex items-center justify-center gap-2 whitespace-nowrap font-medium rounded-xl transition-colors duration-200 min-h-[44px] min-w-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[var(--color-primary)] disabled:opacity-50 disabled:cursor-not-allowed select-none active:scale-[0.98]";

  const sizes = {
    sm: "py-1.5 px-3 text-xs min-h-[44px]",
    md: "py-2.5 px-4 text-sm min-h-[44px]",
    lg: "py-3.5 px-6 text-base min-h-[48px]",
  };

  const variants = {
    primary:
      "bg-[var(--color-primary)] text-[var(--color-primary-contrast)] hover:bg-[var(--color-primary-hover)] shadow-sm",
    secondary:
      "bg-[var(--color-surface-subtle)] text-[var(--color-text)] hover:bg-[var(--color-surface-hover)] border border-[var(--color-border)]",
    danger:
      "bg-[var(--color-danger)] text-white hover:opacity-90 shadow-sm",
    outline:
      "bg-transparent border border-[var(--color-border)] text-[var(--color-text)] hover:bg-[var(--color-surface-hover)]",
    ghost:
      "bg-transparent text-[var(--color-text)] hover:bg-[var(--color-surface-hover)] shadow-none",
  };

  return (
    <button
      type={type}
      className={`${baseStyles} ${sizes[size]} ${variants[variant]} ${
        fullWidth ? 'w-full' : ''
      } ${className}`}
      disabled={disabled || isLoading}
      aria-busy={isLoading}
      {...props}
    >
      {isLoading && <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />}
      <span className="inline-flex items-center justify-center gap-2 text-center">
        {children}
      </span>
    </button>
  );
};
