import type { SectionSchema } from '../../../../schema/section';

export const howItWorksSchema = {
  type: 'how_it_works',
  nameKey: 'theme.sections.howItWorks.name',
  enabledOn: ['home'],
  limit: 1,
  maxBlocks: 4,
  settings: [
    { type: 'text', id: 'heading', labelKey: 'theme.sections.howItWorks.heading', maxLength: 80, default: '' },
  ],
  blocks: [
    {
      type: 'step',
      nameKey: 'theme.blocks.step.name',
      limit: 4,
      settings: [
        { type: 'text', id: 'title', labelKey: 'theme.sections.howItWorks.title', maxLength: 60, default: '' },
        { type: 'textarea', id: 'description', labelKey: 'theme.sections.howItWorks.description', maxLength: 160, default: '' },
      ],
    },
  ],
} as const satisfies SectionSchema;
