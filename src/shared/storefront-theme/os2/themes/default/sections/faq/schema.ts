import type { SectionSchema } from '../../../../schema/section';

export const faqSchema = {
  type: 'faq',
  nameKey: 'theme.sections.faq.name',
  enabledOn: ['home', 'collection', 'not_found'],
  limit: 1,
  maxBlocks: 6,
  settings: [
    { type: 'text', id: 'heading', labelKey: 'theme.sections.faq.heading', maxLength: 80, default: '' },
  ],
  blocks: [
    {
      type: 'faq_item',
      nameKey: 'theme.blocks.faqItem.name',
      limit: 6,
      settings: [
        { type: 'text', id: 'question', labelKey: 'theme.sections.faq.question', maxLength: 100, default: '' },
        { type: 'textarea', id: 'answer', labelKey: 'theme.sections.faq.answer', maxLength: 400, default: '' },
      ],
    },
  ],
} as const satisfies SectionSchema;
