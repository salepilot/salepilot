import { lazy, Suspense } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { SessionProvider } from '@/features/auth';
import { ThemeProvider } from '@/shared/theme';
import { BootSkeleton } from './components/RouteSkeleton';
import { AdminShell } from './layouts/AdminShell';
import { ForbiddenPage } from './pages/ForbiddenPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { RequirePermission, RequireSession } from './router/guards';
import { CP_PATHS, CP_SECTIONS } from './router/routes.constants';

const AccessPage = lazy(() => import('@/features/auth/pages/AccessPage'));
const HomePage = lazy(() => import('./pages/HomePage'));
const ComingSoonPage = lazy(() => import('./pages/ComingSoonPage'));
const DashboardPage = lazy(() => import('@/features/dashboard/pages/DashboardPage'));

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
                {section.id === 'dashboard' ? <DashboardPage /> : <ComingSoonPage section={section} />}
              </RequirePermission>
            }
          />
        ))}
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
