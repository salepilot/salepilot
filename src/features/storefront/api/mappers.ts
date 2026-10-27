import { createMoney, type Money } from '@/shared/api/money';

export interface ProductViewModel {
  id: string;
  title: string;
  slug: string;
  description: string;
  category: string;
  price: Money;
  compareAtPrice?: Money;
  images: string[];
  inStock: boolean;
  stock: number;
  variants: Array<{ id: string; name: string; price: Money; stock: number }>;
  createdAt: Date;
}

export function mapProductDtoToViewModel(dto: any): ProductViewModel {
  return {
    id: dto.id,
    title: dto.title,
    slug: dto.slug,
    description: dto.description,
    category: dto.category,
    price: createMoney(dto.price, dto.currency || 'COP'),
    compareAtPrice: dto.compareAtPrice ? createMoney(dto.compareAtPrice, dto.currency || 'COP') : undefined,
    images: dto.images || [],
    inStock: dto.inStock,
    stock: dto.stock,
    variants: (dto.variants || []).map((v: any) => ({
      id: v.id,
      name: v.name,
      price: createMoney(v.price, dto.currency || 'COP'),
      stock: v.stock,
    })),
    createdAt: new Date(dto.createdAt || Date.now()),
  };
}
