import type { SectionSchema } from '../../../../schema/section';

export const heroSchema = {
  type: 'hero',
  nameKey: 'theme.sections.hero.name',
  enabledOn: ['home'],
  limit: 1,
  settings: [
    { type: 'text', id: 'title', labelKey: 'theme.sections.hero.title', maxLength: 80, default: '' },
    { type: 'textarea', id: 'subtitle', labelKey: 'theme.sections.hero.subtitle', maxLength: 160, default: '' },
    { type: 'image_picker', id: 'image', labelKey: 'theme.sections.hero.image', default: null },
    { type: 'text', id: 'ctaLabel', labelKey: 'theme.sections.hero.ctaLabel', maxLength: 24, default: '' },
    {
      type: 'select',
      id: 'ctaTarget',
      labelKey: 'theme.sections.hero.ctaTarget',
      options: [
        { value: 'catalog', labelKey: 'theme.options.catalog' },
        { value: 'contact', labelKey: 'theme.options.contact' },
      ],
      default: 'catalog',
    },
    {
      type: 'select',
      id: 'variant',
      labelKey: 'theme.sections.hero.variant',
      options: [
        { value: 'template', labelKey: 'theme.options.template' },
        { value: 'compact', labelKey: 'theme.options.compact' },
        { value: 'banner', labelKey: 'theme.options.banner' },
        { value: 'image', labelKey: 'theme.options.image' },
        { value: 'split', labelKey: 'theme.options.split' },
      ],
      default: 'template',
    },
  ],
  presets: [
    {
      nameKey: 'theme.sections.hero.name',
      settings: { title: '', subtitle: '', ctaLabel: '', ctaTarget: 'catalog', variant: 'template' },
    },
  ],
} as const satisfies SectionSchema;
