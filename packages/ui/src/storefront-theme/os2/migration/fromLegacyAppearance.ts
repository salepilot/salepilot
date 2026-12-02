import type { StoreAppearance, StoreBanner, StoreSectionKey } from '../../appearance.constants';
import { SECTION_TYPES } from '../schema/section';
import type { AppearanceDocument, BlockInstance, SectionInstance, TemplateDocument } from '../schema/template';

export interface SocialLinkInput {
  network: string;
  url: string;
  label?: string;
}

export interface LegacyAppearanceOptions {
  /** Redes sociales que la apariencia legada no guardaba; se añaden como bloques al final de la portada. */
  socialLinks?: readonly SocialLinkInput[];
}

const FOCAL_CENTER = 0.5;

const emptySection = (type: string, enabled: boolean, settings: SectionInstance['settings'] = {}): SectionInstance => ({
  type,
  enabled,
  settings,
  blocks: {},
  blockOrder: [],
});

const withBlocks = (
  section: SectionInstance,
  blocks: readonly { id: string; block: BlockInstance }[],
): SectionInstance => ({
  ...section,
  blocks: Object.fromEntries(blocks.map(({ id, block }) => [id, block])),
  blockOrder: blocks.map(({ id }) => id),
});

const slideBlock = (banner: StoreBanner): BlockInstance => ({
  type: 'slide',
  enabled: true,
  settings: {
    style: banner.style,
    title: banner.title ?? '',
    text: banner.text ?? '',
    ctaLabel: banner.ctaLabel ?? '',
    ctaTarget: banner.ctaTarget ?? 'catalog',
    image: banner.image,
  },
});

const legacySectionToInstance = (key: StoreSectionKey, enabled: boolean, legacy: StoreAppearance): SectionInstance => {
  const { content } = legacy;

  switch (key) {
    case 'hero':
      return emptySection(SECTION_TYPES.hero, enabled, {
        title: content.heroTitle ?? '',
        subtitle: content.heroSubtitle ?? '',
        image: legacy.hero,
        ctaLabel: '',
        ctaTarget: 'catalog',
        variant: 'template',
      });
    case 'banners':
      return withBlocks(
        emptySection(SECTION_TYPES.imageBanner, enabled, { heading: '' }),
        legacy.banners.map((banner, index) => ({ id: `slide_${index + 1}`, block: slideBlock(banner) })),
      );
    case 'categories':
      return emptySection(SECTION_TYPES.categoryList, enabled, { heading: '' });
    case 'featured':
      return emptySection(SECTION_TYPES.featuredProducts, enabled, {
        heading: '',
        limit: 8,
        grid: 'template',
        showViewAll: true,
      });
    case 'story':
      return emptySection(SECTION_TYPES.imageText, enabled, {
        title: content.storyTitle ?? '',
        body: content.storyBody ?? '',
        image: legacy.story,
      });
    case 'how_it_works':
      return withBlocks(
        emptySection(SECTION_TYPES.howItWorks, enabled, { heading: '' }),
        content.steps.map((step, index) => ({
          id: `step_${index + 1}`,
          block: { type: 'step', enabled: true, settings: { title: step.title, description: step.description } },
        })),
      );
    case 'testimonials':
      return withBlocks(
        emptySection(SECTION_TYPES.testimonials, enabled, { heading: '' }),
        content.testimonialsConfirmed
          ? content.testimonials.map((testimonial, index) => ({
              id: `testimonial_${index + 1}`,
              block: {
                type: 'testimonial',
                enabled: true,
                settings: { quote: testimonial.quote, author: testimonial.author },
              },
            }))
          : [],
      );
    case 'partners':
      return withBlocks(
        emptySection(SECTION_TYPES.partners, enabled, { heading: '' }),
        legacy.partners.map((partner, index) => ({
          id: `partner_${index + 1}`,
          block: {
            type: 'partner',
            enabled: true,
            settings: {
              name: partner.name,
              image: {
                url: partner.url,
                alt: partner.name,
                width: partner.width,
                height: partner.height,
                focalX: FOCAL_CENTER,
                focalY: FOCAL_CENTER,
              },
            },
          },
        })),
      );
    case 'faq':
      return withBlocks(
        emptySection(SECTION_TYPES.faq, enabled, { heading: '' }),
        content.faq.map((item, index) => ({
          id: `faq_${index + 1}`,
          block: { type: 'faq_item', enabled: true, settings: { question: item.question, answer: item.answer } },
        })),
      );
    case 'contact':
      return emptySection(SECTION_TYPES.contact, enabled);
    case 'policies':
      return emptySection(SECTION_TYPES.policyHighlights, enabled);
  }
};

const socialSection = (links: readonly SocialLinkInput[]): SectionInstance =>
  withBlocks(
    emptySection(SECTION_TYPES.socialMedia, true, {
      heading: '',
      layout: 'row',
      alignment: 'center',
      size: 'medium',
      showLabels: false,
    }),
    links.map((link, index) => ({
      id: `social_${index + 1}`,
      block: {
        type: 'social_link',
        enabled: true,
        settings: { network: link.network, url: link.url, label: link.label ?? '' },
      },
    })),
  );

/**
 * Convierte una apariencia del formato curado al documento Online Store 2.0. Es la red de seguridad para tiendas
 * publicadas antes del motor nuevo: conserva orden, secciones activas y todo el contenido que el negocio ya escribió.
 */
export const fromLegacyAppearance = (
  legacy: StoreAppearance,
  options: LegacyAppearanceOptions = {},
): AppearanceDocument => {
  const order: string[] = [];
  const sections: Record<string, SectionInstance> = {};

  for (const [index, section] of legacy.sections.entries()) {
    const id = `${section.key}_${index + 1}`;
    order.push(id);
    sections[id] = legacySectionToInstance(section.key, section.enabled, legacy);
  }

  if (options.socialLinks && options.socialLinks.length > 0) {
    order.push('social_1');
    sections.social_1 = socialSection(options.socialLinks);
  }

  const home: TemplateDocument = {
    schemaVersion: 1,
    page: 'home',
    order,
    sections,
  };

  return {
    schemaVersion: 1,
    tokens: {
      colors: legacy.colors,
      fontPairId: legacy.fontPairId,
      radius: legacy.radius,
      density: legacy.density,
      logo: legacy.logo,
    },
    templates: { home },
  };
};
