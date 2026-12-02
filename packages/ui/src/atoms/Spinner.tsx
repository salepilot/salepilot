import React from 'react';

import { useTranslation } from '../i18n/index';
import { SPINNER_SIZES } from './atoms.styles';

export interface SpinnerProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  label?: string;
}

export const Spinner: React.FC<SpinnerProps> = ({
  size = 'md',
  className = '',
  label,
}) => {
  const { t } = useTranslation();
  const text = label ?? t('common.loading');
  return (
    <div
      role="status"
      aria-label={text}
      className={`inline-block border-current border-t-transparent text-[var(--color-primary)] rounded-full animate-spin ${SPINNER_SIZES[size]} ${className}`}
    >
      <span className="sr-only">{text}</span>
    </div>
  );
};
