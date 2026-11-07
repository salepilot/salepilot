import type { SectionSchema } from '../../../../schema/section';

/**
 * Bloque principal de la ficha: galería, precio, variantes, compra y aviso legal. Es del sistema y no se puede
 * ocultar ni eliminar: la ficha siempre debe permitir comprar y mostrar la información obligatoria.
 */
export const productInfoSchema = {
  type: 'product_info',
  nameKey: 'theme.sections.productInfo.name',
  enabledOn: ['product'],
  limit: 1,
  locked: true,
  settings: [],
} as const satisfies SectionSchema;
