import type { SectionSchema } from '../schema/section';
import { collectionListingSchema } from '../themes/default/sections/collection-listing/schema';
import { searchResultsSchema } from '../themes/default/sections/search-results/schema';
import { notFoundMessageSchema } from '../themes/default/sections/not-found-message/schema';
import { cartContentsSchema } from '../themes/default/sections/cart-contents/schema';
import { categoryListSchema } from '../themes/default/sections/category-list/schema';
import { contactSchema } from '../themes/default/sections/contact/schema';
import { faqSchema } from '../themes/default/sections/faq/schema';
import { featuredProductsSchema } from '../themes/default/sections/featured-products/schema';
import { heroSchema } from '../themes/default/sections/hero/schema';
import { howItWorksSchema } from '../themes/default/sections/how-it-works/schema';
import { imageBannerSchema } from '../themes/default/sections/image-banner/schema';
import { imageTextSchema } from '../themes/default/sections/image-text/schema';
import { partnersSchema } from '../themes/default/sections/partners/schema';
import { policyHighlightsSchema } from '../themes/default/sections/policy-highlights/schema';
import { productDescriptionSchema } from '../themes/default/sections/product-description/schema';
import { productInfoSchema } from '../themes/default/sections/product-info/schema';
import { productRelatedSchema } from '../themes/default/sections/product-related/schema';
import { socialMediaSchema } from '../themes/default/sections/social-media/schema';
import { testimonialsSchema } from '../themes/default/sections/testimonials/schema';

/**
 * Catálogo de schemas sin componentes. Lo usan la validación y el editor; el registro con componentes
 * vive en `sections.ts` y solo lo carga la tienda.
 */
export const SECTION_SCHEMAS: Readonly<Record<string, SectionSchema>> = {
  [heroSchema.type]: heroSchema,
  [imageBannerSchema.type]: imageBannerSchema,
  [categoryListSchema.type]: categoryListSchema,
  [featuredProductsSchema.type]: featuredProductsSchema,
  [imageTextSchema.type]: imageTextSchema,
  [howItWorksSchema.type]: howItWorksSchema,
  [testimonialsSchema.type]: testimonialsSchema,
  [partnersSchema.type]: partnersSchema,
  [faqSchema.type]: faqSchema,
  [contactSchema.type]: contactSchema,
  [policyHighlightsSchema.type]: policyHighlightsSchema,
  [socialMediaSchema.type]: socialMediaSchema,
  [productInfoSchema.type]: productInfoSchema,
  [productDescriptionSchema.type]: productDescriptionSchema,
  [productRelatedSchema.type]: productRelatedSchema,
  [collectionListingSchema.type]: collectionListingSchema,
  [searchResultsSchema.type]: searchResultsSchema,
  [notFoundMessageSchema.type]: notFoundMessageSchema,
  [cartContentsSchema.type]: cartContentsSchema,
};

export const sectionSchemaFor = (type: string): SectionSchema | undefined => SECTION_SCHEMAS[type];
