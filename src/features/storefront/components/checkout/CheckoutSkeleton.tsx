import React from 'react';
import { Skeleton } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';

export const CheckoutSkeleton: React.FC = () => {
  const { t } = useTranslation();
  return (
  <div role="status" aria-busy="true" className={RESPONSIVE_GRID.split}>
    <span className="sr-only">{t('common.loading')}</span>
    <div className="space-y-4 lg:col-span-2">
      <Skeleton className="h-8 w-48 max-w-full rounded-lg" />
      <Skeleton className="h-12 w-full rounded-xl" />
      <Skeleton className="h-12 w-full rounded-xl" />
      <Skeleton className="h-12 w-full rounded-xl" />
      <Skeleton className="h-32 w-full rounded-xl" />
    </div>
    <Skeleton className="h-96 w-full rounded-2xl" />
  </div>
  );
};
