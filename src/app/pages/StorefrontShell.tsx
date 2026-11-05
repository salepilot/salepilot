import { StorefrontRoot } from '@/features/storefront/components/StorefrontRoot';
import { AssistantProvider, AssistantHeaderTrigger, AssistantPanelConnector } from '@/features/assistant';

/** Tienda pública con el asistente conectado (composición de dos features en la capa de aplicación). */
export const StorefrontShell = () => (
  <AssistantProvider>
    <StorefrontRoot assistantHeaderSlot={<AssistantHeaderTrigger />} assistantSlot={<AssistantPanelConnector />} />
  </AssistantProvider>
);
