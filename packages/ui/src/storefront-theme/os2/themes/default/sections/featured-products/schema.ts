import type { SectionSchema } from '../../../../schema/section';

export const featuredProductsSchema = {
  type: 'featured_products',
  nameKey: 'theme.sections.featuredProducts.name',
  enabledOn: ['home'],
  limit: 1,
  settings: [
    { type: 'text', id: 'heading', labelKey: 'theme.sections.featuredProducts.heading', maxLength: 80, default: '' },
    { type: 'range', id: 'limit', labelKey: 'theme.sections.featuredProducts.limit', min: 2, max: 12, step: 1, default: 8 },
    {
      type: 'select',
      id: 'grid',
      labelKey: 'theme.sections.featuredProducts.grid',
      options: [
        { value: 'template', labelKey: 'theme.options.template' },
        { value: 'catalog', labelKey: 'theme.options.catalogGrid' },
        { value: 'showcase', labelKey: 'theme.options.showcaseGrid' },
      ],
      default: 'template',
    },
    { type: 'checkbox', id: 'showViewAll', labelKey: 'theme.sections.featuredProducts.showViewAll', default: true },
  ],
} as const satisfies SectionSchema;
