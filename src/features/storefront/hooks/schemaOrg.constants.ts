/** Datos estructurados schema.org del producto (claves de especificación, no texto visible). */
interface ProductJsonLdInput {
  name: string;
  descriptionHtml: string | undefined;
  image: string | undefined;
  sku: string;
  price: number;
  isAvailable: boolean;
}

const htmlToText = (html: string | undefined): string | undefined => {
  if (!html) return undefined;
  return new DOMParser().parseFromString(html, 'text/html').body.textContent?.trim() || undefined;
};

export const buildProductJsonLd = (input: ProductJsonLdInput): Record<string, unknown> => ({
  '@context': 'https://schema.org',
  '@type': 'Product',
  name: input.name,
  description: htmlToText(input.descriptionHtml),
  image: input.image,
  sku: input.sku,
  offers: {
    '@type': 'Offer',
    price: input.price,
    priceCurrency: 'COP',
    availability: input.isAvailable ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
  },
});
