import React from 'react';
import { Icon } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import { Button } from '@/shared/ui/atoms/Button';
import { Skeleton } from '@/shared/ui/atoms/Skeleton';

/** Esqueleto de la ficha con las dimensiones finales de galería e información. */
export const ProductDetailSkeleton: React.FC = () => {
  const { t } = useTranslation();
  return (
    <div className="space-y-10 animate-pulse" role="status" aria-busy="true">
      <span className="sr-only">{t('common.loading')}</span>
      <Skeleton className="h-6 w-48 rounded-lg" />
      <div className={RESPONSIVE_GRID.detail}>
        <Skeleton className="aspect-square w-full rounded-2xl" />
        <div className="flex flex-col gap-6">
          <div className="space-y-2">
            <Skeleton className="h-4 w-24 rounded-lg" />
            <Skeleton className="h-10 w-3/4 rounded-xl" />
          </div>
          <Skeleton className="h-20 w-full rounded-2xl" />
          <Skeleton className="h-48 w-full rounded-2xl" />
          <Skeleton className="h-12 w-full rounded-xl" />
        </div>
      </div>
    </div>
  );
};

interface ProductNotFoundProps {
  headingRef: React.Ref<HTMLHeadingElement>;
  onBack: () => void;
}

/** Producto inexistente (404): distinto del error de red. */
export const ProductNotFound: React.FC<ProductNotFoundProps> = ({ headingRef, onBack }) => {
  const { t } = useTranslation();
  return (
    <div className="text-center py-16 space-y-6">
      <div className="w-20 h-20 bg-[var(--color-surface-subtle)] text-[var(--color-text-subtle)] rounded-full flex items-center justify-center mx-auto">
        <Icon name="ShoppingBag" size={40} />
      </div>
      <h1 ref={headingRef} tabIndex={-1} className="text-2xl font-bold text-[var(--color-text)] focus:outline-none">
        {t('storefront.product.notFound')}
      </h1>
      <p className="text-[var(--color-text-muted)] max-w-md mx-auto">
        {t('storefront.product.notFoundDescription')}
      </p>
      <div className="flex justify-center gap-4">
        <Button variant="primary" onClick={onBack} className="flex items-center gap-2">
          <Icon name="ArrowLeft" size={16} />
          <span>{t('storefront.product.backToHome')}</span>
        </Button>
      </div>
    </div>
  );
};
