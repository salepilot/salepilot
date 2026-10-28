// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { isValidElement, type ReactElement } from 'react';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route, matchRoutes } from 'react-router-dom';
import { RequireAuth } from '@/app/router';
import { OnboardingLayout, AppLayout } from '@/app/layouts';
import { panelRoutes } from '@/app/App';

const { logout, clearPostAuthPath } = vi.hoisted(() => ({ logout: vi.fn(), clearPostAuthPath: vi.fn() }));

vi.mock('@/features/auth', async (importOriginal) => {
  const original = await importOriginal<typeof import('@/features/auth')>();
  return {
    ...original,
    useAuth: () => ({
      isAuthenticated: true,
      user: { id: 'usr_1', email: 'laura@ejemplo.co', fullName: 'Laura Gómez', role: 'owner', tenantId: 'ten_1', companyName: 'Dulces Laura' },
      logout,
      clearPostAuthPath,
      memberships: [],
    }),
  };
});

const renderLayout = () =>
  render(
    <MemoryRouter initialEntries={['/bienvenida']}>
      <Routes>
        <Route element={<OnboardingLayout />}>
          <Route path="/bienvenida" element={<h1>Contenido de bienvenida</h1>} />
        </Route>
        <Route path="/login" element={<h1>Ingreso</h1>} />
      </Routes>
    </MemoryRouter>,
  );

/** Tipo del componente que envuelve la ruta (RequireAuth → layout). */
const layoutOf = (path: string): unknown => {
  const matches = matchRoutes(panelRoutes, path) ?? [];
  for (const { route } of matches) {
    const element = route.element;
    if (!isValidElement<{ children?: ReactElement }>(element) || element.type !== RequireAuth) continue;
    const inner = element.props.children;
    if (isValidElement(inner)) return inner.type;
  }
  return null;
};

describe('Marco del onboarding', () => {
  beforeEach(() => {
    logout.mockReset();
    clearPostAuthPath.mockReset();
  });
  afterEach(() => cleanup());

  it('shows only the brand, the business and the exit: no side navigation or panel menu', () => {
    renderLayout();
    expect(screen.getByRole('heading', { name: 'Contenido de bienvenida' })).toBeInTheDocument();
    expect(screen.getByText('Dulces Laura')).toBeInTheDocument();
    expect(screen.getByRole('main')).toBeInTheDocument();
    expect(screen.queryByRole('navigation')).toBeNull();
    expect(screen.queryByRole('link', { name: /catálogo|conversaciones|pedidos/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /menú de usuario/i })).toBeNull();
  });

  it('offers a skip link to the main content', () => {
    renderLayout();
    expect(screen.getByRole('link', { name: /saltar al contenido/i })).toHaveAttribute('href', '#main-content');
  });

  it('logs out and returns to the login screen', async () => {
    logout.mockResolvedValue(undefined);
    renderLayout();
    fireEvent.click(screen.getByRole('button', { name: /cerrar sesión/i }));
    expect(await screen.findByRole('heading', { name: 'Ingreso' })).toBeInTheDocument();
    expect(logout).toHaveBeenCalledTimes(1);
  });

  it('clears the pending post-login destination once the person arrives', async () => {
    renderLayout();
    await waitFor(() => expect(clearPostAuthPath).toHaveBeenCalled());
  });
});

describe('Rutas del onboarding', () => {
  it('/bienvenida uses the minimal onboarding frame, not the panel layout', () => {
    expect(layoutOf('/bienvenida')).toBe(OnboardingLayout);
  });

  it('keeps the setup guide inside the panel so every step can come back to it', () => {
    expect(layoutOf('/onboarding')).toBe(AppLayout);
  });

  it('keeps the rest of the panel inside the panel layout', () => {
    expect(layoutOf('/orders')).toBe(AppLayout);
  });
});
