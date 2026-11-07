import type { SectionSchema } from '../../../../schema/section';

export const imageTextSchema = {
  type: 'image_text',
  nameKey: 'theme.sections.imageText.name',
  enabledOn: ['home'],
  limit: 1,
  settings: [
    { type: 'text', id: 'title', labelKey: 'theme.sections.imageText.title', maxLength: 80, default: '' },
    { type: 'textarea', id: 'body', labelKey: 'theme.sections.imageText.body', maxLength: 600, default: '' },
    { type: 'image_picker', id: 'image', labelKey: 'theme.sections.imageText.image', default: null },
  ],
} as const satisfies SectionSchema;
