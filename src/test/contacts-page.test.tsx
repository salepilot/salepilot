import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within, fireEvent, renderHook } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { server } from '@/mocks/server';
import { db } from '@/mocks/db';
import { Contacts, ContactDetail } from '@/features/contacts';
import { useCreateContact } from '@/features/contacts/api/useContactMutations';
import { can, type UserRole } from '@/features/auth/model/permissions';

const auth = vi.hoisted(() => ({ role: 'owner' as UserRole }));

vi.mock('@/features/auth/model/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'usr_12345', email: 'carlos.mendoza@ejemplo.co', fullName: 'Carlos Mendoza', role: auth.role, tenantId: 'ten_1' },
    can: (action: Parameters<typeof can>[1]) => can(auth.role, action),
  }),
}));

const makeClient = () => new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });

const renderAt = (path: string) =>
  render(
    <QueryClientProvider client={makeClient()}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/contacts" element={<Contacts />} />
          <Route path="/contacts/:id" element={<ContactDetail />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

const FIRST_ID = 'con_5000';

describe('Feature: Contactos', { timeout: 20_000 }, () => {
  beforeEach(() => {
    db.reset();
    auth.role = 'owner';
  });

  describe('lista', () => {
    it('shows the first page from the contract and loads more with the cursor', async () => {
      renderAt('/contacts');
      expect(await screen.findByRole('heading', { level: 1, name: /gestión de contactos/i })).toBeInTheDocument();
      expect((await screen.findAllByText('Contacto Prueba 1')).length).toBeGreaterThan(0);
      expect(screen.getByText(/20 contactos encontrados/i)).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: /cargar más contactos/i }));
      await waitFor(() => expect(screen.getByText(/40 contactos encontrados/i)).toBeInTheDocument());
      expect(screen.queryByRole('button', { name: /cargar más contactos/i })).toBeNull();
    });

    it('filters on the server with the q parameter', async () => {
      renderAt('/contacts?q=Prueba 3');
      await waitFor(() => expect(screen.getByText(/11 contactos encontrados/i)).toBeInTheDocument());
    });

    it('shows a search-specific empty state when nothing matches', async () => {
      renderAt('/contacts?q=zzz-no-existe');
      expect(await screen.findByText(/sin resultados para esa búsqueda/i)).toBeInTheDocument();
    });

    it('shows the error with request id and retries', async () => {
      server.use(
        http.get('/api/v1/contacts', () =>
          HttpResponse.json({ code: 'server_error', message: 'caído', requestId: 'req_con_1' }, { status: 500 }),
        ),
      );
      renderAt('/contacts');
      expect(await screen.findByText(/req_con_1/)).toBeInTheDocument();
      server.resetHandlers();
      fireEvent.click(screen.getByRole('button', { name: /reintentar/i }));
      expect((await screen.findAllByText('Contacto Prueba 1')).length).toBeGreaterThan(0);
    });

    it('links each contact to its routed detail page', async () => {
      renderAt('/contacts');
      await screen.findAllByText('Contacto Prueba 1');
      const links = screen.getAllByRole('link', { name: /ver el detalle de contacto prueba 1$/i });
      expect(links[0]).toHaveAttribute('href', `/contacts/${FIRST_ID}`);
    });
  });

  describe('detalle', () => {
    it('renders the contract data without invented city, last contact or consent', async () => {
      renderAt(`/contacts/${FIRST_ID}`);
      expect(await screen.findByRole('heading', { level: 1, name: 'Contacto Prueba 1' })).toBeInTheDocument();
      expect(screen.getByText('WhatsApp')).toBeInTheDocument();
      expect(screen.queryByText(/ciudad/i)).toBeNull();
      expect(screen.queryByText(/último contacto/i)).toBeNull();
      expect(screen.queryByText(/autorizado/i)).toBeNull();
      expect(screen.getByText(/sin registro/i)).toBeInTheDocument();
    });

    it('shows not found with a way back when the contact does not exist', async () => {
      renderAt('/contacts/con_inexistente');
      expect(await screen.findByRole('heading', { level: 1, name: /contacto no encontrado/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /volver a contactos/i })).toBeInTheDocument();
    });

    it('adds and removes a tag through PATCH', async () => {
      renderAt(`/contacts/${FIRST_ID}`);
      await screen.findByRole('heading', { level: 1, name: 'Contacto Prueba 1' });

      fireEvent.click(screen.getByRole('button', { name: /añadir una etiqueta/i }));
      fireEvent.change(screen.getByLabelText(/nombre de la nueva etiqueta/i), { target: { value: 'Mayorista' } });
      fireEvent.click(screen.getByRole('button', { name: /^agregar$/i }));
      await waitFor(() => expect(db.contacts.find((c) => c.id === FIRST_ID)?.tags).toContain('Mayorista'));

      fireEvent.click(await screen.findByRole('button', { name: /quitar la etiqueta vip/i }));
      await waitFor(() => expect(db.contacts.find((c) => c.id === FIRST_ID)?.tags).not.toContain('VIP'));
    });

    it('rolls tags back and shows the request id when saving fails', async () => {
      server.use(
        http.patch('/api/v1/contacts/:id', () =>
          HttpResponse.json({ code: 'server_error', message: 'falló', requestId: 'req_con_tag' }, { status: 500 }),
        ),
      );
      renderAt(`/contacts/${FIRST_ID}`);
      fireEvent.click(await screen.findByRole('button', { name: /quitar la etiqueta vip/i }));
      expect(await screen.findByText(/req_con_tag/)).toBeInTheDocument();
      expect(screen.getByText('VIP')).toBeInTheDocument();
    });

    it('saves notes and sends null when they are cleared', async () => {
      renderAt(`/contacts/${FIRST_ID}`);
      await screen.findByRole('heading', { level: 1, name: 'Contacto Prueba 1' });

      fireEvent.click(screen.getByRole('button', { name: /editar las notas internas/i }));
      fireEvent.change(screen.getByLabelText(/notas internas del contacto/i), { target: { value: 'Prefiere llamada' } });
      fireEvent.click(screen.getByRole('button', { name: /^guardar$/i }));
      await waitFor(() => expect(db.contacts.find((c) => c.id === FIRST_ID)?.notes).toBe('Prefiere llamada'));
      expect(await screen.findByText(/notas guardadas/i)).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: /editar las notas internas/i }));
      fireEvent.change(screen.getByLabelText(/notas internas del contacto/i), { target: { value: '   ' } });
      fireEvent.click(screen.getByRole('button', { name: /^guardar$/i }));
      await waitFor(() => expect(db.contacts.find((c) => c.id === FIRST_ID)?.notes).toBeNull());
    });

    it('hides editing and erasure for a viewer', async () => {
      auth.role = 'viewer';
      renderAt(`/contacts/${FIRST_ID}`);
      await screen.findByRole('heading', { level: 1, name: 'Contacto Prueba 1' });
      expect(screen.queryByRole('button', { name: /añadir una etiqueta/i })).toBeNull();
      expect(screen.queryByRole('button', { name: /editar las notas internas/i })).toBeNull();
      expect(screen.queryByRole('button', { name: /suprimir los datos personales/i })).toBeNull();
    });

    it('does not offer erasure to an agent', async () => {
      auth.role = 'agent';
      renderAt(`/contacts/${FIRST_ID}`);
      await screen.findByRole('heading', { level: 1, name: 'Contacto Prueba 1' });
      expect(screen.getByRole('button', { name: /añadir una etiqueta/i })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /suprimir los datos personales/i })).toBeNull();
    });

    it('erases personal data after the two-step confirmation and returns to the list', async () => {
      renderAt(`/contacts/${FIRST_ID}`);
      fireEvent.click(await screen.findByRole('button', { name: /suprimir los datos personales de contacto prueba 1/i }));

      const dialog = await screen.findByRole('dialog');
      fireEvent.click(within(dialog).getByRole('button', { name: /continuar a confirmación/i }));
      const confirm = within(dialog).getByRole('button', { name: /confirmar supresión definitiva/i });
      expect(confirm).toBeDisabled();
      fireEvent.change(within(dialog).getByLabelText(/palabra de confirmación/i), { target: { value: 'ELIMINAR' } });
      fireEvent.click(confirm);

      await waitFor(() => expect(db.contacts.find((c) => c.id === FIRST_ID)?.fullName).toBe('Contacto eliminado'));
      expect(db.contacts.find((c) => c.id === FIRST_ID)).toMatchObject({ phone: '', email: null, notes: null, tags: [] });

      await within(dialog).findByText(/los datos del contacto fueron suprimidos/i);
      const closeButtons = within(dialog).getAllByRole('button', { name: /cerrar/i });
      fireEvent.click(closeButtons[closeButtons.length - 1]!);
      expect(await screen.findByRole('heading', { level: 1, name: /gestión de contactos/i })).toBeInTheDocument();
    });

    it('shows the request id when the erasure fails', async () => {
      server.use(
        http.post('/api/v1/contacts/:id/erasure', () =>
          HttpResponse.json({ code: 'forbidden', message: 'sin permiso', requestId: 'req_con_er' }, { status: 403 }),
        ),
      );
      renderAt(`/contacts/${FIRST_ID}`);
      fireEvent.click(await screen.findByRole('button', { name: /suprimir los datos personales de/i }));
      const dialog = await screen.findByRole('dialog');
      fireEvent.click(within(dialog).getByRole('button', { name: /continuar a confirmación/i }));
      fireEvent.change(within(dialog).getByLabelText(/palabra de confirmación/i), { target: { value: 'ELIMINAR' } });
      fireEvent.click(within(dialog).getByRole('button', { name: /confirmar supresión definitiva/i }));
      expect(await within(dialog).findByText(/req_con_er/)).toBeInTheDocument();
      expect(db.contacts.find((c) => c.id === FIRST_ID)?.fullName).toBe('Contacto Prueba 1');
    });
  });

  describe('creación (POST /contacts)', () => {
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={makeClient()}>{children}</QueryClientProvider>
    );

    it('creates a contact and the list can show it', async () => {
      const { result } = renderHook(() => useCreateContact(), { wrapper });
      const created = await result.current.mutateAsync({ name: 'Nuevo Cliente', phone: '+573009998877' });
      expect(created.name).toBe('Nuevo Cliente');
      expect(db.contacts[0]?.id).toBe(created.id);
    });

    it('rejects a duplicated phone with the server conflict', async () => {
      const { result } = renderHook(() => useCreateContact(), { wrapper });
      const existing = db.contacts[0];
      await expect(result.current.mutateAsync({ name: 'Otro Nombre', phone: existing?.phone ?? '' })).rejects.toBeInstanceOf(Error);
    });
  });
});
