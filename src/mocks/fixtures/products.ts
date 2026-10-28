export interface ProductVariant {
  id: string;
  sku: string;
  name: string;
  price: number;
  priceCop: number;
  compareAtPrice?: number;
  compareAtPriceCop?: number;
  stock: number;
  attributes: Record<string, string>;
}

export interface ProductFixture {
  id: string;
  tenantId: string;
  name: string;
  title: string;
  slug: string;
  description: string;
  category: string;
  price: number;
  priceCop: number;
  compareAtPrice?: number;
  compareAtPriceCop?: number;
  images: string[];
  inStock: boolean;
  stock: number;
  variants: ProductVariant[];
  tags: string[];
  status: 'draft' | 'active' | 'archived';
  categoryId: string | null;
  collectionIds: string[];
  optionNames: string[];
  trackInventory: boolean;
  seoTitle: string;
  seoDescription: string;
  createdAt: string;
  updatedAt: string;
}

export const categoriesFixture = [
  { id: 'cat_ropa', name: 'Ropa', slug: 'ropa', productCount: 40 },
  { id: 'cat_calzado', name: 'Calzado', slug: 'calzado', productCount: 30 },
  { id: 'cat_accesorios', name: 'Accesorios', slug: 'accesorios', productCount: 25 },
  { id: 'cat_cafe', name: 'Café y Gourmet', slug: 'cafe-y-gourmet', productCount: 20 },
  { id: 'cat_hogar', name: 'Hogar', slug: 'hogar', productCount: 15 },
];

export const collectionsFixture = [
  { id: 'col_featured', name: 'Destacados' },
  { id: 'col_new', name: 'Novedades' },
  { id: 'col_clearance', name: 'Liquidación' },
];

const categoryNames = categoriesFixture.map((c) => c.name);

export const productsFixture: ProductFixture[] = Array.from({ length: 130 }, (_, index) => {
  const id = `prod_${1000 + index}`;
  const category = categoryNames[index % categoryNames.length] ?? 'Ropa';
  const price = 45000 + (index * 3500) % 250000;
  const compareAtPrice = index % 3 === 0 ? price + 20000 : undefined;
  const stock = index % 7 === 0 ? 0 : 15 + (index % 50);
  const inStock = stock > 0;
  const name = `Producto de Ejemplo ${index + 1} - ${category}`;

  return {
    id,
    tenantId: index % 2 === 0 ? 'tenant_1' : 'tenant_2',
    name,
    title: name,
    slug: `producto-ejemplo-${index + 1}`,
    description: `<p>Descripción detallada para el producto de prueba número ${index + 1}. Excelente calidad garantizada con envío a todo Colombia.</p>`,
    category,
    price,
    priceCop: price,
    compareAtPrice,
    compareAtPriceCop: compareAtPrice,
    images: [
      `https://picsum.photos/seed/${id}/400/400`,
      `https://picsum.photos/seed/${id}_2/400/400`,
    ],
    inStock,
    stock,
    variants: [
      {
        id: `${id}_v1`,
        sku: `SKU-${id}-S`,
        name: 'Talla S / Color Único',
        price,
        priceCop: price,
        compareAtPrice,
        compareAtPriceCop: compareAtPrice,
        stock: Math.floor(stock / 2),
        attributes: { talla: 'S' },
      },
      {
        id: `${id}_v2`,
        sku: `SKU-${id}-M`,
        name: 'Talla M / Color Único',
        price,
        priceCop: price,
        compareAtPrice,
        compareAtPriceCop: compareAtPrice,
        stock: stock - Math.floor(stock / 2),
        attributes: { talla: 'M' },
      },
    ],
    tags: [category.toLowerCase(), index % 2 === 0 ? 'destacado' : 'nuevo'],
    status: index % 13 === 0 ? 'draft' : 'active',
    categoryId: categoriesFixture.find((item) => item.name === category)?.id ?? null,
    collectionIds: index % 2 === 0 ? ['col_featured'] : ['col_new'],
    optionNames: ['Talla'],
    trackInventory: true,
    seoTitle: name,
    seoDescription: `Información de ${name}.`,
    createdAt: new Date(Date.now() - index * 86400000).toISOString(),
    updatedAt: new Date(Date.now() - index * 3600000).toISOString(),
  };
});
