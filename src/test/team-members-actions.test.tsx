import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, within, fireEvent, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { server } from '@/mocks/server';
import { db } from '@/mocks/db';
import { ToastProvider } from '@/shared/ui';
import { TeamManagement } from '@/features/team/pages/TeamManagement';

vi.mock('@/shared/entitlements', () => ({
  useRBAC: () => ({
    user: { id: 'usr_12345', email: 'carlos.mendoza@ejemplo.co', fullName: 'Carlos Mendoza', role: 'owner', tenantId: 'ten_1' },
  }),
}));

const renderPage = () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/team']}>
        <ToastProvider>
          <TeamManagement />
        </ToastProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
};

/** Una persona que no es el propietario ni quien tiene la sesión: la única a la que se le puede cambiar el rol o quitar. */
const editableMember = () => db.team.find((member) => member.role !== 'owner' && member.id !== 'usr_12345')!;

describe('Equipo: acciones sobre los integrantes', { timeout: 30_000 }, () => {
  beforeEach(() => {
    db.reset();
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
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  describe('cambiar el rol', () => {
    it('asks for confirmation, then changes the role and tells the owner', async () => {
      const member = editableMember();
      const newRole = member.role === 'viewer' ? 'agent' : 'viewer';
      renderPage();

      fireEvent.change(await screen.findByRole('combobox', { name: `Rol de ${member.fullName}` }), { target: { value: newRole } });
      const dialog = await screen.findByRole('dialog');
      expect(dialog).toHaveTextContent(member.fullName);
      fireEvent.click(within(dialog).getByRole('button', { name: /confirmar cambio de rol/i }));

      expect(await screen.findByText(`Rol de ${member.fullName} actualizado.`)).toBeInTheDocument();
      expect(db.team.find((item) => item.id === member.id)?.role).toBe(newRole);
    });

    it('keeps the role when the person cancels the dialog', async () => {
      const member = editableMember();
      const before = member.role;
      renderPage();

      fireEvent.change(await screen.findByRole('combobox', { name: `Rol de ${member.fullName}` }), { target: { value: before === 'viewer' ? 'agent' : 'viewer' } });
      fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: /cancelar/i }));

      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      expect(db.team.find((item) => item.id === member.id)?.role).toBe(before);
    });

    it('reports the failure with the request id when the server refuses the change', async () => {
      server.use(http.patch('/api/v1/team/members/:id', () => HttpResponse.json({ code: 'internal', message: 'x', requestId: 'req_rol_500' }, { status: 500 })));
      const member = editableMember();
      renderPage();

      fireEvent.change(await screen.findByRole('combobox', { name: `Rol de ${member.fullName}` }), { target: { value: member.role === 'viewer' ? 'agent' : 'viewer' } });
      fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: /confirmar cambio de rol/i }));

      expect(await screen.findByText(/req_rol_500/)).toBeInTheDocument();
    });
  });

  describe('quitar del equipo', () => {
    it('requires typing the keyword before removing, then removes and tells the owner', async () => {
      const member = editableMember();
      renderPage();

      fireEvent.click(await screen.findByRole('button', { name: `Eliminar a ${member.fullName} del equipo` }));
      const dialog = await screen.findByRole('dialog');
      const confirm = within(dialog).getByRole('button', { name: /sí, eliminar miembro/i });
      expect(confirm).toBeDisabled();

      fireEvent.change(within(dialog).getByLabelText(/escribe eliminar para confirmar/i), { target: { value: 'ELIMINAR' } });
      expect(confirm).toBeEnabled();
      fireEvent.click(confirm);

      expect(await screen.findByText(`${member.fullName} salió del equipo.`)).toBeInTheDocument();
      expect(db.team.some((item) => item.id === member.id)).toBe(false);
    });

    it('explains why the owner cannot be removed instead of offering the confirmation', async () => {
      const owner = db.team.find((member) => member.role === 'owner')!;
      renderPage();

      fireEvent.click(await screen.findByRole('button', { name: `Eliminar a ${owner.fullName} del equipo` }));
      const dialog = await screen.findByRole('dialog');

      expect(within(dialog).queryByLabelText(/escribe eliminar/i)).toBeNull();
      fireEvent.click(within(dialog).getByRole('button', { name: /entendido/i }));
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      expect(db.team.some((item) => item.id === owner.id)).toBe(true);
    });

    it('reports the failure when the server refuses the removal', async () => {
      server.use(http.delete('/api/v1/team/members/:id', () => HttpResponse.json({ code: 'internal', message: 'x', requestId: 'req_del_500' }, { status: 500 })));
      const member = editableMember();
      renderPage();

      fireEvent.click(await screen.findByRole('button', { name: `Eliminar a ${member.fullName} del equipo` }));
      const dialog = await screen.findByRole('dialog');
      fireEvent.change(within(dialog).getByLabelText(/escribe eliminar/i), { target: { value: 'ELIMINAR' } });
      fireEvent.click(within(dialog).getByRole('button', { name: /sí, eliminar miembro/i }));

      expect(await screen.findByText(/req_del_500/)).toBeInTheDocument();
    });
  });

  describe('disponibilidad, vacío y conexión', () => {
    it('lets a member toggle their availability and sends it to the server', async () => {
      let sent: unknown = null;
      server.use(http.patch('/api/v1/team/members/:id', async ({ request, params }) => {
        sent = await request.json();
        const member = db.team.find((item) => item.id === params['id']);
        return HttpResponse.json({ ...member, ...(sent as object) });
      }));
      const member = editableMember();
      renderPage();

      fireEvent.click((await screen.findAllByRole('switch', { name: new RegExp(member.fullName) }))[0]!);

      await waitFor(() => expect(sent).toMatchObject({ availability: expect.any(String) }));
    });

    it('invites the owner to add the first person when the team is empty', async () => {
      db.team = [];
      renderPage();
      expect(await screen.findByText(/aún no hay colaboradores/i)).toBeInTheDocument();
      expect(screen.getAllByRole('link', { name: /invitar/i }).length).toBeGreaterThan(0);
    });

    it('warns when offline, hides write actions and offers a retry', async () => {
      renderPage();
      await screen.findByRole('combobox', { name: new RegExp(`Rol de ${editableMember().fullName}`) });

      const onLine = vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(false);
      act(() => {
        window.dispatchEvent(new Event('offline'));
      });

      expect(await screen.findByText(/sin conexión/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /reintentar/i })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /eliminar a .* del equipo/i })).toBeNull();
      onLine.mockReturnValue(true);
      act(() => {
        window.dispatchEvent(new Event('online'));
      });
      await waitFor(() => expect(screen.queryByText(/sin conexión/i)).toBeNull());
    });

    it('shows an error for the invitations without hiding the members', async () => {
      server.use(http.get('/api/v1/team/invitations', () => HttpResponse.json({ code: 'internal', message: 'x', requestId: 'req_inv_500' }, { status: 500 })));
      renderPage();
      expect(await screen.findByText(/no pudimos cargar las invitaciones/i)).toBeInTheDocument();
      expect(screen.getByRole('combobox', { name: new RegExp(`Rol de ${editableMember().fullName}`) })).toBeInTheDocument();
    });
  });
});
