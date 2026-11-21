import React from 'react';
import type { Product } from '@/shared/commerce/types';
import { useTranslation } from '@/shared/i18n';
import { ProductSpecifications } from '@/shared/ui/commerce/molecules/ProductSpecifications';
import { SafeHtml } from '@/shared/ui/atoms/SafeHtml';

/** Descripción (HTML saneado) y tabla de especificaciones de la ficha clásica. */
export const ProductDescriptionSection: React.FC<{ product: Product }> = ({ product }) => {
  const { t } = useTranslation();
  return (
    <div className="space-y-6 pt-10">
      <h2 className="text-xl font-bold text-[var(--color-text)]">{t('storefront.product.description')}</h2>
      {product.descriptionHtml ? (
        <div className="prose prose-blue max-w-none text-[var(--color-text)] bg-[var(--color-surface)] p-6 rounded-2xl border">
          <SafeHtml html={product.descriptionHtml} />
        </div>
      ) : (
        <p className="text-[var(--color-text-muted)] italic">{t('storefront.product.noDescription')}</p>
      )}

      {/* Specs Table if exists */}
      {product.specifications && product.specifications.length > 0 && (
        <div className="space-y-4 pt-4">
          <h3 className="text-lg font-bold text-[var(--color-text)]">{t('storefront.product.specifications')}</h3>
          <ProductSpecifications
            title={t('storefront.product.specifications')}
            rows={product.specifications}
          />
        </div>
      )}
    </div>
  );
};
