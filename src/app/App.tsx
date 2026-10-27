import { lazy, Suspense } from 'react';
import { createBrowserRouter, createRoutesFromElements, RouterProvider, Route, Navigate, ScrollRestoration } from 'react-router-dom';
import { AppProviders } from './providers';
import { RequireAuth, RequireRole } from './router';
import { Layout } from './layouts';
import { Skeleton } from '@/shared/ui';
import { ErrorBoundary } from '@/app/errors';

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

const router = createBrowserRouter(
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
      
      <Route path="login" element={<Login />} />
      <Route path="register" element={<Register />} />
      <Route path="verify-email" element={<VerifyEmail />} />
      <Route path="forgot-password" element={<ForgotPassword />} />
      <Route path="reset-password" element={<ResetPassword />} />
      <Route path="ui" element={<DesignSystemShowcase />} />
      <Route path="onboarding" element={<RequireAuth><OnboardingPage /></RequireAuth>} />
      
      <Route path="admin" element={<RequireAuth><Layout /></RequireAuth>}>
        <Route index element={<RequireRole allowedRoles={[...ALL_ROLES]}><Dashboard /></RequireRole>} />
        <Route path="conversations" element={<RequireRole allowedRoles={[...ALL_ROLES]}><Conversations /></RequireRole>}>
          <Route path=":id" element={<Conversations />} />
        </Route>
        <Route path="catalog" element={<RequireRole allowedRoles={[...ALL_ROLES]}><Catalog /></RequireRole>} />
        <Route path="contacts" element={<RequireRole allowedRoles={[...ALL_ROLES]}><Leads /></RequireRole>} />
        <Route path="bots" element={<RequireRole allowedRoles={[...ADMIN_ROLES]}><Bots /></RequireRole>} />
        <Route path="bots/config" element={<RequireRole allowedRoles={[...ADMIN_ROLES]}><BotConfigDetail /></RequireRole>} />
        <Route path="settings" element={<RequireRole allowedRoles={[...ADMIN_ROLES]}><Settings /></RequireRole>} />
        <Route path="team" element={<RequireRole allowedRoles={[...ADMIN_ROLES]}><TeamManagement /></RequireRole>} />
        <Route path="subscription" element={<RequireRole allowedRoles={[...ADMIN_ROLES]}><SubscriptionPage /></RequireRole>} />
        <Route path="help" element={<RequireRole allowedRoles={[...ALL_ROLES]}><HelpPage /></RequireRole>} />
        <Route path="health" element={<RequireRole allowedRoles={[...ADMIN_ROLES]}><AppHealth /></RequireRole>} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>

      <Route path="dashboard" element={<Navigate to="/admin" replace />} />
      <Route path="catalog" element={<Navigate to="/admin/catalog" replace />} />
      <Route path="orders" element={<Navigate to="/admin/catalog" replace />} />
      <Route path="contacts" element={<Navigate to="/admin/contacts" replace />} />
      <Route path="leads" element={<Navigate to="/admin/contacts" replace />} />
      <Route path="conversations" element={<Navigate to="/admin/conversations" replace />} />
      <Route path="bots" element={<Navigate to="/admin/bots" replace />} />
      <Route path="settings" element={<Navigate to="/admin/settings" replace />} />
      <Route path="channels" element={<Navigate to="/admin/settings" replace />} />
      <Route path="team" element={<Navigate to="/admin/team" replace />} />
      <Route path="subscription" element={<Navigate to="/admin/subscription" replace />} />
      <Route path="help" element={<Navigate to="/admin/help" replace />} />
      <Route path="health" element={<Navigate to="/admin/health" replace />} />

      <Route path="*" element={<NotFoundPage />} />
    </Route>
  )
);

export default function App() {
  return (
    <AppProviders>
      <RouterProvider router={router} />
    </AppProviders>
  );
}
