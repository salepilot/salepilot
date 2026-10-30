import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, within, fireEvent } from '@testing-library/react';
import { axe } from 'jest-axe';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { server } from '@/mocks/server';
import { db } from '@/mocks/db';
import { ToastProvider } from '@/shared/ui';
import { TeamManagement } from '@/features/team/pages/TeamManagement';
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
      <ToastProvider>
        <TeamManagement />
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
    expect(await screen.findByRole('heading', { level: 1, name: /no tienes acceso al equipo/i })).toBeInTheDocument();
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

  it('invites a person with email and role', async () => {
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: /invitar colaborador/i }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.change(within(dialog).getByPlaceholderText('colaborador@ejemplo.co'), { target: { value: 'nuevo@ejemplo.co' } });
    fireEvent.click(within(dialog).getByRole('button', { name: /enviar invitación/i }));
    await waitFor(() => expect(db.teamInvitations.some((inv) => inv.email === 'nuevo@ejemplo.co')).toBe(true));
    expect(await screen.findByText('nuevo@ejemplo.co')).toBeInTheDocument();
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
