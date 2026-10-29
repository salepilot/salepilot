import React from 'react';

import { useTranslation } from '@/shared/i18n';

export interface SkeletonProps {
  className?: string;
  variant?: 'text' | 'circular' | 'rectangular';
  width?: string | number;
  height?: string | number;
}

export const Skeleton: React.FC<SkeletonProps> = ({
  className = '',
  variant = 'rectangular',
  width,
  height,
}) => {
  const { t } = useTranslation();
  const base = "animate-pulse bg-[var(--color-border)]";
  const variants = {
    text: "h-4 w-full rounded",
    circular: "rounded-full",
    rectangular: "rounded-xl",
  };

  const style: React.CSSProperties = {
    width: width !== undefined ? width : undefined,
    height: height !== undefined ? height : undefined,
  };

  return (
    <div
      role="status"
      aria-label={t('common.loading')}
      className={`${base} ${variants[variant]} ${className}`}
      style={style}
    />
  );
};
