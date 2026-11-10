import { StorefrontRoot } from '@/features/storefront';
import { AssistantProvider, AssistantPanelConnector } from '@/features/assistant';

/** Tienda pública con el asistente conectado (composición de dos features en la capa de aplicación). */
export const StorefrontShell = () => (
  <AssistantProvider>
    <StorefrontRoot assistantSlot={<AssistantPanelConnector />} />
  </AssistantProvider>
);
