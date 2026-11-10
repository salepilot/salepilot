import type { SectionSchema } from '../../../../schema/section';

const ctaTargets = [
  { value: 'catalog', labelKey: 'theme.options.catalog' },
  { value: 'shipping', labelKey: 'storefront.footer.shipping' },
  { value: 'returns', labelKey: 'storefront.footer.returns' },
  { value: 'warranty', labelKey: 'storefront.footer.warranty' },
  { value: 'withdrawal', labelKey: 'storefront.footer.withdrawal' },
  { value: 'paymentReversal', labelKey: 'storefront.footer.paymentReversal' },
  { value: 'terms', labelKey: 'storefront.footer.terms' },
  { value: 'privacy', labelKey: 'storefront.footer.privacy' },
  { value: 'pqr', labelKey: 'storefront.footer.pqr' },
] as const;

export const imageBannerSchema = {
  type: 'image_banner',
  nameKey: 'theme.sections.imageBanner.name',
  enabledOn: ['home', 'collection', 'not_found'],
  limit: 2,
  maxBlocks: 6,
  settings: [
    { type: 'text', id: 'heading', labelKey: 'theme.sections.imageBanner.heading', maxLength: 80, default: '' },
    {
      type: 'select',
      id: 'layout',
      labelKey: 'theme.sections.imageBanner.layout',
      options: [
        { value: 'grid', labelKey: 'theme.options.bannersGrid' },
        { value: 'carousel', labelKey: 'theme.options.bannersCarousel' },
        { value: 'carousel_auto', labelKey: 'theme.options.bannersCarouselAuto' },
      ],
      default: 'grid',
    },
    {
      type: 'range',
      id: 'interval',
      labelKey: 'theme.sections.imageBanner.interval',
      min: 5,
      max: 15,
      step: 1,
      default: 7,
      // Solo tiene efecto cuando los banners rotan; en columnas estáticas no se muestra.
      visibleWhen: { id: 'layout', values: ['carousel', 'carousel_auto'] },
    },
  ],
  blocks: [
    {
      type: 'slide',
      nameKey: 'theme.blocks.slide.name',
      limit: 6,
      settings: [
        {
          type: 'select',
          id: 'style',
          labelKey: 'theme.sections.imageBanner.style',
          options: [
            { value: 'image_text', labelKey: 'theme.options.imageText' },
            { value: 'text', labelKey: 'theme.options.textOnly' },
            { value: 'image', labelKey: 'theme.options.imageOnly' },
          ],
          default: 'image_text',
        },
        { type: 'text', id: 'title', labelKey: 'theme.sections.imageBanner.title', maxLength: 60, default: '' },
        { type: 'textarea', id: 'text', labelKey: 'theme.sections.imageBanner.text', maxLength: 140, default: '' },
        { type: 'text', id: 'ctaLabel', labelKey: 'theme.sections.imageBanner.ctaLabel', maxLength: 24, default: '' },
        { type: 'select', id: 'ctaTarget', labelKey: 'theme.sections.imageBanner.ctaTarget', options: ctaTargets, default: 'catalog' },
        { type: 'image_picker', id: 'image', labelKey: 'theme.sections.imageBanner.image', default: null },
      ],
    },
  ],
} as const satisfies SectionSchema;
