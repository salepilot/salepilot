import type { SectionSchema } from '../../../../schema/section';

/**
 * Carrito: líneas, cantidades, resumen con el total legal y paso al pago. Es del sistema y no se puede ocultar
 * ni eliminar: el carrito siempre debe mostrar lo que se va a pagar. No admite secciones de marketing al lado.
 */
export const cartContentsSchema = {
  type: 'cart_contents',
  nameKey: 'theme.sections.cartContents.name',
  enabledOn: ['cart'],
  limit: 1,
  locked: true,
  settings: [],
} as const satisfies SectionSchema;
