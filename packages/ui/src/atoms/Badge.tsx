import React from 'react';
import { BADGE_SIZES, BADGE_VARIANTS } from './atoms.styles';

export interface BadgeProps {
  children: React.ReactNode;
  variant?: 'success' | 'warning' | 'info' | 'danger' | 'neutral' | 'primary';
  size?: 'sm' | 'md';
  className?: string;
}

export const Badge: React.FC<BadgeProps> = ({
  children,
  variant = 'neutral',
  size = 'md',
  className = '',
}) => {
  return (
    <span
      className={`inline-flex items-center gap-1 font-medium rounded-full whitespace-nowrap ${BADGE_SIZES[size]} ${BADGE_VARIANTS[variant]} ${className}`}
    >
      {children}
    </span>
  );
};
