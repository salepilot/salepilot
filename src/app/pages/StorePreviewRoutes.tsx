import React from 'react';
import { MemoryRouter, Route, Routes, useInRouterContext } from 'react-router-dom';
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
import { PreviewNavigationGuard } from '@/shared/commerce';
import { STORE_PATHS } from '@/app/router/paths';

/**
 * Rutas navegables de la tienda dentro de la vista previa del editor. Usa las páginas reales sobre un router
 * en memoria: los enlaces de la cabecera, las tarjetas y el pie funcionan sin salir del iframe y sin consultar
 * la tienda publicada. Checkout, pedidos y reservas quedan bloqueados por `PreviewNavigationGuard`.
 */
export const StorePreviewRoutes: React.FC = () => {
  // Doble red de seguridad: React Router no admite dos routers anidados. La app monta la vista previa
  // fuera de su router; si alguien vuelve a montarla dentro, se evita el error y no se pinta nada.
  const insideRouter = useInRouterContext();
  if (insideRouter) return null;

  return (
    <MemoryRouter initialEntries={[STORE_PATHS.home]}>
      <PreviewNavigationGuard />
      <Routes>
        <Route path={STORE_PATHS.home} element={<StorefrontRoot />}>
          <Route index element={<StorefrontHome />} />
          <Route path={STORE_PATHS.category} element={<CategoryPage />} />
          <Route path={STORE_PATHS.search} element={<SearchPage />} />
          <Route path={STORE_PATHS.product} element={<ProductDetailPage />} />
          <Route path={STORE_PATHS.cart} element={<CartPage />} />
          <Route path={STORE_PATHS.policies} element={<LegalPoliciesPage />} />
          <Route path={STORE_PATHS.policy} element={<LegalPolicyPage />} />
        </Route>
      </Routes>
    </MemoryRouter>
  );
};
