import { lazy, Suspense, useState, useEffect } from 'react';
import { createBrowserRouter, RouterProvider, Route, createRoutesFromElements, Navigate } from 'react-router-dom';
import { AppProviders } from './providers';
import { RequireAuth, RequireRole } from './router';
import { Layout } from './layouts';
import { Skeleton } from '@/shared/ui';
import { ErrorBoundary } from '@/app/errors';
import { loadSurfaceConfig } from '@/shared/api';
import { resolveSurface, SurfaceConfig, DEFAULT_SURFACE_CONFIG } from './surface';

// Storefront pages (Sesión 12C & 12D)
const StorefrontRoot = lazy(() => import('@/features/storefront/components/StorefrontRoot').then((m) => ({ default: m.StorefrontRoot })));
const StorefrontHome = lazy(() => import('@/features/storefront/pages/StorefrontHome').then((m) => ({ default: m.StorefrontHome })));
const CategoryPage = lazy(() => import('@/features/storefront/pages/CategoryPage').then((m) => ({ default: m.CategoryPage })));
const SearchPage = lazy(() => import('@/features/storefront/pages/SearchPage').then((m) => ({ default: m.SearchPage })));
const ProductDetailPage = lazy(() => import('@/features/storefront/pages/ProductDetailPage').then((m) => ({ default: m.ProductDetailPage })));
const CartPage = lazy(() => import('@/features/storefront/pages/CartPage').then((m) => ({ default: m.CartPage })));
const CheckoutPage = lazy(() => import('@/features/storefront/pages/CheckoutPage').then((m) => ({ default: m.CheckoutPage })));
const CheckoutResultPage = lazy(() => import('@/features/storefront/pages/CheckoutResultPage').then((m) => ({ default: m.CheckoutResultPage })));
const OrderConfirmationPage = lazy(() => import('@/features/storefront/pages/OrderConfirmationPage').then((m) => ({ default: m.OrderConfirmationPage })));

// Panel Feature pages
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

// Panel App pages
const HelpPage = lazy(() => import('./pages').then((m) => ({ default: m.HelpPage })));
const AppHealth = lazy(() => import('./pages').then((m) => ({ default: m.AppHealth })));
const DesignSystemShowcase = lazy(() => import('./pages').then((m) => ({ default: m.DesignSystemShowcase })));
const NotFoundPage = lazy(() => import('./pages').then((m) => ({ default: m.NotFoundPage })));
const OnboardingPage = lazy(() => import('./pages').then((m) => ({ default: m.OnboardingPage })));
const SignupPage = lazy(() => import('./pages').then((m) => ({ default: m.SignupPage })));
const StoreSettingsPage = lazy(() => import('@/features/store-settings').then((m) => ({ default: m.StoreSettingsPage })));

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

// 1. PANEL ROUTER: Private administration panel routes
const panelRouter = createBrowserRouter(
  createRoutesFromElements(
    <Route path="/" element={<ErrorBoundary><Suspense fallback={<PageSkeletonLoader />}><Layout /></Suspense></ErrorBoundary>}>
      {/* Root panel path: Dashboard protected by RequireAuth */}
      <Route index element={<RequireAuth><RequireRole allowedRoles={[...ALL_ROLES]}><Dashboard /></RequireRole></RequireAuth>} />
      
      {/* Protected Navigation Routes */}
      <Route path="conversations" element={<RequireAuth><RequireRole allowedRoles={[...ALL_ROLES]}><Conversations /></RequireRole></RequireAuth>}>
        <Route path=":id" element={<Conversations />} />
      </Route>
      <Route path="catalog" element={<RequireAuth><RequireRole allowedRoles={[...ALL_ROLES]}><Catalog /></RequireRole></RequireAuth>} />
      <Route path="contacts" element={<RequireAuth><RequireRole allowedRoles={[...ALL_ROLES]}><Leads /></RequireRole></RequireAuth>} />
      <Route path="bots" element={<RequireAuth><RequireRole allowedRoles={[...ADMIN_ROLES]}><Bots /></RequireRole></RequireAuth>} />
      <Route path="bots/config" element={<RequireAuth><RequireRole allowedRoles={[...ADMIN_ROLES]}><BotConfigDetail /></RequireRole></RequireAuth>} />
      <Route path="settings" element={<RequireAuth><RequireRole allowedRoles={[...ADMIN_ROLES]}><Settings /></RequireRole></RequireAuth>} />
      <Route path="team" element={<RequireAuth><RequireRole allowedRoles={[...ADMIN_ROLES]}><TeamManagement /></RequireRole></RequireAuth>} />
      <Route path="store-settings" element={<RequireAuth><RequireRole allowedRoles={['owner', 'admin', 'viewer']}><StoreSettingsPage /></RequireRole></RequireAuth>} />
      <Route path="subscription" element={<RequireAuth><RequireRole allowedRoles={[...ADMIN_ROLES]}><SubscriptionPage /></RequireRole></RequireAuth>} />
      <Route path="help" element={<RequireAuth><RequireRole allowedRoles={[...ALL_ROLES]}><HelpPage /></RequireRole></RequireAuth>} />
      <Route path="health" element={<RequireAuth><RequireRole allowedRoles={[...ADMIN_ROLES]}><AppHealth /></RequireRole></RequireAuth>} />
      <Route path="ui" element={<DesignSystemShowcase />} />

      {/* Public Auth & Onboarding Routes */}
      <Route path="login" element={<Login />} />
      <Route path="signup" element={<SignupPage />} />
      <Route path="register" element={<Register />} />
      <Route path="verify-email" element={<VerifyEmail />} />
      <Route path="forgot-password" element={<ForgotPassword />} />
      <Route path="reset-password" element={<ResetPassword />} />
      <Route path="onboarding" element={<RequireAuth><OnboardingPage /></RequireAuth>} />

      {/* Internal redirects */}
      <Route path="orders" element={<Navigate to="/catalog" replace />} />
      <Route path="leads" element={<Navigate to="/contacts" replace />} />
      <Route path="channels" element={<Navigate to="/settings" replace />} />
      <Route path="dashboard" element={<Navigate to="/" replace />} />

      {/* 404 Fallback */}
      <Route path="*" element={<NotFoundPage />} />
    </Route>
  )
);

// 2. STORE ROUTER: Public storefront routes
const storeRouter = createBrowserRouter(
  createRoutesFromElements(
    <Route path="/" element={<Suspense fallback={<PageSkeletonLoader />}><ErrorBoundary><StorefrontRoot /></ErrorBoundary></Suspense>}>
      <Route index element={<StorefrontHome />} />
      <Route path="c/:slug" element={<CategoryPage />} />
      <Route path="search" element={<SearchPage />} />
      <Route path="p/:slug" element={<ProductDetailPage />} />
      <Route path="cart" element={<CartPage />} />
      <Route path="checkout" element={<CheckoutPage />} />
      <Route path="checkout/result" element={<CheckoutResultPage />} />
      <Route path="order/:id" element={<OrderConfirmationPage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Route>
  )
);

export default function App() {
  const [config, setConfig] = useState<SurfaceConfig>(DEFAULT_SURFACE_CONFIG);

  useEffect(() => {
    loadSurfaceConfig().then((data) => {
      if (data && Array.isArray(data.panelHosts) && Array.isArray(data.storeHostPatterns)) {
        setConfig(data);
      }
    });
  }, []);

  const currentHost = typeof window !== 'undefined' ? window.location.hostname : 'localhost';
  const surface = resolveSurface(currentHost, config);

  const activeRouter = surface === 'store' ? storeRouter : panelRouter;

  return (
    <AppProviders>
      <RouterProvider router={activeRouter} />
    </AppProviders>
  );
}
