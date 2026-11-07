import type { SectionSchema } from '../../../../schema/section';

export const productRelatedSchema = {
  type: 'product_related',
  nameKey: 'theme.sections.productRelated.name',
  enabledOn: ['product'],
  limit: 1,
  settings: [
    { type: 'text', id: 'heading', labelKey: 'theme.sections.productRelated.heading', maxLength: 80, default: '' },
    {
      type: 'range',
      id: 'limit',
      labelKey: 'theme.sections.productRelated.limit',
      min: 2,
      max: 8,
      step: 1,
      default: 4,
    },
  ],
} as const satisfies SectionSchema;
