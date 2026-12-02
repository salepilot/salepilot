import React, { useId } from 'react';
import { useTranslation } from '../../../../../../i18n/index';
import { CategoryCard } from '../../../../../../commerce/molecules/CategoryCard';
import { ACCENT_RULE_CLASS } from '../../../../../../commerce/atoms/appearanceImage.constants';
import { RESPONSIVE_GRID } from '../../../../../../responsive.constants';
import { readText } from '../../../../renderer/settings';
import type { SectionComponentProps } from '../../../../renderer/types';

const CHIPS = 'flex flex-wrap gap-3';

/** Categorías del catálogo; la variante la decide la página según la plantilla elegida. */
export const CategoryListSection: React.FC<SectionComponentProps> = ({
  settings,
  data,
  context,
  headingLevel,
}) => {
  const { t } = useTranslation();
  const headingId = useId();
  const heading = readText(settings, 'heading') || t('storefront.home.featuredCategories');
  if (data.categories.length === 0) return null;
  const Heading = headingLevel === 1 ? 'h1' : 'h2';

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        {context.hasAccent && <span aria-hidden="true" className={ACCENT_RULE_CLASS} />}
        <Heading id={headingId} className="text-2xl font-bold text-[var(--color-text)]">
          {heading}
        </Heading>
      </div>
      <div className={context.categoryVariant === 'tile' ? RESPONSIVE_GRID.storeCategories : CHIPS}>
        {data.categories.map((category) => (
          <CategoryCard
            key={category.id}
            name={category.name}
            count={category.count}
            image={category.image ?? null}
            variant={context.categoryVariant}
            onClick={() => context.onCategory(category.slug)}
          />
        ))}
      </div>
    </section>
  );
};
