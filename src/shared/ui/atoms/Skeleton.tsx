import React from 'react';

import { useTranslation } from '@/shared/i18n';
import { SKELETON_BASE, SKELETON_VARIANTS } from './atoms.styles';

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
  const style: React.CSSProperties = {
    width: width !== undefined ? width : undefined,
    height: height !== undefined ? height : undefined,
  };

  return (
    <div
      role="status"
      aria-label={t('common.loading')}
      className={`${SKELETON_BASE} ${SKELETON_VARIANTS[variant]} ${className}`}
      style={style}
    />
  );
};
