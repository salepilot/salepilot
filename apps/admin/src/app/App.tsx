import { lazy, Suspense, type ReactElement } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { SessionProvider } from '@/features/auth';
import { ThemeProvider } from '@/shared/theme';
import { BootSkeleton } from './components/RouteSkeleton';
import { AdminShell } from './layouts/AdminShell';
import { ForbiddenPage } from './pages/ForbiddenPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { RequirePermission, RequireSession } from './router/guards';
import { CP_PATHS, CP_SECTIONS, ROUTE_PERMISSIONS, type CpSection } from './router/routes.constants';

const AccessPage = lazy(() => import('@/features/auth/pages/AccessPage'));
const HomePage = lazy(() => import('./pages/HomePage'));
const DashboardPage = lazy(() => import('@/features/dashboard/pages/DashboardPage'));
const TenantsPage = lazy(() => import('@/features/tenants/pages/TenantsPage'));
const TenantDetailPage = lazy(() => import('@/features/tenants/pages/TenantDetailPage'));
const UsersPage = lazy(() => import('@/features/users/pages/UsersPage'));
const UserDetailPage = lazy(() => import('@/features/users/pages/UserDetailPage'));
const FlagsPage = lazy(() => import('@/features/flags/pages/FlagsPage'));
const SandboxPage = lazy(() => import('@/features/sandbox/pages/SandboxPage'));
const UiLabPage = lazy(() => import('@/features/uilab/pages/UiLabPage'));
const DesignAdminPage = lazy(() => import('@/features/design/pages/DesignAdminPage'));
const AuditPage = lazy(() => import('@/features/audit/pages/AuditPage'));
const AccountsPage = lazy(() => import('@/features/accounts/pages/AccountsPage'));
const PricingPage = lazy(() => import('@/features/pricing/pages/PricingPage'));
const PromotionsPage = lazy(() => import('@/features/promotions/pages/PromotionsPage'));
const BannersPage = lazy(() => import('@/features/banners/pages/BannersPage'));
const PlansPage = lazy(() => import('@/features/platform/pages/PlansPage'));
const OperationsPage = lazy(() => import('@/features/platform/pages/OperationsPage'));
const PrivacyPage = lazy(() => import('@/features/platform/pages/PrivacyPage'));
const SupportPage = lazy(() => import('@/features/platform/pages/SupportPage'));
const AbusePage = lazy(() => import('@/features/platform/pages/AbusePage'));

/** Pantalla de cada sección del menú. Una sola tabla: una sección nueva sin pantalla no compila. */
const SECTION_PAGES: Record<CpSection['id'], ReactElement> = {
  dashboard: <DashboardPage />,
  tenants: <TenantsPage />,
  users: <UsersPage />,
  pricing: <PricingPage />,
  plans: <PlansPage />,
  operations: <OperationsPage />,
  privacy: <PrivacyPage />,
  support: <SupportPage />,
  abuse: <AbusePage />,
  promotions: <PromotionsPage />,
  banners: <BannersPage />,
  flags: <FlagsPage />,
  sandbox: <SandboxPage />,
  uiLab: <UiLabPage />,
  designAdmin: <DesignAdminPage />,
  audit: <AuditPage />,
  accounts: <AccountsPage />,
};

/**
 * Rutas del Control Plane. Las rutas del panel y de la tienda no existen aquí, ni estas existen allí:
 * son superficies distintas por host. Cada sección va tras la guarda de su permiso (mapa único en routes.constants).
 */
export const AppRoutes = () => (
  <Routes>
    <Route
      path={CP_PATHS.access}
      element={
        <Suspense fallback={<BootSkeleton />}>
          <AccessPage />
        </Suspense>
      }
    />
    <Route element={<RequireSession />}>
      <Route element={<AdminShell />}>
        <Route index element={<HomePage />} />
        {CP_SECTIONS.map((section) => (
          <Route
            key={section.id}
            path={section.path}
            element={
              <RequirePermission permission={section.permission}>
                {SECTION_PAGES[section.id]}
              </RequirePermission>
            }
          />
        ))}
        {/* La ficha hereda el permiso de /negocios (tenant:read) del mapa único; suspender exige además tenant:suspend en el servidor. */}
        <Route
          path={`${CP_PATHS.tenants}/:tenantId`}
          element={
            <RequirePermission permission={ROUTE_PERMISSIONS[CP_PATHS.tenants] ?? 'tenant:read'}>
              <TenantDetailPage />
            </RequirePermission>
          }
        />
        <Route
          path={`${CP_PATHS.users}/:userId`}
          element={
            <RequirePermission permission={ROUTE_PERMISSIONS[CP_PATHS.users] ?? 'user:read'}>
              <UserDetailPage />
            </RequirePermission>
          }
        />
        <Route path={CP_PATHS.forbidden} element={<ForbiddenPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Route>
  </Routes>
);

export const App = () => (
  <ThemeProvider>
    <SessionProvider>
      <BrowserRouter>
        <Suspense fallback={<BootSkeleton />}>
          <AppRoutes />
        </Suspense>
      </BrowserRouter>
    </SessionProvider>
  </ThemeProvider>
);
