import { StoreProductDetail, StoreProductSummary } from '../api/schema';

export type Money = {
  amount: number;
  currency: string;
  formatted: string;
};

export type Variant = {
  id: string;
  name: string;
  price: Money;
  stock: number;
};

export type Product = StoreProductDetail;
export type ProductSummary = StoreProductSummary;

export type Cart = {
  id: string;
  lines: CartLine[];
  subtotal: Money;
  total: Money;
  updatedAt: string;
};

export type CartLine = {
  id: string;
  productId: string;
  variantId: string;
  quantity: number;
  price: Money;
};
