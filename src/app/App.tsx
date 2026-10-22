import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AppProviders } from './providers';
import { RequireAuth, RequireRole } from './router';
import { Layout } from './layouts';
import { Skeleton } from '@/shared/ui';
import { ErrorBoundary } from '@/app/errors';

// Lazy loaded feature pages
const Dashboard = lazy(() => import('@/features/dashboard').then((m) => ({ default: m.Dashboard })));
const Conversations = lazy(() => import('@/features/conversations').then((m) => ({ default: m.Conversations })));
const Bots = lazy(() => import('@/features/bot').then((m) => ({ default: m.Bots })));
const BotConfigDetail = lazy(() => import('@/features/bot').then((m) => ({ default: m.BotConfigDetail })));
const Catalog = lazy(() => import('@/features/orders').then((m) => ({ default: m.Catalog })));
const Leads = lazy(() => import('@/features/contacts').then((m) => ({ default: m.Leads })));
const SubscriptionPage = lazy(() => import('@/features/billing').then((m) => ({ default: m.SubscriptionPage })));
const Settings = lazy(() => import('@/features/channels').then((m) => ({ default: m.Settings })));
const TeamManagement = lazy(() => import('@/features/team').then((m) => ({ default: m.TeamManagement })));
const Login = lazy(() => import('@/features/auth').then((m) => ({ default: m.Login })));
const Register = lazy(() => import('@/features/auth').then((m) => ({ default: m.Register })));

// Lazy loaded app pages
const HelpPage = lazy(() => import('./pages').then((m) => ({ default: m.HelpPage })));
const AppHealth = lazy(() => import('./pages').then((m) => ({ default: m.AppHealth })));
const DesignSystemShowcase = lazy(() => import('./pages').then((m) => ({ default: m.DesignSystemShowcase })));
const NotFoundPage = lazy(() => import('./pages').then((m) => ({ default: m.NotFoundPage })));
const SignupPage = lazy(() => import('./pages').then((m) => ({ default: m.SignupPage })));
const VerifyEmailPage = lazy(() => import('./pages').then((m) => ({ default: m.VerifyEmailPage })));
const ForgotPasswordPage = lazy(() => import('./pages').then((m) => ({ default: m.ForgotPasswordPage })));
const OnboardingPage = lazy(() => import('./pages').then((m) => ({ default: m.OnboardingPage })));

const PageSkeletonLoader = () => (
  <div className="p-4 sm:p-8 space-y-6 max-w-5xl mx-auto w-full animate-pulse" aria-busy="true" aria-label="Cargando contenido">
    <div className="flex items-center justify-between gap-4">
      <Skeleton className="h-8 w-48 rounded-xl" />
      <Skeleton className="h-8 w-24 rounded-xl" />
    </div>
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
      <Skeleton className="h-28 w-full rounded-2xl" />
      <Skeleton className="h-28 w-full rounded-2xl" />
      <Skeleton className="h-28 w-full rounded-2xl" />
    </div>
    <Skeleton className="h-72 w-full rounded-2xl" />
  </div>
);

const ALL_ROLES = ['owner', 'admin', 'agent', 'viewer', 'manager'] as const;
const ADMIN_ROLES = ['owner', 'admin'] as const;

export default function App() {
  return (
    <AppProviders>
      <BrowserRouter>
        <Suspense fallback={<PageSkeletonLoader />}>
          <Routes>
            {/* Public Routes */}
            <Route
              path="/login"
              element={
                <ErrorBoundary>
                  <Login />
                </ErrorBoundary>
              }
            />
            <Route
              path="/register"
              element={
                <ErrorBoundary>
                  <Register />
                </ErrorBoundary>
              }
            />
            <Route path="/signup" element={<SignupPage />} />
            <Route path="/verify-email" element={<VerifyEmailPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />

            {/* Public Design System Showcase outside shell */}
            <Route path="/ui" element={<DesignSystemShowcase />} />

            {/* Protected Onboarding Flow */}
            <Route
              path="/onboarding"
              element={
                <RequireAuth>
                  <ErrorBoundary>
                    <OnboardingPage />
                  </ErrorBoundary>
                </RequireAuth>
              }
            />

            {/* Protected App Shell Layout */}
            <Route
              path="/"
              element={
                <RequireAuth>
                  <Layout />
                </RequireAuth>
              }
            >
              {/* Main Dashboard / Inicio */}
              <Route
                index
                element={
                  <ErrorBoundary>
                    <RequireRole allowedRoles={[...ALL_ROLES]}>
                      <Dashboard />
                    </RequireRole>
                  </ErrorBoundary>
                }
              />

              {/* Chats */}
              <Route
                path="conversations"
                element={
                  <ErrorBoundary>
                    <RequireRole allowedRoles={[...ALL_ROLES]}>
                      <Conversations />
                    </RequireRole>
                  </ErrorBoundary>
                }
              />

              {/* Catálogo & Pedidos */}
              <Route
                path="catalog"
                element={
                  <ErrorBoundary>
                    <RequireRole allowedRoles={[...ALL_ROLES]}>
                      <Catalog />
                    </RequireRole>
                  </ErrorBoundary>
                }
              />
              <Route path="orders" element={<Navigate to="/catalog" replace />} />

              {/* Contactos & Leads */}
              <Route
                path="contacts"
                element={
                  <ErrorBoundary>
                    <RequireRole allowedRoles={[...ALL_ROLES]}>
                      <Leads />
                    </RequireRole>
                  </ErrorBoundary>
                }
              />
              <Route path="leads" element={<Navigate to="/contacts" replace />} />

              {/* Bot Configuration */}
              <Route
                path="bots"
                element={
                  <ErrorBoundary>
                    <RequireRole allowedRoles={[...ADMIN_ROLES]}>
                      <Bots />
                    </RequireRole>
                  </ErrorBoundary>
                }
              />
              <Route
                path="bots/config"
                element={
                  <ErrorBoundary>
                    <RequireRole allowedRoles={[...ADMIN_ROLES]}>
                      <BotConfigDetail />
                    </RequireRole>
                  </ErrorBoundary>
                }
              />

              {/* Settings / Canales */}
              <Route
                path="settings"
                element={
                  <ErrorBoundary>
                    <RequireRole allowedRoles={[...ADMIN_ROLES]}>
                      <Settings />
                    </RequireRole>
                  </ErrorBoundary>
                }
              />
              <Route path="channels" element={<Navigate to="/settings" replace />} />

              {/* Team Management */}
              <Route
                path="team"
                element={
                  <ErrorBoundary>
                    <RequireRole allowedRoles={[...ADMIN_ROLES]}>
                      <TeamManagement />
                    </RequireRole>
                  </ErrorBoundary>
                }
              />

              {/* Subscription & Billing */}
              <Route
                path="subscription"
                element={
                  <ErrorBoundary>
                    <RequireRole allowedRoles={[...ADMIN_ROLES]}>
                      <SubscriptionPage />
                    </RequireRole>
                  </ErrorBoundary>
                }
              />

              {/* Help Center */}
              <Route
                path="help"
                element={
                  <ErrorBoundary>
                    <RequireRole allowedRoles={[...ALL_ROLES]}>
                      <HelpPage />
                    </RequireRole>
                  </ErrorBoundary>
                }
              />

              {/* App Health */}
              <Route
                path="health"
                element={
                  <ErrorBoundary>
                    <RequireRole allowedRoles={[...ADMIN_ROLES]}>
                      <AppHealth />
                    </RequireRole>
                  </ErrorBoundary>
                }
              />

              {/* Catch-all inside shell -> 404 */}
              <Route path="*" element={<NotFoundPage />} />
            </Route>

            {/* Global Catch-all -> 404 */}
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </AppProviders>
  );
}
