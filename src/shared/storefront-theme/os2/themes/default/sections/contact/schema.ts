import type { SectionSchema } from '../../../../schema/section';

export const contactSchema = {
  type: 'contact',
  nameKey: 'theme.sections.contact.name',
  enabledOn: ['home'],
  limit: 1,
  settings: [],
} as const satisfies SectionSchema;
