/* eslint-disable i18next/no-literal-string, @typescript-eslint/consistent-type-assertions */
// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { RequireAuth, RequireRole } from '@/app/router';
import { ErrorBoundary } from '@/app/errors';
import * as authModule from '@/features/auth';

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
      login: vi.fn(),
      logout: vi.fn(),
      register: vi.fn(),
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

  it('RequireRole allows access when user has required role', () => {
    vi.mocked(authModule.useAuth).mockReturnValue({
      isAuthenticated: true,
      user: { id: '1', name: 'Admin User', email: 'admin@test.com', role: 'admin' },
      login: vi.fn(),
      logout: vi.fn(),
      register: vi.fn(),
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
      user: { id: '2', name: 'Viewer User', email: 'viewer@test.com', role: 'viewer' },
      login: vi.fn(),
      logout: vi.fn(),
      register: vi.fn(),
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

    expect(screen.getByText('Acceso Restringido')).toBeDefined();
    expect(screen.getByText(/Error 403/i)).toBeDefined();
    expect(screen.queryByText('Panel de Administración')).toBeNull();
  });

  it('Route-level ErrorBoundary catches page error without unmounting surrounding shell', () => {
    const ProblematicPage = () => {
      throw new Error('Cuelgue simulado en la página');
    };

    // Suppress console.error output during deliberate error boundary test
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    render(
      <MemoryRouter initialEntries={['/buggy']}>
        <div>
          <header>Layout Shell Header</header>
          <Routes>
            <Route
              path="/buggy"
              element={
                <ErrorBoundary>
                  <ProblematicPage />
                </ErrorBoundary>
              }
            />
          </Routes>
        </div>
      </MemoryRouter>
    );

    // Shell header remains intact
    expect(screen.getByText('Layout Shell Header')).toBeDefined();
    // ErrorBoundary renders error state
    expect(screen.getByText('Ha ocurrido un error inesperado')).toBeDefined();
    expect(screen.getByText('Cuelgue simulado en la página')).toBeDefined();

    consoleSpy.mockRestore();
  });
});
