/**
 * El estado de apertura del asesor vive en `shared/commerce` para que la ficha de producto pueda
 * abrirlo sin una importación cruzada entre features. Se mantiene este módulo como fachada de la
 * feature para no romper los puntos de montaje existentes.
 */
export {
  AssistantUiProvider as AssistantProvider,
  useAssistantUi as useAssistantContext,
} from '@/shared/commerce/assistantUi';
export type { AssistantProductContext, AssistantUiContextValue } from '@/shared/commerce/assistantUi';
