import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, within, fireEvent } from '@testing-library/react';
import { axe } from 'jest-axe';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, RouterProvider, createMemoryRouter } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { server } from '@/mocks/server';
import { db } from '@/mocks/db';
import { ToastProvider } from '@/shared/ui';
import { TeamManagement } from '@/features/team/pages/TeamManagement';
import { TeamInvitePage } from '@/features/team/pages/TeamInvitePage';
import type { UserRole } from '@/shared/permissions';

const rbac = vi.hoisted(() => ({ role: 'owner' as UserRole | undefined }));

vi.mock('@/shared/entitlements', () => ({
  useRBAC: () => ({
    user: rbac.role ? { id: 'usr_12345', email: 'carlos.mendoza@ejemplo.co', fullName: 'Carlos Mendoza', role: rbac.role, tenantId: 'ten_1' } : null,
  }),
}));

const renderPage = () => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/team']}>
        <ToastProvider>
          <TeamManagement />
        </ToastProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
};

const renderInvitePage = () => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        {/* La guarda de cambios sin guardar usa useBlocker: necesita un enrutador de datos. */}
        <RouterProvider router={createMemoryRouter([{ path: '/team/invite', element: <TeamInvitePage /> }, { path: '/team', element: <p>team</p> }], { initialEntries: ['/team/invite'] })} />
      </ToastProvider>
    </QueryClientProvider>,
  );
};

describe('Feature: Equipo y accesos', { timeout: 20_000 }, () => {
  beforeEach(() => {
    db.reset();
    rbac.role = 'owner';
    // La tabla de miembros solo se monta desde lg: en jsdom se simula un escritorio.
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: true,
      media: query,
      onchange: null,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      addListener: () => undefined,
      removeListener: () => undefined,
      dispatchEvent: () => false,
    }));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('lists members and invitations from the contract with real dates and no invented activity', async () => {
    renderPage();
    expect(await screen.findByRole('heading', { level: 1, name: /equipo y accesos/i })).toBeInTheDocument();
    expect((await screen.findAllByText('Ana Gómez')).length).toBeGreaterThan(0);
    expect(screen.getByText('invitado@ejemplo.co')).toBeInTheDocument();
    expect(screen.queryByText(/último acceso/i)).toBeNull();
    expect(screen.getAllByText(/desactivado/i).length).toBeGreaterThan(0);
  });

  it('shows the forbidden state when the role is unknown', async () => {
    rbac.role = undefined;
    renderPage();
    expect(await screen.findByRole('heading', { level: 1, name: /equipo y accesos/i })).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent(/no tienes acceso al equipo/i);
  });

  it('hides management actions for a viewer', async () => {
    rbac.role = 'viewer';
    renderPage();
    await screen.findAllByText('Ana Gómez');
    expect(screen.queryByRole('button', { name: /invitar colaborador/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /^eliminar a /i })).toBeNull();
    expect(screen.queryByRole('button', { name: /reenviar la invitación/i })).toBeNull();
  });

  it('revokes an invitation through the API and refreshes the list', async () => {
    renderPage();
    await screen.findByText('invitado@ejemplo.co');
    fireEvent.click(screen.getByRole('button', { name: /revocar la invitación a invitado@ejemplo.co/i }));
    fireEvent.click(await screen.findByRole('button', { name: /revocar invitaci/i }));
    await waitFor(() => expect(screen.queryByText('invitado@ejemplo.co')).toBeNull());
    expect(db.teamInvitations.some((inv) => inv.id === 'inv_1')).toBe(false);
  });

  it('resends an expired invitation and the server renews it', async () => {
    renderPage();
    await screen.findByText('vencida@ejemplo.co');
    fireEvent.click(screen.getByRole('button', { name: /reenviar la invitación a vencida@ejemplo.co/i }));
    await waitFor(() => expect(db.teamInvitations.find((inv) => inv.id === 'inv_2')?.status).toBe('pending'));
  });

  it('links the invite action to its own page', async () => {
    renderPage();
    const inviteLink = await screen.findByRole('link', { name: /invitar colaborador/i });
    expect(inviteLink).toHaveAttribute('href', '/team/invite');
  });

  it('invites a person with email and role from the page', async () => {
    renderInvitePage();
    const form = await screen.findByRole('heading', { level: 1, name: /invitar colaborador/i });
    expect(form).toBeInTheDocument();
    fireEvent.change(screen.getByPlaceholderText('colaborador@ejemplo.co'), { target: { value: 'nuevo@ejemplo.co' } });
    fireEvent.click(screen.getByRole('button', { name: /enviar invitación/i }));
    await waitFor(() => expect(db.teamInvitations.some((inv) => inv.email === 'nuevo@ejemplo.co')).toBe(true));
  });

  it('pide confirmar antes de salir del alta con el correo escrito (UnsavedChangesGuard)', async () => {
    renderInvitePage();
    await screen.findByRole('heading', { level: 1, name: /invitar colaborador/i });
    fireEvent.change(screen.getByPlaceholderText('colaborador@ejemplo.co'), { target: { value: 'borrador@ejemplo.co' } });
    fireEvent.click(screen.getByRole('button', { name: /cancelar/i }));
    expect(await screen.findByText(/tienes cambios sin guardar. si sales ahora se perderán/i)).toBeInTheDocument();
  });

  it('shows the error message and request id when an action fails', async () => {
    server.use(
      http.delete('/api/v1/team/invitations/:id', () =>
        HttpResponse.json({ code: 'not_found', message: 'Invitación no encontrada', requestId: 'req_team_9' }, { status: 404 }),
      ),
    );
    renderPage();
    await screen.findByText('invitado@ejemplo.co');
    fireEvent.click(screen.getByRole('button', { name: /revocar la invitación a invitado@ejemplo.co/i }));
    fireEvent.click(await screen.findByRole('button', { name: /revocar invitaci/i }));
    expect(await screen.findByText(/req_team_9/)).toBeInTheDocument();
    expect(screen.getByText(/no se pudo completar la acción/i)).toBeInTheDocument();
  });

  it('sorts the member table by name and exposes aria-sort', async () => {
    renderPage();
    const table = await screen.findByRole('table', { name: /miembros del equipo/i });
    const header = within(table).getByRole('columnheader', { name: /colaborador/i });
    expect(header).toHaveAttribute('aria-sort', 'none');

    fireEvent.click(within(header).getByRole('button'));
    expect(header).toHaveAttribute('aria-sort', 'ascending');
    const firstRow = within(table).getAllByRole('row')[1] as HTMLElement;
    expect(within(firstRow).getByText('Ana Gómez')).toBeInTheDocument();
  });

  it('has no detectable accessibility violations', async () => {
    const { container } = renderPage();
    await screen.findByRole('heading', { level: 1, name: /equipo y accesos/i });
    expect((await axe(container)).violations).toEqual([]);
  });

  it('shows an error with retry and request id when members fail to load', async () => {
    server.use(
      http.get('/api/v1/team/members', () =>
        HttpResponse.json({ code: 'server_error', message: 'caído', requestId: 'req_team_1' }, { status: 500 }),
      ),
    );
    renderPage();
    expect(await screen.findByText(/req_team_1/)).toBeInTheDocument();
    server.resetHandlers();
    fireEvent.click(screen.getByRole('button', { name: /reintentar/i }));
    expect((await screen.findAllByText('Ana Gómez')).length).toBeGreaterThan(0);
  });

  it('keeps the owner and the current user protected in the mock server', async () => {
    const res = await fetch('/api/v1/team/members/usr_12345', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role: 'viewer' }),
    });
    expect(res.status).toBe(409);
  });
});
