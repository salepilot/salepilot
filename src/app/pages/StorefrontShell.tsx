import { StorefrontRoot } from '@/features/storefront';
import { AssistantProvider, AssistantHeaderTrigger, AssistantPanelConnector } from '@/features/assistant';
import { readAppearancePreviewRequest } from '@/shared/storefront-theme';
import { DEFAULT_SURFACE_CONFIG } from '../surface';
import { StoreAppearancePreviewShell } from './StoreAppearancePreviewShell';

/** Orígenes del panel con el mismo protocolo y puerto de la tienda: únicos autorizados a mandar la vista previa. */
const panelOrigins = (): Set<string> => {
  const { protocol, port } = window.location;
  const portSuffix = port ? `:${port}` : '';
  return new Set(DEFAULT_SURFACE_CONFIG.panelHosts.map((host) => `${protocol}//${host}${portSuffix}`));
};

/** Tienda pública con el asistente conectado (composición de dos features en la capa de aplicación). */
export const StorefrontShell = () => {
  const preview = readAppearancePreviewRequest(window.location.search);
  // Sin padre no hay editor al que responder: una visita directa a la URL nunca se queda en el esqueleto.
  if (preview && window.parent !== window && panelOrigins().has(preview.panelOrigin)) {
    return <StoreAppearancePreviewShell panelOrigin={preview.panelOrigin} />;
  }

  return (
    <AssistantProvider>
      <StorefrontRoot assistantHeaderSlot={<AssistantHeaderTrigger />} assistantSlot={<AssistantPanelConnector />} />
    </AssistantProvider>
  );
};
