import type { SectionSchema } from '../../../../schema/section';

/**
 * Mensaje del 404 de la tienda: explica que la página no existe y ofrece volver al inicio o buscar. Es del
 * sistema y no se puede ocultar ni eliminar: quien llega a un enlace roto siempre debe tener una salida.
 */
export const notFoundMessageSchema = {
  type: 'not_found_message',
  nameKey: 'theme.sections.notFoundMessage.name',
  enabledOn: ['not_found'],
  limit: 1,
  locked: true,
  settings: [],
} as const satisfies SectionSchema;
