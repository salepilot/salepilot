import type { SectionSchema } from '../../../../schema/section';

export const productDescriptionSchema = {
  type: 'product_description',
  nameKey: 'theme.sections.productDescription.name',
  enabledOn: ['product'],
  limit: 1,
  settings: [
    { type: 'text', id: 'heading', labelKey: 'theme.sections.productDescription.heading', maxLength: 80, default: '' },
    {
      type: 'checkbox',
      id: 'showSpecifications',
      labelKey: 'theme.sections.productDescription.showSpecifications',
      default: true,
    },
  ],
} as const satisfies SectionSchema;
