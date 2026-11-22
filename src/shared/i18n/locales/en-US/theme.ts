import type { TranslationDictionary } from '../../types';

export const theme: NonNullable<TranslationDictionary['theme']> = {
  sections: {
    hero: {
      name: 'Hero',
      title: 'Title',
      subtitle: 'Subtitle',
      image: 'Hero image',
      ctaLabel: 'Button text',
      ctaTarget: 'Button destination',
      variant: 'Hero style',
    },
    imageBanner: {
      name: 'Banners',
      heading: 'Section title',
      layout: 'Banner layout',
      interval: 'Seconds between banners',
      carouselLabel: 'Store banners',
      style: 'Style',
      title: 'Title',
      text: 'Text',
      ctaLabel: 'Button text',
      ctaTarget: 'Button destination',
      image: 'Image',
    },
    categoryList: {
      name: 'Categories',
      heading: 'Section title',
    },
    featuredProducts: {
      name: 'Featured products',
      heading: 'Section title',
      limit: 'Number of products',
      grid: 'Grid',
      showViewAll: 'Show "view all" link',
    },
    imageText: {
      name: 'Story',
      title: 'Title',
      body: 'Text',
      image: 'Image',
    },
    howItWorks: {
      name: 'How it works',
      heading: 'Section title',
      title: 'Step title',
      description: 'Description',
    },
    testimonials: {
      name: 'Reviews',
      heading: 'Section title',
      quote: 'Review',
      author: 'Author',
    },
    partners: {
      name: 'Brands and partners',
      heading: 'Section title',
      brandName: 'Name',
      image: 'Logo',
    },
    faq: {
      name: 'Frequently asked questions',
      heading: 'Section title',
      question: 'Question',
      answer: 'Answer',
    },
    contact: {
      name: 'Contact',
    },
    policyHighlights: {
      name: 'Legal summary',
    },
    productInfo: {
      name: 'Information and purchase',
    },
    collectionListing: {
      name: 'Category listing',
    },
    searchResults: {
      name: 'Search and results',
    },
    notFoundMessage: {
      name: 'Page not found message',
    },
    cartContents: {
      name: 'Cart',
    },
    productDescription: {
      name: 'Product description',
      heading: 'Section title',
      showSpecifications: 'Show specifications',
    },
    productRelated: {
      name: 'Related products',
      heading: 'Section title',
      limit: 'Number of products',
    },
    socialMedia: {
      name: 'Social media',
      heading: 'Section title',
      layout: 'Layout',
      alignment: 'Alignment',
      size: 'Size',
      showLabels: 'Show names',
      network: 'Social network',
      url: 'Link',
      label: 'Accessible label (optional)',
    },
  },
  blocks: {
    slide: {
      name: 'Slide',
    },
    step: {
      name: 'Step',
    },
    testimonial: {
      name: 'Review',
    },
    partner: {
      name: 'Partner',
    },
    faqItem: {
      name: 'Question',
    },
    socialLink: {
      name: 'Social network',
    },
  },
  options: {
    left: 'Left',
    center: 'Center',
    right: 'Right',
    small: 'Small',
    medium: 'Medium',
    large: 'Large',
    row: 'Row',
    grid: 'Grid',
    icons: 'Icons only',
    labels: 'Icons and names',
    imageText: 'Image with text',
    textOnly: 'Text only',
    imageOnly: 'Image only',
    bannersGrid: 'Static columns',
    bannersCarousel: 'Manual carousel',
    bannersCarouselAuto: 'Auto-rotating carousel',
    catalog: 'Catalog',
    contact: 'Contact',
    compact: 'Compact',
    banner: 'Banner',
    image: 'Image',
    split: 'Split',
    catalogGrid: 'Catalog',
    showcaseGrid: 'Showcase',
    template: 'Per template',
  },
  networks: {
    instagram: 'Instagram',
    facebook: 'Facebook',
    tiktok: 'TikTok',
    x: 'X',
    youtube: 'YouTube',
    whatsapp: 'WhatsApp',
    linkedin: 'LinkedIn',
    pinterest: 'Pinterest',
    website: 'Website',
  },
};
