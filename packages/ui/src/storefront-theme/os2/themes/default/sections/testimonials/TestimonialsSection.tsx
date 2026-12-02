import React from 'react';
import { useTranslation } from '../../../../../../i18n/index';
import { TestimonialsBlock } from '../../../../../../commerce/organisms/TestimonialsBlock';
import { readText } from '../../../../renderer/settings';
import type { SectionComponentProps } from '../../../../renderer/types';

/** Opiniones autorizadas por el negocio (hasta 3). Solo texto y nombre: sin estrellas ni cifras inventadas. */
export const TestimonialsSection: React.FC<SectionComponentProps> = ({ settings, blocks }) => {
  const { t } = useTranslation();
  const items = (blocks.testimonial ?? [])
    .map((block) => ({
      quote: readText(block.settings, 'quote'),
      author: readText(block.settings, 'author'),
    }))
    .filter((item) => item.quote.trim() !== '' && item.author.trim() !== '');
  if (items.length === 0) return null;

  return (
    <TestimonialsBlock
      title={readText(settings, 'heading') || t('storefront.home.testimonialsTitle')}
      items={items}
    />
  );
};
