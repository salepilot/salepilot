import React, { useEffect } from 'react';
import { MemoryRouter, Route, Routes, useInRouterContext, useNavigate } from 'react-router-dom';
import {
  CartPage,
  CategoryPage,
  ProductDetailPage,
  SearchPage,
  StorefrontHome,
  StorefrontRoot,
} from '@/features/storefront';
import { LegalPoliciesPage } from '@/features/storefront/pages/LegalPoliciesPage';
import { LegalPolicyPage } from '@/features/storefront/pages/LegalPolicyPage';
import { StoreNotFoundPage } from '@/features/storefront/pages/StoreNotFoundPage';
import { PreviewNavigationGuard } from '@/shared/commerce';
import { isStorePreviewNavigateMessage } from '@/shared/storefront-theme';
import { STORE_PATHS } from '@/app/router/paths';

/**
 * Rutas navegables de la tienda dentro de la vista previa del editor. Usa las páginas reales sobre un router
 * en memoria: los enlaces de la cabecera, las tarjetas y el pie funcionan sin salir del iframe y sin consultar
 * la tienda publicada. Checkout, pedidos y reservas quedan bloqueados por `PreviewNavigationGuard`.
 */
/** Abre la página que pide el editor (la de la tarea abierta). Solo acepta mensajes del panel que embebe la vista previa. */
const PreviewNavigationBridge: React.FC<{ panelOrigin: string }> = ({ panelOrigin }) => {
  const navigate = useNavigate();

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== panelOrigin || event.source !== window.parent) return;
      const data: unknown = event.data;
      if (!isStorePreviewNavigateMessage(data)) return;
      navigate(data.path);
    };

    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [navigate, panelOrigin]);

  return null;
};

interface StorePreviewRoutesProps {
  panelOrigin: string;
  /** Página con la que arranca el router: la que el editor pidió antes de que la tienda montara sus rutas. */
  initialPath?: string;
}

export const StorePreviewRoutes: React.FC<StorePreviewRoutesProps> = ({ panelOrigin, initialPath }) => {
  // Doble red de seguridad: React Router no admite dos routers anidados. La app monta la vista previa
  // fuera de su router; si alguien vuelve a montarla dentro, se evita el error y no se pinta nada.
  const insideRouter = useInRouterContext();
  if (insideRouter) return null;

  return (
    <MemoryRouter initialEntries={[initialPath ?? STORE_PATHS.home]}>
      <PreviewNavigationGuard />
      <PreviewNavigationBridge panelOrigin={panelOrigin} />
      <Routes>
        <Route path={STORE_PATHS.home} element={<StorefrontRoot />}>
          <Route index element={<StorefrontHome />} />
          <Route path={STORE_PATHS.category} element={<CategoryPage />} />
          <Route path={STORE_PATHS.search} element={<SearchPage />} />
          <Route path={STORE_PATHS.product} element={<ProductDetailPage />} />
          <Route path={STORE_PATHS.cart} element={<CartPage />} />
          <Route path={STORE_PATHS.policies} element={<LegalPoliciesPage />} />
          <Route path={STORE_PATHS.policy} element={<LegalPolicyPage />} />
          <Route path={STORE_PATHS.notFound} element={<StoreNotFoundPage />} />
        </Route>
      </Routes>
    </MemoryRouter>
  );
};
