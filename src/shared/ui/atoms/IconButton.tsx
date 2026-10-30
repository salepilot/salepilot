/* eslint-disable i18next/no-literal-string */
import React from 'react';
import { Icon } from './Icon';
import { BUTTON_VARIANTS, ICON_BUTTON_BASE, ICON_BUTTON_DISPLAY_NAME, ICON_BUTTON_SIZES } from './atoms.styles';

export interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  'aria-label'?: string;
  variant?: 'primary' | 'secondary' | 'danger' | 'outline' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  isLoading?: boolean;
  icon?: React.ReactNode;
}

export const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(
  ({
    'aria-label': ariaLabel,
    children,
    icon,
    variant = 'ghost',
    size = 'md',
    isLoading = false,
    className = '',
    disabled,
    type = 'button',
    ...props
  }, ref) => {
    return (
      <button
        ref={ref}
        type={type}
        aria-label={ariaLabel}
        className={`${ICON_BUTTON_BASE} ${ICON_BUTTON_SIZES[size]} ${BUTTON_VARIANTS[variant]} ${className}`}
        disabled={disabled || isLoading}
        aria-busy={isLoading}
        {...props}
      >
        {isLoading ? (
          <Icon name="Loader2" size="md" className="animate-spin" aria-hidden="true" />
        ) : (
          children || icon
        )}
      </button>
    );
  }
);

IconButton.displayName = ICON_BUTTON_DISPLAY_NAME;
