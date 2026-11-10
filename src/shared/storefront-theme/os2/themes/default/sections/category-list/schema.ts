import type { SectionSchema } from '../../../../schema/section';

export const categoryListSchema = {
  type: 'category_list',
  nameKey: 'theme.sections.categoryList.name',
  enabledOn: ['home', 'collection', 'not_found'],
  limit: 1,
  settings: [
    { type: 'text', id: 'heading', labelKey: 'theme.sections.categoryList.heading', maxLength: 80, default: '' },
  ],
} as const satisfies SectionSchema;
