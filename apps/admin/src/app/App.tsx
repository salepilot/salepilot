import { lazy, Suspense } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { SessionProvider } from '@/features/auth';
import { ThemeProvider } from '@/shared/theme';
import { BootSkeleton } from './components/RouteSkeleton';
import { AdminShell } from './layouts/AdminShell';
import { ForbiddenPage } from './pages/ForbiddenPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { RequirePermission, RequireSession } from './router/guards';
import { CP_PATHS, CP_SECTIONS, isSectionAvailable, ROUTE_PERMISSIONS } from './router/routes.constants';

const AccessPage = lazy(() => import('@/features/auth/pages/AccessPage'));
const HomePage = lazy(() => import('./pages/HomePage'));
const ComingSoonPage = lazy(() => import('./pages/ComingSoonPage'));
const DashboardPage = lazy(() => import('@/features/dashboard/pages/DashboardPage'));
const TenantsPage = lazy(() => import('@/features/tenants/pages/TenantsPage'));
const TenantDetailPage = lazy(() => import('@/features/tenants/pages/TenantDetailPage'));
const PlansPage = lazy(() => import('@/features/plans/pages/PlansPage'));
const PlanEditorPage = lazy(() => import('@/features/plans/pages/PlanEditorPage'));
const UsersPage = lazy(() => import('@/features/users/pages/UsersPage'));
const FlagsPage = lazy(() => import('@/features/flags/pages/FlagsPage'));
const AuditPage = lazy(() => import('@/features/audit/pages/AuditPage'));
const SandboxPage = lazy(() => import('@/features/sandbox/pages/SandboxPage'));
const DesignAdminPage = lazy(() => import('@/features/design/pages/DesignAdminPage'));
const UiLabPage = lazy(() => import('@/features/ui-lab/pages/UiLabPage'));
const AccountsPage = lazy(() => import('@/features/accounts/pages/AccountsPage'));
const AccountSecurityPage = lazy(() => import('@/features/auth/pages/AccountSecurityPage'));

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
        {/* Regla «Modo desarrollo»: las secciones de fase futura solo se registran en desarrollo; fuera de él caen en 404. */}
        {CP_SECTIONS.filter((section) => isSectionAvailable(section)).map((section) => (
          <Route
            key={section.id}
            path={section.path}
            element={
              <RequirePermission permission={section.permission}>
                {section.id === 'dashboard' ? (
                  <DashboardPage />
                ) : section.id === 'tenants' ? (
                  <TenantsPage />
                ) : section.id === 'plans' ? (
                  <PlansPage />
                ) : section.id === 'users' ? (
                  <UsersPage />
                ) : section.id === 'flags' ? (
                  <FlagsPage />
                ) : section.id === 'audit' ? (
                  <AuditPage />
                ) : section.id === 'sandbox' ? (
                  <SandboxPage />
                ) : section.id === 'designAdmin' ? (
                  <DesignAdminPage />
                ) : section.id === 'uiLab' ? (
                  <UiLabPage />
                ) : section.id === 'accounts' ? (
                  <AccountsPage />
                ) : (
                  <ComingSoonPage section={section} />
                )}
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
        {/* El editor de un plan hereda el permiso de /planes (plans:read); guardar exige además plans:write en el servidor. */}
        <Route
          path={`${CP_PATHS.plans}/:planId`}
          element={
            <RequirePermission permission={ROUTE_PERMISSIONS[CP_PATHS.plans] ?? 'plans:read'}>
              <PlanEditorPage />
            </RequirePermission>
          }
        />
        {/* Seguridad de la propia cuenta: basta la sesión (regenerar códigos exige además el TOTP vigente en el servidor). */}
        <Route path={CP_PATHS.accountSecurity} element={<AccountSecurityPage />} />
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
