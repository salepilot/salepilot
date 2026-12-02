/* eslint-disable @typescript-eslint/consistent-type-assertions */
// @vitest-environment jsdom
import { panelPath } from '@/shared/navigation';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { isValidElement, Suspense, useState, type ReactNode } from 'react';
import { fireEvent, render, screen, cleanup, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route, matchRoutes, Navigate } from 'react-router-dom';
import { GuestOnly, RequireAuth, RequireRole } from '@/app/router';
import { ErrorBoundary } from '@/app/errors';
import { panelRoutes, PanelEntryRoute, PanelNotFound, RegisterRoute } from '@/app/App';
import { AppLayout, AuthLayout } from '@/app/layouts';
import * as authModule from '@/features/auth';

/** Las rutas cargan sus páginas con Suspense (esqueleto propio): para revisar la guarda se mira el contenido del Suspense. */
const unwrapSuspense = (element: ReactNode): ReactNode => {
  if (isValidElement<{ children?: ReactNode }>(element) && element.type === Suspense) return element.props.children;
  return element;
};

vi.mock('@/app/pages/MarketingLandingPage', () => ({
  MarketingLandingPage: () => <div>Landing pública</div>,
}));

// Mock Auth hook
vi.mock('@/features/auth', async () => {
  const actual = await vi.importActual<typeof authModule>('@/features/auth');
  return {
    ...actual,
    useAuth: vi.fn(),
  };
});

describe('Navigation Guards & ErrorBoundary Tests', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it('RequireAuth redirects unauthenticated user to /login', () => {
    vi.mocked(authModule.useAuth).mockReturnValue({
      isAuthenticated: false,
      user: null,
      isLoadingSession: false,
      inactivityWarning: false,
      login: vi.fn(),
      logout: vi.fn(),
      can: () => false,
      dismissInactivityWarning: vi.fn(),
      startSession: vi.fn(),

      startImpersonatedSession: vi.fn(),
      postAuthPath: null,
      clearPostAuthPath: vi.fn(),
      memberships: [],
      switchTenant: vi.fn(),
    } as ReturnType<typeof authModule.useAuth>);

    render(
      <MemoryRouter initialEntries={['/protected']}>
        <Routes>
          <Route path="/login" element={<div>Pantalla de Login</div>} />
          <Route
            path="/protected"
            element={
              <RequireAuth>
                <div>Contenido Protegido</div>
              </RequireAuth>
            }
          />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText('Pantalla de Login')).toBeDefined();
    expect(screen.queryByText('Contenido Protegido')).toBeNull();
  });

  it('preserves an internal protected destination and returns there after login', () => {
    let isAuthenticated = false;
    vi.mocked(authModule.useAuth).mockImplementation(() => ({
      isAuthenticated,
      user: null,
      isLoadingSession: false,
      inactivityWarning: false,
      login: vi.fn(),
      logout: vi.fn(),
      can: () => false,
      dismissInactivityWarning: vi.fn(),
      startSession: vi.fn(),

      startImpersonatedSession: vi.fn(),
      postAuthPath: null,
      clearPostAuthPath: vi.fn(),
      memberships: [],
      switchTenant: vi.fn(),
    }));

    const LoginRoute = () => {
      const [, setSignedIn] = useState(false);

      return (
        <GuestOnly>
          <button
            onClick={() => {
              isAuthenticated = true;
              setSignedIn(true);
            }}
          >
            Iniciar sesión
          </button>
        </GuestOnly>
      );
    };

    render(
      <MemoryRouter initialEntries={['/orders?status=open']}>
        <Routes>
          <Route path="/login" element={<LoginRoute />} />
          <Route
            path="/orders"
            element={
              <RequireAuth>
                <div>Pedidos protegidos</div>
              </RequireAuth>
            }
          />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByRole('button', { name: 'Iniciar sesión' })).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Iniciar sesión' }));
    expect(screen.getByText('Pedidos protegidos')).toBeDefined();
  });

  it('GuestOnly redirects authenticated users to a safe internal destination', () => {
    vi.mocked(authModule.useAuth).mockReturnValue({
      isAuthenticated: true,
      user: null,
      isLoadingSession: false,
      inactivityWarning: false,
      login: vi.fn(),
      logout: vi.fn(),
      can: () => false,
      dismissInactivityWarning: vi.fn(),
      startSession: vi.fn(),

      startImpersonatedSession: vi.fn(),
      postAuthPath: null,
      clearPostAuthPath: vi.fn(),
      memberships: [],
      switchTenant: vi.fn(),
    });

    render(
      <MemoryRouter
        initialEntries={[
          {
            pathname: '/login',
            state: { from: { pathname: '/orders', search: '?status=open' } },
          },
        ]}
      >
        <Routes>
          <Route path="/login" element={<GuestOnly><div>Login</div></GuestOnly>} />
          <Route path="/orders" element={<div>Pedidos protegidos</div>} />
          <Route path="/" element={<div>Inicio del panel</div>} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText('Pedidos protegidos')).toBeDefined();
  });

  it('GuestOnly falls back to the panel root for an external destination', () => {
    vi.mocked(authModule.useAuth).mockReturnValue({
      isAuthenticated: true,
      user: null,
      isLoadingSession: false,
      inactivityWarning: false,
      login: vi.fn(),
      logout: vi.fn(),
      can: () => false,
      dismissInactivityWarning: vi.fn(),
      startSession: vi.fn(),

      startImpersonatedSession: vi.fn(),
      postAuthPath: null,
      clearPostAuthPath: vi.fn(),
      memberships: [],
      switchTenant: vi.fn(),
    });

    render(
      <MemoryRouter
        initialEntries={[
          {
            pathname: '/login',
            state: { from: { pathname: '//attacker.example/path' } },
          },
        ]}
      >
        <Routes>
          <Route path="/login" element={<GuestOnly><div>Login</div></GuestOnly>} />
          <Route path={panelPath.dashboard()} element={<div>Inicio del panel</div>} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText('Inicio del panel')).toBeDefined();
  });

  it('shows the landing page to anonymous visitors at the panel root and /landing', async () => {
    vi.mocked(authModule.useAuth).mockReturnValue({
      isAuthenticated: false,
      user: null,
      isLoadingSession: false,
      inactivityWarning: false,
      login: vi.fn(),
      logout: vi.fn(),
      can: () => false,
      dismissInactivityWarning: vi.fn(),
      startSession: vi.fn(),

      startImpersonatedSession: vi.fn(),
      postAuthPath: null,
      clearPostAuthPath: vi.fn(),
      memberships: [],
      switchTenant: vi.fn(),
    });

    const renderEntry = (path: string) => render(
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/" element={<PanelEntryRoute />} />
          <Route path="/landing" element={<PanelEntryRoute />} />
          <Route path="/dashboard" element={<div>Dashboard privado</div>} />
        </Routes>
      </MemoryRouter>
    );

    const { unmount } = renderEntry('/');
    expect(await screen.findByText('Landing pública')).toBeDefined();
    unmount();

    renderEntry('/landing');
    expect(await screen.findByText('Landing pública')).toBeDefined();
  });

  it.each(['/', '/landing'])('%s redirects authenticated visitors to /dashboard', (path) => {
    vi.mocked(authModule.useAuth).mockReturnValue({
      isAuthenticated: true,
      user: null,
      isLoadingSession: false,
      inactivityWarning: false,
      login: vi.fn(),
      logout: vi.fn(),
      can: () => false,
      dismissInactivityWarning: vi.fn(),
      startSession: vi.fn(),

      startImpersonatedSession: vi.fn(),
      postAuthPath: null,
      clearPostAuthPath: vi.fn(),
      memberships: [],
      switchTenant: vi.fn(),
    });

    render(
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/" element={<PanelEntryRoute />} />
          <Route path="/landing" element={<PanelEntryRoute />} />
          <Route path="/dashboard" element={<div>Dashboard privado</div>} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText('Dashboard privado')).toBeDefined();
  });

  it.each([
    ['/login', 'Acceso a tu cuenta | SalePilot'],
    ['/signup', 'Crear cuenta | SalePilot'],
    ['/forgot-password', 'Recuperación de contraseña | SalePilot'],
  ])(
    '%s renders in the public auth shell without app navigation or banners',
    async (path, title) => {
      render(
        <MemoryRouter initialEntries={[path]}>
          <AuthLayout><h1>Autenticación</h1></AuthLayout>
        </MemoryRouter>
      );

      expect(screen.getByRole('heading', { name: 'Autenticación' })).toBeDefined();
      expect(screen.queryByRole('navigation')).toBeNull();
      expect(screen.queryByRole('heading', { level: 2 })).toBeNull();
      expect(screen.queryByText(/modo fuera de línea/i)).toBeNull();
      await waitFor(() => {
        expect(document.title).toBe(title);
        expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Autenticación' }));
      });
      cleanup();
    }
  );

  it.each([
    ['/login', true],
    ['/signup', true],
    ['/forgot-password', true],
    ['/reset-password', false],
    ['/accept-invitation', false],
  ])('%s is nested in AuthLayout with GuestOnly=%s', (path, guestOnly) => {
    const matches = matchRoutes(panelRoutes, path);
    expect(matches).not.toBeNull();
    if (!matches) {
      throw new Error(`No route matched ${path}`);
    }

    expect(matches.some(({ route }) =>
      isValidElement(route.element) && route.element.type === AuthLayout
    )).toBe(true);

    const pageRoute = matches.find(({ route }) => route.path === path);
    const pageElement = unwrapSuspense(pageRoute?.route.element);
    expect(pageRoute).toBeDefined();
    expect(isValidElement(pageElement)).toBe(true);
    if (isValidElement(pageElement)) {
      expect(pageElement.type === GuestOnly).toBe(guestOnly);
    }
  });

  it('renders the registration form at /signup and keeps /register as its alias', () => {
    const signupMatches = matchRoutes(panelRoutes, '/signup');
    const signupRoute = signupMatches?.find(({ route }) => route.path === '/signup');
    const signupElement = unwrapSuspense(signupRoute?.route.element);
    expect(isValidElement<{ children?: ReactNode }>(signupElement)).toBe(true);
    if (isValidElement<{ children?: ReactNode }>(signupElement)) {
      const signupPage = signupElement.props.children;
      expect(isValidElement(signupPage)).toBe(true);
      if (isValidElement(signupPage)) {
        expect(signupPage.type).toBe(RegisterRoute);
      }
    }

    const registerMatches = matchRoutes(panelRoutes, '/register');
    const registerRoute = registerMatches?.find(({ route }) => route.path === '/register');
    const registerElement = registerRoute?.route.element;
    expect(isValidElement<{ children?: ReactNode }>(registerElement)).toBe(true);
    if (isValidElement<{ children?: ReactNode }>(registerElement)) {
      const alias = registerElement.props.children;
      expect(isValidElement<{ to?: string }>(alias)).toBe(true);
      if (isValidElement<{ to?: string }>(alias)) {
        expect(alias.type).toBe(Navigate);
        expect(alias.props.to).toBe('/signup');
      }
    }
  });

  it.each([
    '/dashboard',
    '/onboarding',
    '/conversations',
    '/conversations/conversation-1',
    '/orders',
    '/orders/order-1',
    '/contacts',
    '/contacts/contact-1',
    '/bots',
    '/channels',
    '/store-settings',
    '/team',
    '/billing',
    '/billing/checkout-result',
  ])('%s is nested in RequireAuth and AppLayout', (path) => {
    const matches = matchRoutes(panelRoutes, path);
    expect(matches).not.toBeNull();
    if (!matches) {
      throw new Error(`No route matched ${path}`);
    }

    const authMatch = matches.find(({ route }) =>
      isValidElement(route.element) && route.element.type === RequireAuth
    );
    expect(authMatch).toBeDefined();
    if (authMatch && isValidElement(authMatch.route.element)) {
      expect(authMatch.route.element).toMatchObject({
        props: {
          children: expect.objectContaining({ type: AppLayout }),
        },
      });
    }
  });

  it.each([
    ['/bots', ['owner', 'admin', 'agent', 'viewer']],
  ])('%s only admits the roles declared for the bot surface', (path, expectedRoles) => {
    const matches = matchRoutes(panelRoutes, path);
    expect(matches).not.toBeNull();

    // La última guarda del árbol es la más específica (la prueba añade su propio límite sobre el layout).
    const guard = [...(matches ?? [])]
      .reverse()
      .map((match) => match.route.element)
      .find((element) => isValidElement<{ allowedRoles?: string[] }>(element) && Array.isArray(element.props.allowedRoles));

    expect(guard).toBeDefined();
    if (guard && isValidElement<{ allowedRoles?: string[] }>(guard)) {
      expect(guard.props.allowedRoles).toEqual(expectedRoles);
    }
  });

  it('routes panel 404s through the session-aware layout selector', () => {
    const matches = matchRoutes(panelRoutes, '/not-a-panel-route');
    expect(matches).not.toBeNull();
    if (!matches) {
      throw new Error('No route matched the panel 404');
    }

    const wildcard = matches.find(({ route }) => route.path === '*');
    expect(isValidElement(wildcard?.route.element)).toBe(true);
    if (wildcard && isValidElement(wildcard.route.element)) {
      expect(wildcard.route.element.type).toBe(PanelNotFound);
    }
  });

  it('keeps moved route pages lazy-loaded', () => {
    const isLazyElement = (value: unknown): boolean => {
      if (typeof value !== 'object' || value === null || !('type' in value)) {
        return false;
      }

      const { type } = value;
      if (
        typeof type === 'object' &&
        type !== null &&
        '$$typeof' in type &&
        type.$$typeof === Symbol.for('react.lazy')
      ) {
        return true;
      }

      if ('props' in value && typeof value.props === 'object' && value.props !== null && 'children' in value.props) {
        return isLazyElement(value.props.children);
      }

      return false;
    };

    for (const path of [
      '/login',
      '/signup',
      '/forgot-password',
      '/reset-password',
      '/accept-invitation',
      '/dashboard',
      '/onboarding',
      '/conversations',
      '/orders',
      '/contacts',
      '/bots',
      '/channels',
      '/store-settings',
      '/team',
      '/billing',
      '/billing/checkout-result',
    ]) {
      const matches = matchRoutes(panelRoutes, path);
      expect(matches).not.toBeNull();
      if (!matches) {
        throw new Error(`No route matched ${path}`);
      }

      expect(isLazyElement(matches[matches.length - 1].route.element)).toBe(true);
    }
  });

  it('RequireRole allows access when user has required role', () => {
    vi.mocked(authModule.useAuth).mockReturnValue({
      isAuthenticated: true,
      user: { id: '1', fullName: 'Admin User', email: 'admin@test.com', role: 'admin', tenantId: 't1', companyName: 'Test Co' },
      isLoadingSession: false,
      inactivityWarning: false,
      login: vi.fn(),
      logout: vi.fn(),
      can: () => true,
      dismissInactivityWarning: vi.fn(),
      startSession: vi.fn(),

      startImpersonatedSession: vi.fn(),
      postAuthPath: null,
      clearPostAuthPath: vi.fn(),
      memberships: [],
      switchTenant: vi.fn(),
    } as ReturnType<typeof authModule.useAuth>);

    render(
      <MemoryRouter initialEntries={['/admin-only']}>
        <Routes>
          <Route
            path="/admin-only"
            element={
              <RequireRole allowedRoles={['admin', 'owner']}>
                <div>Panel de Administración</div>
              </RequireRole>
            }
          />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText('Panel de Administración')).toBeDefined();
  });

  it('RequireRole shows 403 Forbidden page when user has insufficient role', () => {
    vi.mocked(authModule.useAuth).mockReturnValue({
      isAuthenticated: true,
      user: { id: '2', fullName: 'Viewer User', email: 'viewer@test.com', role: 'viewer', tenantId: 't1', companyName: 'Test Co' },
      isLoadingSession: false,
      inactivityWarning: false,
      login: vi.fn(),
      logout: vi.fn(),
      can: () => false,
      dismissInactivityWarning: vi.fn(),
      startSession: vi.fn(),

      startImpersonatedSession: vi.fn(),
      postAuthPath: null,
      clearPostAuthPath: vi.fn(),
      memberships: [],
      switchTenant: vi.fn(),
    } as ReturnType<typeof authModule.useAuth>);

    render(
      <MemoryRouter initialEntries={['/admin-only']}>
        <Routes>
          <Route
            path="/admin-only"
            element={
              <RequireRole allowedRoles={['admin', 'owner']}>
                <div>Panel de Administración</div>
              </RequireRole>
            }
          />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText('Acceso restringido')).toBeDefined();
    expect(screen.queryByText('Panel de Administración')).toBeNull();
  });

  it('ErrorBoundary catches rendering errors and displays fallback UI', () => {
    const ThrowError = () => {
      throw new Error('Test crash');
    };

    render(
      <ErrorBoundary>
        <ThrowError />
      </ErrorBoundary>
    );

    expect(screen.getByText('Ocurrió un error inesperado')).toBeDefined();
  });
});
