import { lazy, Suspense, useState, useEffect } from 'react';
import type { ReactNode } from 'react';
import { createBrowserRouter, RouterProvider, Route, createRoutesFromElements, Navigate, Outlet } from 'react-router-dom';
import { AppProviders } from './providers';
import { GuestOnly, RequireAuth, RequireRole } from './router';
import { AppLayout, AuthLayout } from './layouts';
import { useAuth } from '@/features/auth';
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
export const RegisterRoute = lazy(() => import('@/features/auth').then((m) => ({ default: m.Register })));
const ForgotPassword = lazy(() => import('@/features/auth').then((m) => ({ default: m.ForgotPassword })));
const ResetPassword = lazy(() => import('@/features/auth').then((m) => ({ default: m.ResetPassword })));
const VerifyEmail = lazy(() => import('@/features/auth').then((m) => ({ default: m.VerifyEmail })));
const AcceptInvitation = lazy(() => import('@/features/auth').then((m) => ({ default: m.Register })));

// Panel App pages
const HelpPage = lazy(() => import('./pages').then((m) => ({ default: m.HelpPage })));
const AppHealth = lazy(() => import('./pages').then((m) => ({ default: m.AppHealth })));
const DesignSystemShowcase = lazy(() => import('./pages').then((m) => ({ default: m.DesignSystemShowcase })));
const NotFoundPage = lazy(() => import('./pages').then((m) => ({ default: m.NotFoundPage })));
const OnboardingPage = lazy(() => import('./pages').then((m) => ({ default: m.OnboardingPage })));
const StoreSettingsPage = lazy(() => import('./pages').then((m) => ({ default: m.StoreSettingsPage })));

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

const ProtectedPage = ({
  children,
  allowedRoles,
}: {
  children: ReactNode;
  allowedRoles: readonly ('owner' | 'admin' | 'agent' | 'viewer' | 'manager')[];
}) => (
  <RequireRole allowedRoles={[...allowedRoles]}>
    {children}
  </RequireRole>
);

export const PanelNotFound = () => {
  const { isAuthenticated } = useAuth();

  return isAuthenticated ? (
    <AppLayout><NotFoundPage /></AppLayout>
  ) : (
    <AuthLayout><NotFoundPage /></AuthLayout>
  );
};

// 1. PANEL ROUTER: public authentication and private administration routes
export const panelRoutes = createRoutesFromElements(
  <Route element={<ErrorBoundary><Suspense fallback={<PageSkeletonLoader />}><Outlet /></Suspense></ErrorBoundary>}>
    <Route element={<AuthLayout />}>
      <Route path="/login" element={<GuestOnly><Login /></GuestOnly>} />
      <Route path="/signup" element={<GuestOnly><RegisterRoute /></GuestOnly>} />
      <Route path="/forgot-password" element={<GuestOnly><ForgotPassword /></GuestOnly>} />
      <Route path="/register" element={<GuestOnly><Navigate to="/signup" replace /></GuestOnly>} />
      <Route path="/verify-email" element={<VerifyEmail />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="/accept-invitation" element={<AcceptInvitation />} />
    </Route>

    <Route path="/" element={<RequireAuth><AppLayout /></RequireAuth>}>
      <Route index element={<ProtectedPage allowedRoles={ALL_ROLES}><Dashboard /></ProtectedPage>} />
      <Route path="onboarding" element={<ProtectedPage allowedRoles={ALL_ROLES}><OnboardingPage /></ProtectedPage>} />
      <Route path="conversations" element={<ProtectedPage allowedRoles={ALL_ROLES}><Conversations /></ProtectedPage>} />
      <Route path="conversations/:id" element={<ProtectedPage allowedRoles={ALL_ROLES}><Conversations /></ProtectedPage>} />
      <Route path="orders" element={<ProtectedPage allowedRoles={ALL_ROLES}><Catalog /></ProtectedPage>} />
      <Route path="orders/:id" element={<ProtectedPage allowedRoles={ALL_ROLES}><Catalog /></ProtectedPage>} />
      <Route path="contacts" element={<ProtectedPage allowedRoles={ALL_ROLES}><Leads /></ProtectedPage>} />
      <Route path="contacts/:id" element={<ProtectedPage allowedRoles={ALL_ROLES}><Leads /></ProtectedPage>} />
      <Route path="bot" element={<ProtectedPage allowedRoles={ADMIN_ROLES}><Bots /></ProtectedPage>} />
      <Route path="channels" element={<ProtectedPage allowedRoles={ADMIN_ROLES}><Settings /></ProtectedPage>} />
      <Route path="store-settings" element={<ProtectedPage allowedRoles={['owner', 'admin', 'viewer']}><StoreSettingsPage /></ProtectedPage>} />
      <Route path="team" element={<ProtectedPage allowedRoles={ADMIN_ROLES}><TeamManagement /></ProtectedPage>} />
      <Route path="billing" element={<ProtectedPage allowedRoles={ADMIN_ROLES}><SubscriptionPage /></ProtectedPage>} />
      <Route path="billing/checkout-result" element={<ProtectedPage allowedRoles={ADMIN_ROLES}><SubscriptionPage /></ProtectedPage>} />

      <Route path="help" element={<ProtectedPage allowedRoles={ALL_ROLES}><HelpPage /></ProtectedPage>} />
      <Route path="health" element={<ProtectedPage allowedRoles={ADMIN_ROLES}><AppHealth /></ProtectedPage>} />
      <Route path="ui" element={<ProtectedPage allowedRoles={ALL_ROLES}><DesignSystemShowcase /></ProtectedPage>} />

      <Route path="catalog" element={<Navigate to="/orders" replace />} />
      <Route path="leads" element={<Navigate to="/contacts" replace />} />
      <Route path="bots" element={<Navigate to="/bot" replace />} />
      <Route path="bots/config" element={<ProtectedPage allowedRoles={ADMIN_ROLES}><BotConfigDetail /></ProtectedPage>} />
      <Route path="settings" element={<Navigate to="/channels" replace />} />
      <Route path="subscription" element={<Navigate to="/billing" replace />} />
      <Route path="dashboard" element={<Navigate to="/" replace />} />
      <Route path="checkout/result" element={<Navigate to="/billing/checkout-result" replace />} />
    </Route>

    <Route path="*" element={<PanelNotFound />} />
  </Route>
);

const panelRouter = createBrowserRouter(panelRoutes);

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
