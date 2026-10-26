import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AppProviders } from './providers';
import { RequireAuth, RequireRole } from './router';
import { Layout } from './layouts';
import { Skeleton } from '@/shared/ui';
import { ErrorBoundary } from '@/app/errors';

// Storefront pages (Sesión 12C & 12D)
const StorefrontRoot = lazy(() => import('@/features/storefront').then((m) => ({ default: m.StorefrontRoot })));
const StorefrontHome = lazy(() => import('@/features/storefront').then((m) => ({ default: m.StorefrontHome })));
const CategoryPage = lazy(() => import('@/features/storefront').then((m) => ({ default: m.CategoryPage })));
const SearchPage = lazy(() => import('@/features/storefront').then((m) => ({ default: m.SearchPage })));
const ProductDetailPage = lazy(() => import('@/features/storefront').then((m) => ({ default: m.ProductDetailPage })));
const CartPage = lazy(() => import('@/features/storefront').then((m) => ({ default: m.CartPage })));
const CheckoutPage = lazy(() => import('@/features/storefront').then((m) => ({ default: m.CheckoutPage })));
const CheckoutResultPage = lazy(() => import('@/features/storefront').then((m) => ({ default: m.CheckoutResultPage })));
const OrderConfirmationPage = lazy(() => import('@/features/storefront').then((m) => ({ default: m.OrderConfirmationPage })));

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
const ForgotPassword = lazy(() => import('@/features/auth').then((m) => ({ default: m.ForgotPassword })));
const ResetPassword = lazy(() => import('@/features/auth').then((m) => ({ default: m.ResetPassword })));
const VerifyEmail = lazy(() => import('@/features/auth').then((m) => ({ default: m.VerifyEmail })));

// Lazy loaded app pages
const HelpPage = lazy(() => import('./pages').then((m) => ({ default: m.HelpPage })));
const AppHealth = lazy(() => import('./pages').then((m) => ({ default: m.AppHealth })));
const DesignSystemShowcase = lazy(() => import('./pages').then((m) => ({ default: m.DesignSystemShowcase })));
const NotFoundPage = lazy(() => import('./pages').then((m) => ({ default: m.NotFoundPage })));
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
            {/* Public Storefront Routes (Sesión 12C & 12D) */}
            <Route
              path="/"
              element={
                <ErrorBoundary>
                  <StorefrontRoot>
                    <StorefrontHome />
                  </StorefrontRoot>
                </ErrorBoundary>
              }
            />
            <Route
              path="/c/:slug"
              element={
                <ErrorBoundary>
                  <StorefrontRoot>
                    <CategoryPage />
                  </StorefrontRoot>
                </ErrorBoundary>
              }
            />
            <Route
              path="/search"
              element={
                <ErrorBoundary>
                  <StorefrontRoot>
                    <SearchPage />
                  </StorefrontRoot>
                </ErrorBoundary>
              }
            />
            <Route
              path="/p/:slug"
              element={
                <ErrorBoundary>
                  <StorefrontRoot>
                    <ProductDetailPage />
                  </StorefrontRoot>
                </ErrorBoundary>
              }
            />
            <Route
              path="/cart"
              element={
                <ErrorBoundary>
                  <StorefrontRoot>
                    <CartPage />
                  </StorefrontRoot>
                </ErrorBoundary>
              }
            />
            <Route
              path="/checkout"
              element={
                <ErrorBoundary>
                  <StorefrontRoot>
                    <CheckoutPage />
                  </StorefrontRoot>
                </ErrorBoundary>
              }
            />
            <Route
              path="/checkout/result"
              element={
                <ErrorBoundary>
                  <StorefrontRoot>
                    <CheckoutResultPage />
                  </StorefrontRoot>
                </ErrorBoundary>
              }
            />
            <Route
              path="/order/:id"
              element={
                <ErrorBoundary>
                  <StorefrontRoot>
                    <OrderConfirmationPage />
                  </StorefrontRoot>
                </ErrorBoundary>
              }
            />

            {/* Auth Routes */}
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
            <Route path="/verify-email" element={<VerifyEmail />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />

            {/* Public Design System Showcase */}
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

            {/* Protected Admin Panel Layout (/admin/*) */}
            <Route
              path="/admin"
              element={
                <RequireAuth>
                  <Layout />
                </RequireAuth>
              }
            >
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
              <Route
                path="conversations"
                element={
                  <ErrorBoundary>
                    <RequireRole allowedRoles={[...ALL_ROLES]}>
                      <Conversations />
                    </RequireRole>
                  </ErrorBoundary>
                }
              >
                <Route path=":id" element={<Conversations />} />
              </Route>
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
              <Route path="*" element={<NotFoundPage />} />
            </Route>

            {/* Compatibility Redirects */}
            <Route path="/dashboard" element={<Navigate to="/admin" replace />} />
            <Route path="/catalog" element={<Navigate to="/admin/catalog" replace />} />
            <Route path="/orders" element={<Navigate to="/admin/catalog" replace />} />
            <Route path="/contacts" element={<Navigate to="/admin/contacts" replace />} />
            <Route path="/leads" element={<Navigate to="/admin/contacts" replace />} />
            <Route path="/conversations" element={<Navigate to="/admin/conversations" replace />} />
            <Route path="/bots" element={<Navigate to="/admin/bots" replace />} />
            <Route path="/settings" element={<Navigate to="/admin/settings" replace />} />
            <Route path="/channels" element={<Navigate to="/admin/settings" replace />} />
            <Route path="/team" element={<Navigate to="/admin/team" replace />} />
            <Route path="/subscription" element={<Navigate to="/admin/subscription" replace />} />
            <Route path="/help" element={<Navigate to="/admin/help" replace />} />
            <Route path="/health" element={<Navigate to="/admin/health" replace />} />

            {/* Global Catch-all -> 404 */}
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </AppProviders>
  );
}
