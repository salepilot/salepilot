import type { Product } from '@/shared/commerce';
import type { AvailabilityStatus } from '@/shared/ui/commerce/atoms';

/**
 * Traduce el estado real del catálogo a la semántica de `AvailabilityBadge`.
 * No inventa disponibilidad: si el producto no está disponible o no tiene existencias, es agotado.
 */
export const availabilityStatusForProduct = (product: Product): AvailabilityStatus => {
  if (!product.isAvailable) return 'out_of_stock';
  // El mapeador de catálogo deja `stock: 0` con `isAvailable: true` cuando el producto está bajo pedido.
  if (product.stock <= 0) return 'on_order';
  if (product.stock <= 5) return 'low_stock';
  return 'in_stock';
};
