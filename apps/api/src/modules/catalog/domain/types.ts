export type ProductStatus = 'draft' | 'active' | 'archived';

export interface ProductImage {
  url: string;
  altText: string;
}

export interface Variant {
  id: string;
  title: string;
  sku: string;
  /** Pesos colombianos enteros (decisión B9: todos los campos `*Cop` van en pesos, sin centavos). */
  priceCop: number;
  compareAtPriceCop: number | null;
  quantity: number;
  options: string[];
}

/** Variante tal como llega al guardar: el `id` solo viene si la variante ya existía. */
/** `baseQuantity`: la cantidad que tenía quien edita; solo sirve para no pisar el inventario y no se guarda. */
export type VariantInput = Omit<Variant, 'id'> & { id?: string; baseQuantity?: number | undefined };

/** Impuesto del producto, definido a mano: el precio ya lo incluye. `applies: false` = excluido (tarifa 0). */
export interface ProductTax {
  kind: 'iva';
  applies: boolean;
  ratePercentage: number;
}

export interface ProductFields {
  title: string;
  slug: string;
  descriptionHtml: string;
  status: ProductStatus;
  categoryId: string | null;
  collectionIds: string[];
  tags: string[];
  images: ProductImage[];
  seoTitle: string;
  seoDescription: string;
  optionNames: string[];
  trackInventory: boolean;
  /** `null` mientras no se defina: sin impuesto el producto no se puede activar ni sale en la tienda. */
  tax: ProductTax | null;
}

export interface ProductInput extends Omit<ProductFields, 'tax'> {
  /** Omitido al actualizar: se conserva el que tenía. `null`: lo quita. */
  tax?: ProductTax | null | undefined;
  variants: VariantInput[];
}

/** Producto guardado. Toda consulta lleva `tenantId`. */
export interface ProductRecord extends ProductFields {
  id: string;
  tenantId: string;
  variants: Variant[];
  createdAt: Date;
  updatedAt: Date;
}

export interface CategoryImage {
  url: string;
  altText: string;
}

export interface CategoryRecord {
  id: string;
  tenantId: string;
  name: string;
  image: CategoryImage | null;
}

export interface CollectionRecord {
  id: string;
  tenantId: string;
  name: string;
}

export interface CollectionView extends CollectionRecord {
  productCount: number;
}
