import React, { useId } from 'react';
import { useTranslation } from '@/shared/i18n';
import { storePath } from '@/shared/navigation/storePaths';
import { Icon } from '@/shared/ui/atoms/Icon';
import { LinkButton } from '@/shared/ui/atoms/LinkButton';
import { ACCENT_RULE_CLASS } from '@/shared/ui/commerce/atoms/appearanceImage.constants';
import { ProductGrid } from '@/shared/ui/commerce/organisms/ProductGrid';
import { ResultStates } from '@/shared/ui/commerce/organisms/ResultStates';
import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import { readBoolean, readNumber, readText } from '../../../../renderer/settings';
import type { SectionComponentProps } from '../../../../renderer/types';

/** Productos destacados: una sola carga de catálogo en la página y aquí solo se recorta y se pinta. */
export const FeaturedProductsSection: React.FC<SectionComponentProps> = ({
  settings,
  data,
  context,
  headingLevel,
}) => {
  const { t } = useTranslation();
  const headingId = useId();
  const heading =
    readText(settings, 'heading') || (context.isServices ? t('storefront.home.featuredServices') : t('storefront.home.featuredProducts'));
  const limit = readNumber(settings, 'limit', 8);
  const gridSetting = readText(settings, 'grid', 'template');
  const gridClassName =
    gridSetting === 'catalog'
      ? RESPONSIVE_GRID.storeCatalog
      : gridSetting === 'showcase'
        ? RESPONSIVE_GRID.plans
        : context.featuredGrid;
  const products = data.products.slice(0, limit);
  const Heading = headingLevel === 1 ? 'h1' : 'h2';
  // El contador refleja exactamente las tarjetas que se ven, no el total del catálogo.
  const actions = readBoolean(settings, 'showViewAll', true) ? (
    <div className="flex items-center gap-3">
      <span className="text-sm text-[var(--color-text-muted)]">
        {t('storefront.home.showingCount', { count: products.length })}
      </span>
      <LinkButton to={storePath.search()} variant="outline" size="sm">
        <Icon name="ArrowRight" size={14} />
        <span>{t('storefront.home.viewAll')}</span>
      </LinkButton>
    </div>
  ) : null;

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-3">
          {context.hasAccent && <span aria-hidden="true" className={ACCENT_RULE_CLASS} />}
          <Heading id={headingId} className="text-2xl font-bold text-[var(--color-text)]">
            {heading}
          </Heading>
        </div>
        {actions}
      </div>
      {products.length === 0 ? (
        <ResultStates
          type="no-results"
          title={t('storefront.home.noProducts')}
          description={t('storefront.home.noProductsDesc')}
        />
      ) : (
        <ProductGrid products={products} priorityCount={4} gridClassName={gridClassName} />
      )}
    </section>
  );
};
