import React from 'react';
import { useTranslation } from '../../../../../../i18n/index';
import { SafeHtml } from '../../../../../../atoms/SafeHtml';
import { ProductSpecifications } from '../../../../../../commerce/molecules/ProductSpecifications';
import { readBoolean, readText } from '../../../../renderer/settings';
import type { SectionComponentProps } from '../../../../renderer/types';

/** Descripción y especificaciones del producto. El contenido viene del catálogo, nunca del editor. */
export const ProductDescriptionSection: React.FC<SectionComponentProps> = ({ settings, context, headingLevel }) => {
  const { t } = useTranslation();
  const product = context.product;
  if (!product) return null;

  const heading = readText(settings, 'heading') || t('storefront.product.description');
  const showSpecifications = readBoolean(settings, 'showSpecifications', true);
  const specifications = product.specifications ?? [];
  const Heading = headingLevel === 1 ? 'h1' : 'h2';

  return (
    <section className="space-y-6 pt-10">
      <Heading className="text-xl font-bold text-[var(--color-text)]">{heading}</Heading>
      {product.descriptionHtml ? (
        <div className="prose prose-blue max-w-none rounded-2xl border bg-[var(--color-surface)] p-6 text-[var(--color-text)]">
          <SafeHtml html={product.descriptionHtml} />
        </div>
      ) : (
        <p className="italic text-[var(--color-text-muted)]">{t('storefront.product.noDescription')}</p>
      )}

      {showSpecifications && specifications.length > 0 && (
        <div className="space-y-4 pt-4">
          <h3 className="text-lg font-bold text-[var(--color-text)]">{t('storefront.product.specifications')}</h3>
          <ProductSpecifications title={t('storefront.product.specifications')} rows={specifications} />
        </div>
      )}
    </section>
  );
};
