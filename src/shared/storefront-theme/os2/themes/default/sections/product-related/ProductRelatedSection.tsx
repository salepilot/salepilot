import React from 'react';
import { useTranslation } from '@/shared/i18n';
import { ProductGrid } from '@/shared/ui/commerce/organisms/ProductGrid';
import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import { readNumber, readText } from '../../../../renderer/settings';
import type { SectionComponentProps } from '../../../../renderer/types';

/** Productos de la misma categoría, ya cargados por la ficha. Sin catálogo no se pinta la sección. */
export const ProductRelatedSection: React.FC<SectionComponentProps> = ({ settings, data, headingLevel }) => {
  const { t } = useTranslation();
  const limit = Math.round(readNumber(settings, 'limit', 4));
  const products = data.products.slice(0, limit);
  if (products.length === 0) return null;

  const heading = readText(settings, 'heading') || t('storefront.product.relatedProducts');
  const Heading = headingLevel === 1 ? 'h1' : 'h2';

  return (
    <section className="space-y-6 border-t pt-10" aria-label={heading}>
      <Heading className="text-xl font-bold text-[var(--color-text)]">{heading}</Heading>
      <ProductGrid products={products} gridClassName={RESPONSIVE_GRID.storeCatalog} />
    </section>
  );
};
