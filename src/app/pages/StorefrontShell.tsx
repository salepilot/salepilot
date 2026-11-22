import type { ReactNode } from 'react';
import { StorefrontRoot } from '@/features/storefront';
import { AssistantProvider, AssistantPanelConnector } from '@/features/assistant';
import { RouteErrorBoundary } from '@/app/errors';

/** Falla una ruta de la tienda: el aviso (con reintento) ocupa el contenido y la cabecera y el pie se conservan. */
const StoreRouteBoundary = ({ children }: { children: ReactNode }) => (
  <RouteErrorBoundary variant="inline">{children}</RouteErrorBoundary>
);

/** Tienda pública con el asistente conectado (composición de dos features en la capa de aplicación). */
export const StorefrontShell = () => (
  <AssistantProvider>
    <StorefrontRoot assistantSlot={<AssistantPanelConnector />} routeBoundary={StoreRouteBoundary} />
  </AssistantProvider>
);
