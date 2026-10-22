export interface ProductItem {
  id: string;
  name: string;
  sku: string;
  price: number;
  stock: number;
  category?: string | undefined;
  description?: string | undefined;
  imageUrl?: string | undefined;
  currency?: string | undefined;
}

export interface CartItem {
  productId: string;
  product: ProductItem;
  quantity: number;
  unitPrice: number;
  subtotal: number;
}

export interface Cart {
  id: string;
  items: CartItem[];
  subtotal: number;
  tax: number;
  total: number;
  updatedAt: string;
}

export interface OrderItem {
  productId: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
}

export interface Order {
  id: string;
  orderNumber: string;
  customerName: string;
  customerPhone?: string | undefined;
  customerEmail?: string | undefined;
  items: OrderItem[];
  total: number;
  status: 'pending' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled';
  paymentMethod: 'hosted_redirect' | 'cash_on_delivery' | 'bank_transfer' | 'cash_voucher';
  paymentStatus: 'pending' | 'paid' | 'failed' | 'refunded';
  createdAt: string;
}
