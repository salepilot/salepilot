import type { SectionSchema } from '../../../../schema/section';

export const partnersSchema = {
  type: 'partners',
  nameKey: 'theme.sections.partners.name',
  enabledOn: ['home'],
  limit: 1,
  maxBlocks: 6,
  settings: [
    { type: 'text', id: 'heading', labelKey: 'theme.sections.partners.heading', maxLength: 80, default: '' },
  ],
  blocks: [
    {
      type: 'partner',
      nameKey: 'theme.blocks.partner.name',
      limit: 6,
      settings: [
        { type: 'text', id: 'name', labelKey: 'theme.sections.partners.brandName', maxLength: 60, default: '' },
        { type: 'image_picker', id: 'image', labelKey: 'theme.sections.partners.image', default: null },
      ],
    },
  ],
} as const satisfies SectionSchema;
