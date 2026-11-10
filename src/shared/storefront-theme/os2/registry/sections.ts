import type { SectionEntry } from '../renderer/types';
import { CategoryListSection } from '../themes/default/sections/category-list/CategoryListSection';
import { ContactSection } from '../themes/default/sections/contact/ContactSection';
import { FaqSection } from '../themes/default/sections/faq/FaqSection';
import { FeaturedProductsSection } from '../themes/default/sections/featured-products/FeaturedProductsSection';
import { HeroSection } from '../themes/default/sections/hero/HeroSection';
import { HowItWorksSection } from '../themes/default/sections/how-it-works/HowItWorksSection';
import { ImageBannerSection } from '../themes/default/sections/image-banner/ImageBannerSection';
import { ImageTextSection } from '../themes/default/sections/image-text/ImageTextSection';
import { PartnersSection } from '../themes/default/sections/partners/PartnersSection';
import { PolicyHighlightsSection } from '../themes/default/sections/policy-highlights/PolicyHighlightsSection';
import { ProductDescriptionSection } from '../themes/default/sections/product-description/ProductDescriptionSection';
import { ProductInfoSection } from '../themes/default/sections/product-info/ProductInfoSection';
import { ProductRelatedSection } from '../themes/default/sections/product-related/ProductRelatedSection';
import { SocialMediaSection } from '../themes/default/sections/social-media/SocialMediaSection';
import { TestimonialsSection } from '../themes/default/sections/testimonials/TestimonialsSection';
import { CollectionListingSection } from '../themes/default/sections/collection-listing/CollectionListingSection';
import { SearchResultsSection } from '../themes/default/sections/search-results/SearchResultsSection';
import { NotFoundMessageSection } from '../themes/default/sections/not-found-message/NotFoundMessageSection';
import { CartContentsSection } from '../themes/default/sections/cart-contents/CartContentsSection';
import { SECTION_SCHEMAS } from './schemas';

export { SECTION_SCHEMAS, sectionSchemaFor } from './schemas';

const SECTION_COMPONENTS: Readonly<Record<string, SectionEntry['Component']>> = {
  hero: HeroSection,
  image_banner: ImageBannerSection,
  category_list: CategoryListSection,
  featured_products: FeaturedProductsSection,
  image_text: ImageTextSection,
  how_it_works: HowItWorksSection,
  testimonials: TestimonialsSection,
  partners: PartnersSection,
  faq: FaqSection,
  contact: ContactSection,
  policy_highlights: PolicyHighlightsSection,
  social_media: SocialMediaSection,
  product_info: ProductInfoSection,
  product_description: ProductDescriptionSection,
  product_related: ProductRelatedSection,
  collection_listing: CollectionListingSection,
  search_results: SearchResultsSection,
  not_found_message: NotFoundMessageSection,
  cart_contents: CartContentsSection,
};

const registryEntries: [string, SectionEntry][] = [];
for (const [type, schema] of Object.entries(SECTION_SCHEMAS)) {
  const Component = SECTION_COMPONENTS[type];
  if (Component) registryEntries.push([type, { schema, Component }]);
}

/**
 * Lista blanca de secciones. El `type` de un documento solo puede apuntar aquí: nunca se importa un módulo
 * a partir de un string del servidor o del usuario. Se deriva de los schemas para que editor y tienda no
 * puedan quedar desalineados.
 */
export const SECTION_REGISTRY: Readonly<Record<string, SectionEntry>> = Object.fromEntries(registryEntries);
