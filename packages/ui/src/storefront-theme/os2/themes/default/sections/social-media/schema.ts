import type { SectionSchema } from '../../../../schema/section';

export const SOCIAL_NETWORK_IDS = [
  'instagram',
  'facebook',
  'tiktok',
  'x',
  'youtube',
  'whatsapp',
  'linkedin',
  'website',
] as const;

export type SocialNetworkId = (typeof SOCIAL_NETWORK_IDS)[number];

const networkOptions = [
  { value: 'instagram', labelKey: 'theme.networks.instagram' },
  { value: 'facebook', labelKey: 'theme.networks.facebook' },
  { value: 'tiktok', labelKey: 'theme.networks.tiktok' },
  { value: 'x', labelKey: 'theme.networks.x' },
  { value: 'youtube', labelKey: 'theme.networks.youtube' },
  { value: 'whatsapp', labelKey: 'theme.networks.whatsapp' },
  { value: 'linkedin', labelKey: 'theme.networks.linkedin' },
  { value: 'website', labelKey: 'theme.networks.website' },
] as const;

export const socialMediaSchema = {
  type: 'social_media',
  nameKey: 'theme.sections.socialMedia.name',
  enabledOn: ['home'],
  limit: 1,
  maxBlocks: 8,
  settings: [
    { type: 'text', id: 'heading', labelKey: 'theme.sections.socialMedia.heading', maxLength: 80, default: '' },
    {
      type: 'select',
      id: 'layout',
      labelKey: 'theme.sections.socialMedia.layout',
      options: [
        { value: 'row', labelKey: 'theme.options.row' },
        { value: 'grid', labelKey: 'theme.options.grid' },
      ],
      default: 'row',
    },
    {
      type: 'select',
      id: 'alignment',
      labelKey: 'theme.sections.socialMedia.alignment',
      options: [
        { value: 'left', labelKey: 'theme.options.left' },
        { value: 'center', labelKey: 'theme.options.center' },
        { value: 'right', labelKey: 'theme.options.right' },
      ],
      default: 'center',
    },
    {
      type: 'select',
      id: 'size',
      labelKey: 'theme.sections.socialMedia.size',
      options: [
        { value: 'small', labelKey: 'theme.options.small' },
        { value: 'medium', labelKey: 'theme.options.medium' },
        { value: 'large', labelKey: 'theme.options.large' },
      ],
      default: 'medium',
    },
    { type: 'checkbox', id: 'showLabels', labelKey: 'theme.sections.socialMedia.showLabels', default: false },
  ],
  blocks: [
    {
      type: 'social_link',
      nameKey: 'theme.blocks.socialLink.name',
      limit: 8,
      settings: [
        { type: 'select', id: 'network', labelKey: 'theme.sections.socialMedia.network', options: networkOptions, default: 'instagram' },
        { type: 'url', id: 'url', labelKey: 'theme.sections.socialMedia.url', default: '' },
        { type: 'text', id: 'label', labelKey: 'theme.sections.socialMedia.label', maxLength: 60, default: '' },
      ],
    },
  ],
  presets: [
    {
      nameKey: 'theme.sections.socialMedia.name',
      settings: { heading: '', layout: 'row', alignment: 'center', size: 'medium', showLabels: false },
      blocks: [
        { type: 'social_link', settings: { network: 'instagram', url: '', label: '' } },
      ],
    },
  ],
} as const satisfies SectionSchema;
