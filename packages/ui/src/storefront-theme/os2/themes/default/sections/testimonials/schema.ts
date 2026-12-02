import type { SectionSchema } from '../../../../schema/section';

export const testimonialsSchema = {
  type: 'testimonials',
  nameKey: 'theme.sections.testimonials.name',
  enabledOn: ['home'],
  limit: 1,
  maxBlocks: 3,
  settings: [
    { type: 'text', id: 'heading', labelKey: 'theme.sections.testimonials.heading', maxLength: 80, default: '' },
  ],
  blocks: [
    {
      type: 'testimonial',
      nameKey: 'theme.blocks.testimonial.name',
      limit: 3,
      settings: [
        { type: 'textarea', id: 'quote', labelKey: 'theme.sections.testimonials.quote', maxLength: 200, default: '' },
        { type: 'text', id: 'author', labelKey: 'theme.sections.testimonials.author', maxLength: 60, default: '' },
      ],
    },
  ],
} as const satisfies SectionSchema;
