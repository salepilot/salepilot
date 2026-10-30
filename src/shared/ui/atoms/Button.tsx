/* eslint-disable i18next/no-literal-string */
import React from 'react';
import { Icon } from './Icon';
import { BUTTON_BASE, BUTTON_SIZES, BUTTON_VARIANTS } from './atoms.styles';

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
  return (
    <button
      type={type}
      className={`${BUTTON_BASE} ${BUTTON_SIZES[size]} ${BUTTON_VARIANTS[variant]} ${
        fullWidth ? 'w-full' : ''
      } ${className}`}
      disabled={disabled || isLoading}
      aria-busy={isLoading}
      {...props}
    >
      {isLoading && <Icon name="Loader2" size="sm" className="animate-spin shrink-0" aria-hidden="true" />}
      <span className="inline-flex items-center justify-center gap-2 text-center">
        {children}
      </span>
    </button>
  );
};
