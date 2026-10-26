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
      isLoadingSession: false,
      inactivityWarning: false,
      login: vi.fn(),
      logout: vi.fn(),
      can: () => false,
      dismissInactivityWarning: vi.fn(),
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
      user: { id: '1', fullName: 'Admin User', email: 'admin@test.com', role: 'admin', tenantId: 't1', companyName: 'Test Co' },
      isLoadingSession: false,
      inactivityWarning: false,
      login: vi.fn(),
      logout: vi.fn(),
      can: () => true,
      dismissInactivityWarning: vi.fn(),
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

  it('ErrorBoundary catches rendering errors and displays fallback UI', () => {
    const ThrowError = () => {
      throw new Error('Test crash');
    };

    render(
      <ErrorBoundary>
        <ThrowError />
      </ErrorBoundary>
    );

    expect(screen.getByText('Ha ocurrido un error inesperado')).toBeDefined();
  });
});
