import { lazy, Suspense, useCallback, useState, useEffect } from 'react';
import { authPath, panelPath, NavigationHistoryProvider, useHistoryScrollRestoration } from '@/shared/navigation';
import type { ReactNode } from 'react';
import { createBrowserRouter, RouterProvider, Route, createRoutesFromElements, Navigate, Outlet } from 'react-router-dom';
import { AppProviders } from './providers';
import { GuestOnly, RequireAccess, RequireAuth, ROUTE_ACCESS, type RouteAccess } from './router';
import { AUTH_PATHS, PANEL_PATHS, STORE_PATHS, LEGACY_REDIRECTS } from './router/paths';
import { AppLayout, AuthLayout, OnboardingLayout, PublicDocumentLayout } from './layouts';
import { useAuth } from '@/features/auth';
import { useSubscriptionRestriction } from '@/shared/entitlements';
import { ErrorBoundary, RouteErrorBoundary } from '@/app/errors';
import { apiEvents, loadSurfaceConfig } from '@/shared/api';
import { NoticeBar, Button, Icon } from '@/shared/ui';
import { t } from '@/shared/i18n';
import { MaintenancePage } from './pages/MaintenancePage';
import { AccountNotOperationalPage } from './pages/AccountNotOperationalPage';
import { isDevelopmentMode } from '@/shared/config/env';
import { useIsDevEnvironmentActive } from '@/shared/config/devEnvironment';
import { resolveSurface, SurfaceConfig, DEFAULT_SURFACE_CONFIG } from './surface';
import { readTrustedPreviewRequest } from './previewRequest';
import {
  AuthPageSkeleton,
  InternalPageSkeleton,
  LegalDocumentSkeleton,
  MarketingLandingSkeleton,
  StorefrontLegalPolicySkeleton,
  StorefrontPageSkeleton,
} from './components/PageSkeletons';

const MarketingLandingPage = lazy(() => import('./pages/MarketingLandingPage').then((m) => ({ default: m.MarketingLandingPage })));

// Storefront pages (Sesión 12C & 12D)
const StorefrontRoot = lazy(() => import('./pages').then((m) => ({ default: m.StorefrontShell })));
const StorefrontHome = lazy(() => import('@/features/storefront/pages/StorefrontHome').then((m) => ({ default: m.StorefrontHome })));
const CategoryPage = lazy(() => import('@/features/storefront/pages/CategoryPage').then((m) => ({ default: m.CategoryPage })));
const SearchPage = lazy(() => import('@/features/storefront/pages/SearchPage').then((m) => ({ default: m.SearchPage })));
const ProductDetailPage = lazy(() => import('@/features/storefront/pages/ProductDetailPage').then((m) => ({ default: m.ProductDetailPage })));
const CartPage = lazy(() => import('@/features/storefront/pages/CartPage').then((m) => ({ default: m.CartPage })));
const StoreNotFoundPage = lazy(() => import('@/features/storefront/pages/StoreNotFoundPage').then((m) => ({ default: m.StoreNotFoundPage })));
const CheckoutPage = lazy(() => import('@/features/storefront/pages/CheckoutPage').then((m) => ({ default: m.CheckoutPage })));
const CheckoutResultPage = lazy(() => import('@/features/storefront/pages/CheckoutResultPage').then((m) => ({ default: m.CheckoutResultPage })));
const LegalPoliciesPage = lazy(() => import('@/features/storefront/pages/LegalPoliciesPage').then((m) => ({ default: m.LegalPoliciesPage })));
const LegalPolicyPage = lazy(() => import('@/features/storefront/pages/LegalPolicyPage').then((m) => ({ default: m.LegalPolicyPage })));
const OrderConfirmationPage = lazy(() => import('@/features/storefront/pages/OrderConfirmationPage').then((m) => ({ default: m.OrderConfirmationPage })));
const BookingPage = lazy(() => import('@/features/storefront/pages/BookingPage').then((m) => ({ default: m.BookingPage })));
const WaitlistPage = lazy(() => import('@/features/storefront/pages/WaitlistPage').then((m) => ({ default: m.WaitlistPage })));

// Panel Feature pages
/** Carga del inicio del panel: se comparte con la precarga del acceso para que el salto tras iniciar sesión sea inmediato. */
const loadDashboard = () => import('./pages/DashboardRoute').then((m) => ({ default: m.DashboardRoute }));
const Dashboard = lazy(loadDashboard);
const Conversations = lazy(() => import('@/features/conversations').then((m) => ({ default: m.Conversations })));
const ConversationDetail = lazy(() => import('./pages/ConversationDetailRoute').then((m) => ({ default: m.ConversationDetailRoute })));
const NewLeadPage = lazy(() => import('@/features/conversations').then((m) => ({ default: m.NewLeadPage })));
const Bots = lazy(() => import('@/features/bot').then((m) => ({ default: m.Bots })));
const BotEditorPage = lazy(() => import('./pages/BotEditorRoute').then((m) => ({ default: m.BotEditorRoute })));
const Catalog = lazy(() => import('@/features/orders').then((m) => ({ default: m.Catalog })));
const CatalogProductDetail = lazy(() => import('@/features/orders').then((m) => ({ default: m.CatalogProductDetail })));
const CatalogProductFormPage = lazy(() => import('@/features/orders').then((m) => ({ default: m.CatalogProductFormPage })));
const Orders = lazy(() => import('@/features/orders').then((m) => ({ default: m.Orders })));
const OrderDetail = lazy(() => import('@/features/orders').then((m) => ({ default: m.OrderDetail })));
const PaymentIncidents = lazy(() => import('@/features/orders').then((m) => ({ default: m.PaymentIncidents })));
const Bookings = lazy(() => import('@/features/bookings').then((m) => ({ default: m.Bookings })));
const BookingDetail = lazy(() => import('@/features/bookings').then((m) => ({ default: m.BookingDetail })));
const BookingNew = lazy(() => import('@/features/bookings').then((m) => ({ default: m.BookingNew })));
const Contacts = lazy(() => import('@/features/contacts').then((m) => ({ default: m.Contacts })));
const ContactDetail = lazy(() => import('@/features/contacts').then((m) => ({ default: m.ContactDetail })));
const CreateContactPage = lazy(() => import('@/features/contacts').then((m) => ({ default: m.CreateContactPage })));
const Coupons = lazy(() => import('@/features/promotions').then((m) => ({ default: m.Coupons })));
const CouponNew = lazy(() => import('@/features/promotions').then((m) => ({ default: m.CouponNew })));
const CouponDetail = lazy(() => import('@/features/promotions').then((m) => ({ default: m.CouponDetail })));
const SubscriptionPage = lazy(() => import('@/features/billing').then((m) => ({ default: m.SubscriptionPage })));
const Settings = lazy(() => import('@/features/channels').then((m) => ({ default: m.Settings })));
const ChannelsConnectPage = lazy(() => import('@/features/channels').then((m) => ({ default: m.ChannelsConnectPage })));
const DevProviderPage = lazy(() => import('@/features/channels').then((m) => ({ default: m.DevProviderPage })));
const TeamManagement = lazy(() => import('@/features/team').then((m) => ({ default: m.TeamManagement })));
const TeamInvitePage = lazy(() => import('@/features/team').then((m) => ({ default: m.TeamInvitePage })));
const Login = lazy(() => import('@/features/auth').then((m) => ({ default: m.Login })));
export const RegisterRoute = lazy(() => import('@/features/auth').then((m) => ({ default: m.Register })));
const Welcome = lazy(() => import('@/features/onboarding').then((m) => ({ default: m.WelcomePage })));
const AccessMethods = lazy(() => import('@/features/auth').then((m) => ({ default: m.AccessMethods })));
const AccessReturn = lazy(() => import('@/features/auth').then((m) => ({ default: m.AccessReturn })));
const ForgotPassword = lazy(() => import('@/features/auth').then((m) => ({ default: m.ForgotPassword })));
const ResetPassword = lazy(() => import('@/features/auth').then((m) => ({ default: m.ResetPassword })));
const AcceptInvitation = lazy(() => import('@/features/auth').then((m) => ({ default: m.AcceptInvitation })));

// Panel App pages
const HelpPage = lazy(() => import('./pages/Help').then((m) => ({ default: m.HelpPage })));
const TermsPage = lazy(() => import('./pages/LegalDocumentPage').then((m) => ({ default: m.TermsPage })));
const PrivacyPage = lazy(() => import('./pages/LegalDocumentPage').then((m) => ({ default: m.PrivacyPage })));
const AppHealth = lazy(() => import('@/features/health').then((m) => ({ default: m.AppHealth })));
const DesignSystemPreview = lazy(() => import('./pages').then((m) => ({ default: m.DesignSystemPreview })));
const DesignSystemShowcase = lazy(() => import('./pages').then((m) => ({ default: m.DesignSystemShowcase })));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage })));
const OnboardingPage = lazy(() =>
  import('@/features/onboarding').then((m) => ({ default: m.OnboardingPage })),
);
const StoreSettingsPage = lazy(() => import('@/features/store-settings').then((m) => ({ default: m.StoreSettingsPage })));
const AppearanceEditorPage = lazy(() =>
  import('@/features/store-settings').then((m) => ({ default: m.AppearanceEditorPage })),
);
const StoreAppearancePreviewShell = lazy(() =>
  import('./pages').then((m) => ({ default: m.StoreAppearancePreviewShell })),
);

const FALLBACK_HOST = 'localhost';

/** Precarga el inicio del panel mientras la persona escribe sus credenciales (el módulo queda en caché). */
const PreloadPanelHome = ({ children }: { children: ReactNode }) => {
  useEffect(() => {
    void loadDashboard();
  }, []);
  return <>{children}</>;
};

/**
 * Guarda de acceso de una pantalla del panel. El acceso por ruta vive en una sola tabla (`router/access.ts`) y se deriva de
 * los permisos; sin `access`, basta con tener sesión. El servidor sigue decidiendo: las pantallas conservan su ErrorState.
 */
const ProtectedPage = ({ children, access }: { children: ReactNode; access?: RouteAccess }) =>
  access ? <RequireAccess access={access}>{children}</RequireAccess> : <>{children}</>;

/** Las rutas de herramientas de desarrollo dejan de estar disponibles al simular producción desde el panel. */
const DevEnvironmentGate = ({ children }: { children: ReactNode }) => {
  const isDevEnvironment = useIsDevEnvironmentActive();
  return isDevEnvironment ? <>{children}</> : <Navigate to={panelPath.dashboard()} replace />;
};

/** Las pantallas fuera del shell del panel conservan la guía de la prueba y la suscripción. */
const SubscriptionGate = ({ children }: { children: ReactNode }) => {
  const isRestricted = useSubscriptionRestriction();
  return isRestricted ? <Navigate to={panelPath.billing()} replace /> : <>{children}</>;
};

export const PanelNotFound = () => {
  const { isAuthenticated } = useAuth();

  return isAuthenticated ? (
    <AppLayout><NotFoundPage /></AppLayout>
  ) : (
    <AuthLayout><NotFoundPage /></AuthLayout>
  );
};

export const PanelEntryRoute = () => {
  const { isAuthenticated } = useAuth();

  return isAuthenticated ? (
    <Navigate to={panelPath.dashboard()} replace />
  ) : (
    <Suspense fallback={<MarketingLandingSkeleton />}>
      <MarketingLandingPage />
    </Suspense>
  );
};

// 1. PANEL ROUTER: public authentication and private administration routes
export const panelRoutes = createRoutesFromElements(
  <Route
    element={
      <NavigationHistoryProvider>
        <RouteErrorBoundary variant="screen"><Suspense fallback={<InternalPageSkeleton />}><Outlet /></Suspense></RouteErrorBoundary>
      </NavigationHistoryProvider>
    }
  >
    <Route element={<AuthLayout />}>
      <Route path={AUTH_PATHS.login} element={<Suspense fallback={<AuthPageSkeleton />}><GuestOnly><PreloadPanelHome><Login /></PreloadPanelHome></GuestOnly></Suspense>} />
      <Route path={AUTH_PATHS.signup} element={<Suspense fallback={<AuthPageSkeleton />}><GuestOnly><RegisterRoute /></GuestOnly></Suspense>} />
      <Route path={AUTH_PATHS.forgotPassword} element={<Suspense fallback={<AuthPageSkeleton />}><GuestOnly><ForgotPassword /></GuestOnly></Suspense>} />
      <Route path={AUTH_PATHS.accessReturn} element={<Suspense fallback={<AuthPageSkeleton />}><AccessReturn /></Suspense>} />
      <Route path={AUTH_PATHS.register} element={<GuestOnly><Navigate to={AUTH_PATHS.signup} replace /></GuestOnly>} />
      <Route path={AUTH_PATHS.resetPassword} element={<Suspense fallback={<AuthPageSkeleton />}><ResetPassword /></Suspense>} />
      <Route path={AUTH_PATHS.acceptInvitation} element={<Suspense fallback={<AuthPageSkeleton />}><AcceptInvitation /></Suspense>} />
    </Route>

    <Route path={PANEL_PATHS.root} element={<PanelEntryRoute />} />
    <Route path="/landing" element={<PanelEntryRoute />} />

    {/* La apariencia tiene su propio editor a pantalla completa: no hereda el marco de navegación del panel. */}
    <Route
      path={PANEL_PATHS.storeAppearance}
      element={
        <RequireAuth>
          <SubscriptionGate>
            <ProtectedPage access={ROUTE_ACCESS.storeSettings}>
              <AppearanceEditorPage />
            </ProtectedPage>
          </SubscriptionGate>
        </RequireAuth>
      }
    />

    {/* La configuración del bot es el editor P11 y también va a pantalla completa, fuera del marco del panel. */}
    <Route
      path={PANEL_PATHS.botConfig}
      element={
        <RequireAuth>
          <SubscriptionGate>
            <ProtectedPage access={ROUTE_ACCESS.bot}>
              <BotEditorPage />
            </ProtectedPage>
          </SubscriptionGate>
        </RequireAuth>
      }
    />

    {isDevelopmentMode && (
      <Route
        path={PANEL_PATHS.designSystemPreview}
        element={<DevEnvironmentGate><DesignSystemPreview /></DevEnvironmentGate>}
      />
    )}

    {/* Solo desarrollo: hace de página del proveedor al conectar un canal. Fuera del marco del panel, como lo sería un sitio externo. */}
    {isDevelopmentMode && (
      <Route
        path={PANEL_PATHS.devProvider}
        element={
          <RequireAuth>
            <DevEnvironmentGate>
              <Suspense fallback={<AuthPageSkeleton />}><DevProviderPage /></Suspense>
            </DevEnvironmentGate>
          </RequireAuth>
        }
      />
    )}

    {/* Bienvenida: marco mínimo (solo marca y salida) porque es una tarea única; la guía de configuración vive en el panel. */}
    <Route element={<RequireAuth><OnboardingLayout /></RequireAuth>}>
      <Route path={PANEL_PATHS.welcome} element={<Suspense fallback={<AuthPageSkeleton />}><ProtectedPage access={ROUTE_ACCESS.welcome}><Welcome /></ProtectedPage></Suspense>} />
    </Route>

    <Route element={<RequireAuth><AppLayout /></RequireAuth>}>
      <Route path={PANEL_PATHS.dashboard} element={<ProtectedPage><Dashboard /></ProtectedPage>} />
      <Route path={PANEL_PATHS.onboarding} element={<ProtectedPage><OnboardingPage /></ProtectedPage>} />
      <Route path={PANEL_PATHS.accessMethods} element={<ProtectedPage><AccessMethods /></ProtectedPage>} />
      <Route path={PANEL_PATHS.conversations} element={<ProtectedPage><Conversations /></ProtectedPage>} />
      <Route path={PANEL_PATHS.conversationNew} element={<ProtectedPage><NewLeadPage /></ProtectedPage>} />
      <Route path={PANEL_PATHS.conversation} element={<ProtectedPage><ConversationDetail /></ProtectedPage>} />
      <Route path={PANEL_PATHS.orders} element={<ProtectedPage><Orders /></ProtectedPage>} />
      <Route path={PANEL_PATHS.paymentIncidents} element={<ProtectedPage access={ROUTE_ACCESS.paymentIncidents}><PaymentIncidents /></ProtectedPage>} />
      <Route path={PANEL_PATHS.order} element={<ProtectedPage><OrderDetail /></ProtectedPage>} />
      <Route path={PANEL_PATHS.bookings} element={<ProtectedPage><Bookings /></ProtectedPage>} />
      <Route path={PANEL_PATHS.bookingNew} element={<ProtectedPage access={ROUTE_ACCESS.bookingNew}><BookingNew /></ProtectedPage>} />
      <Route path={PANEL_PATHS.booking} element={<ProtectedPage><BookingDetail /></ProtectedPage>} />
      <Route path={PANEL_PATHS.catalog} element={<ProtectedPage><Catalog /></ProtectedPage>} />
      <Route path={PANEL_PATHS.catalogNew} element={<ProtectedPage access={ROUTE_ACCESS.catalogEdit}><CatalogProductFormPage /></ProtectedPage>} />
      <Route path={PANEL_PATHS.catalogProductEdit} element={<ProtectedPage access={ROUTE_ACCESS.catalogEdit}><CatalogProductFormPage /></ProtectedPage>} />
      <Route path={PANEL_PATHS.catalogProduct} element={<ProtectedPage><CatalogProductDetail /></ProtectedPage>} />
      <Route path={PANEL_PATHS.contacts} element={<ProtectedPage><Contacts /></ProtectedPage>} />
      <Route path={PANEL_PATHS.contactNew} element={<ProtectedPage><CreateContactPage /></ProtectedPage>} />
      <Route path={PANEL_PATHS.contact} element={<ProtectedPage><ContactDetail /></ProtectedPage>} />
      <Route path={PANEL_PATHS.promotions} element={<ProtectedPage><Coupons /></ProtectedPage>} />
      <Route path={PANEL_PATHS.promotionNew} element={<ProtectedPage access={ROUTE_ACCESS.promotionNew}><CouponNew /></ProtectedPage>} />
      <Route path={PANEL_PATHS.promotion} element={<ProtectedPage><CouponDetail /></ProtectedPage>} />
      <Route path={PANEL_PATHS.bot} element={<ProtectedPage access={ROUTE_ACCESS.bot}><Bots /></ProtectedPage>} />
      <Route path={PANEL_PATHS.channels} element={<ProtectedPage access={ROUTE_ACCESS.channels}><Settings /></ProtectedPage>} />
      <Route path={PANEL_PATHS.channelsConnect} element={<ProtectedPage access={ROUTE_ACCESS.channelsConnect}><ChannelsConnectPage /></ProtectedPage>} />
      <Route path={PANEL_PATHS.storeSettings} element={<ProtectedPage access={ROUTE_ACCESS.storeSettings}><StoreSettingsPage /></ProtectedPage>} />
      <Route path={PANEL_PATHS.team} element={<ProtectedPage access={ROUTE_ACCESS.team}><TeamManagement /></ProtectedPage>} />
      <Route path={PANEL_PATHS.teamInvite} element={<ProtectedPage access={ROUTE_ACCESS.teamInvite}><TeamInvitePage /></ProtectedPage>} />
      <Route path={PANEL_PATHS.billing} element={<ProtectedPage access={ROUTE_ACCESS.billing}><SubscriptionPage /></ProtectedPage>} />
      <Route path={PANEL_PATHS.billingCheckoutResult} element={<ProtectedPage access={ROUTE_ACCESS.billing}><SubscriptionPage /></ProtectedPage>} />
      <Route path={PANEL_PATHS.help} element={<ProtectedPage><HelpPage /></ProtectedPage>} />
      <Route path={PANEL_PATHS.health} element={<ProtectedPage access={ROUTE_ACCESS.health}><AppHealth /></ProtectedPage>} />
      {isDevelopmentMode && (
        <Route
          path={PANEL_PATHS.designSystem}
          element={
            <ProtectedPage>
              <DevEnvironmentGate><DesignSystemShowcase /></DevEnvironmentGate>
            </ProtectedPage>
          }
        />
      )}

      {LEGACY_REDIRECTS.map(({ from, to }) => (
        <Route key={from} path={from} element={<Navigate to={to} replace />} />
      ))}
    </Route>

    <Route path={PANEL_PATHS.notFound} element={<PanelNotFound />} />
  </Route>
);

const panelRouter = createBrowserRouter(panelRoutes);

const MarketingRoute = () => {
  useHistoryScrollRestoration();

  return (
    <NavigationHistoryProvider>
      <Suspense fallback={<MarketingLandingSkeleton />}>
        <RouteErrorBoundary variant="screen"><MarketingLandingPage /></RouteErrorBoundary>
      </Suspense>
    </NavigationHistoryProvider>
  );
};

export const marketingRoutes = createRoutesFromElements(
  <>
    <Route path="/" element={<MarketingRoute />} />
    <Route path="/landing" element={<MarketingRoute />} />
    <Route
      element={
        <NavigationHistoryProvider>
          <RouteErrorBoundary variant="screen">
            <PublicDocumentLayout />
          </RouteErrorBoundary>
        </NavigationHistoryProvider>
      }
    >
      <Route path={AUTH_PATHS.terms} element={<Suspense fallback={<LegalDocumentSkeleton />}><TermsPage /></Suspense>} />
      <Route path={AUTH_PATHS.privacy} element={<Suspense fallback={<LegalDocumentSkeleton />}><PrivacyPage /></Suspense>} />
      {/* Una dirección desconocida en el host de marketing tiene su 404, como el panel y la tienda. */}
      <Route path="*" element={<Suspense fallback={<LegalDocumentSkeleton />}><NotFoundPage /></Suspense>} />
    </Route>
  </>
);

const marketingRouter = createBrowserRouter(marketingRoutes);

// 2. STORE ROUTER: Public storefront routes
const storeRouter = createBrowserRouter(
  createRoutesFromElements(
    <Route path={STORE_PATHS.home} element={<NavigationHistoryProvider><Suspense fallback={<StorefrontPageSkeleton />}><RouteErrorBoundary variant="screen"><StorefrontRoot /></RouteErrorBoundary></Suspense></NavigationHistoryProvider>}>
      <Route index element={<StorefrontHome />} />
      <Route path={STORE_PATHS.category} element={<CategoryPage />} />
      <Route path={STORE_PATHS.search} element={<SearchPage />} />
      <Route path={STORE_PATHS.product} element={<ProductDetailPage />} />
      <Route path={STORE_PATHS.cart} element={<CartPage />} />
      <Route path={STORE_PATHS.checkout} element={<CheckoutPage />} />
      <Route path={STORE_PATHS.checkoutResult} element={<CheckoutResultPage />} />
      <Route path={STORE_PATHS.order} element={<OrderConfirmationPage />} />
      <Route path={STORE_PATHS.booking} element={<BookingPage />} />
      <Route path={STORE_PATHS.waitlist} element={<WaitlistPage />} />
      <Route path={STORE_PATHS.policies} element={<Suspense fallback={<StorefrontLegalPolicySkeleton />}><LegalPoliciesPage /></Suspense>} />
      <Route path={STORE_PATHS.policy} element={<Suspense fallback={<StorefrontLegalPolicySkeleton />}><LegalPolicyPage /></Suspense>} />
      <Route path={STORE_PATHS.notFound} element={<StoreNotFoundPage />} />
    </Route>
  )
);

/** Pantalla de cuenta no operativa con salida: cierra la sesión y vuelve al acceso con recarga completa (el aviso no queda pegado). */
const AccountBlockedScreen = ({ requestId }: { requestId?: string | undefined }) => {
  const { logout } = useAuth();
  return (
    <AccountNotOperationalPage
      {...(requestId ? { requestId } : {})}
      onRetry={() => window.location.reload()}
      onLogout={() => {
        void logout().finally(() => window.location.assign(authPath.login()));
      }}
    />
  );
};

/** Segundos tras los que un aviso de servicio no disponible se retira solo si el servidor no dio `Retry-After` (PROPUESTA ajustable). */
const MAINTENANCE_NOTICE_DEFAULT_SECONDS = 30;

/** Qué se muestra mientras llega `/config.json`: el esqueleto de la superficie por defecto, sin cambiar de router después. */
const BootFallback = () => {
  const path = typeof window !== 'undefined' ? window.location.pathname.replace(/\/+$/, '') || '/' : '/';
  const host = typeof window !== 'undefined' ? window.location.hostname : FALLBACK_HOST;
  const surface = resolveSurface(host, DEFAULT_SURFACE_CONFIG, path);
  if (surface === 'store') return <StorefrontPageSkeleton />;
  if (path === '/' || path === '/landing' || surface === 'marketing') return <MarketingLandingSkeleton />;
  if (Object.values(AUTH_PATHS).some((authPath) => authPath === path)) return <AuthPageSkeleton standalone />;
  return <InternalPageSkeleton />;
};

/**
 * Un 503 aislado no reemplaza la aplicación: avisa arriba, deja seguir y se retira al reintentar o pasado
 * el `Retry-After`. La página completa de mantenimiento queda para la ventana activa que publica `/config.json`.
 */
const ServiceNotice = ({ requestId, retryAfterSeconds, onDismiss }: { requestId?: string | undefined; retryAfterSeconds?: number | undefined; onDismiss: () => void }) => {
  useEffect(() => {
    const timer = setTimeout(onDismiss, (retryAfterSeconds ?? MAINTENANCE_NOTICE_DEFAULT_SECONDS) * 1000);
    return () => clearTimeout(timer);
  }, [onDismiss, retryAfterSeconds]);

  return (
    <div className="fixed inset-x-0 top-0 z-[100]">
      <NoticeBar
        tone="warning"
        role="status"
        icon={<Icon name="Wrench" size="sm" />}
        message={[
          t('maintenance.description'),
          retryAfterSeconds ? t('maintenance.retryAfter', { seconds: retryAfterSeconds }) : null,
          requestId ? t('maintenance.requestId', { requestId }) : null,
        ].filter(Boolean).join(' ')}
        action={
          <Button size="sm" variant="outline" onClick={onDismiss}>
            <Icon name="RefreshCw" size="sm" />
            {t('maintenance.retry')}
          </Button>
        }
      />
    </div>
  );
};

export default function App() {
  // `null` = `/config.json` aún no responde (o falló): la superficie se resuelve UNA sola vez, sin cambiar de router tras el primer render.
  const [config, setConfig] = useState<SurfaceConfig | null>(null);
  const [maintenanceIncident, setMaintenanceIncident] = useState<{ requestId?: string; retryAfterSeconds?: number } | null>(null);
  // La plataforma suspendió el negocio: el panel no opera hasta que se reactive (403 `account_not_operational`).
  const [accountBlocked, setAccountBlocked] = useState<{ requestId?: string } | null>(null);

  useEffect(() => {
    let isActive = true;
    void loadSurfaceConfig().then((data) => {
      if (isActive) setConfig(data ?? DEFAULT_SURFACE_CONFIG);
    });
    return () => {
      isActive = false;
    };
  }, []);

  useEffect(() => apiEvents.on('maintenance', (detail) => setMaintenanceIncident(detail)), []);
  useEffect(() => apiEvents.on('account_not_operational', (detail) => setAccountBlocked(detail)), []);
  const dismissMaintenanceIncident = useCallback(() => setMaintenanceIncident(null), []);

  if (!config) return <BootFallback />;

  const currentHost = typeof window !== 'undefined' ? window.location.hostname : FALLBACK_HOST;
  const currentPath = typeof window !== 'undefined' ? window.location.pathname.replace(/\/+$/, '') || '/' : '/';
  const surface = resolveSurface(currentHost, config, currentPath);
  // La vista previa se monta antes del router: su router en memoria es el único de ese árbol.
  const previewRequest = typeof window !== 'undefined' ? readTrustedPreviewRequest() : null;

  const activeRouter =
    surface === 'store' ? storeRouter : surface === 'marketing' ? marketingRouter : panelRouter;

  /**
   * La entrada pública (`/` y `/landing`) también recibe visitantes anónimos en el host del panel.
   * Mientras se restaura la sesión se muestra el esqueleto de la landing, no el spinner del panel:
   * la ruta ya tiene forma conocida y el visitante anónimo no debe ver «Iniciando sesión segura».
   * En las rutas de acceso se usa el esqueleto de acceso (con su cabecera), por el mismo motivo.
   */
  const isPublicEntry = currentPath === '/' || currentPath === '/landing';
  const isAuthEntry = Object.values(AUTH_PATHS).some((path) => path === currentPath);
  const restoringFallback =
    surface === 'panel' ? (
      isPublicEntry ? (
        <MarketingLandingSkeleton />
      ) : isAuthEntry ? (
        <AuthPageSkeleton standalone />
      ) : null
    ) : null;

  const maintenance = config.maintenance;

  return (
    <AppProviders
      restoreSession={surface === 'panel' && !previewRequest}
      restoringFallback={restoringFallback}
      maintenance={maintenance}
      {...(surface === 'store' || previewRequest ? { forcedTheme: 'light' as const } : {})}
    >
      {maintenance?.active ? (
        <MaintenancePage maintenance={maintenance} onRetry={() => window.location.reload()} />
      ) : accountBlocked ? (
        <AccountBlockedScreen requestId={accountBlocked.requestId} />
      ) : previewRequest ? (
        <ErrorBoundary>
          <Suspense fallback={<StorefrontPageSkeleton />}>
            <StoreAppearancePreviewShell panelOrigin={previewRequest.panelOrigin} />
          </Suspense>
        </ErrorBoundary>
      ) : (
        <>
          {maintenanceIncident && (
            <ServiceNotice
              requestId={maintenanceIncident.requestId}
              retryAfterSeconds={maintenanceIncident.retryAfterSeconds}
              onDismiss={dismissMaintenanceIncident}
            />
          )}
          <RouterProvider router={activeRouter} />
        </>
      )}
    </AppProviders>
  );
}
