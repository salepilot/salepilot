import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within, fireEvent, renderHook } from '@testing-library/react';
import { axe } from 'jest-axe';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { server } from '@/mocks/server';
import { db } from '@/mocks/db';
import { Contacts, ContactDetail } from '@/features/contacts';
import { useCreateContact } from '@/features/contacts/api/useContactMutations';
import { can, type UserRole } from '@/shared/permissions';

const auth = vi.hoisted(() => ({ role: 'owner' as UserRole }));

vi.mock('@/shared/session', () => ({
  useSession: () => ({
    user: { id: 'usr_12345', email: 'carlos.mendoza@ejemplo.co', fullName: 'Carlos Mendoza', role: auth.role, tenantId: 'ten_1' },
    can: (action: Parameters<typeof can>[1]) => can(auth.role, action),
  }),
}));

// Revelar datos completos depende del permiso see_full_pii: el visor no lo tiene.
vi.mock('@/shared/entitlements', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/entitlements')>()),
  useRBAC: () => ({
    checkPermission: (permission: string) => ({ allowed: permission === 'see_full_pii' ? auth.role !== 'viewer' : true }),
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
      expect((await screen.findAllByText('Laura Gómez')).length).toBeGreaterThan(0);
      expect(screen.getByText(/mostrando 20 contactos/i)).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: /cargar más contactos/i }));
      await waitFor(() => expect(screen.getByText(/mostrando 40 contactos/i)).toBeInTheDocument());
      expect(screen.queryByRole('button', { name: /cargar más contactos/i })).toBeNull();
    });

    it('links «Ir al chat» by opaque contact id and never puts the phone or name in the URL', async () => {
      renderAt('/contacts');
      await screen.findAllByText('Laura Gómez');
      const chatLinks = screen.getAllByRole('link', { name: /buscar la conversación con/i });
      expect(chatLinks.length).toBeGreaterThan(0);
      chatLinks.forEach((link) => {
        const href = link.getAttribute('href') ?? '';
        expect(href).toMatch(/^\/conversations\?contactId=con_\d+$/);
        expect(href).not.toMatch(/q=|%2B|\+57|Laura/);
      });
    });

    it('filters on the server with the q parameter', async () => {
      renderAt('/contacts?q=Laura');
      await waitFor(() => expect(screen.getByText(/mostrando 2 contactos/i)).toBeInTheDocument());
    });

    it('waits for a pause before querying the server while typing', async () => {
      let calls = 0;
      const countListCalls = ({ request }: { request: Request }) => {
        if (request.method === 'GET' && new URL(request.url).pathname.endsWith('/contacts')) calls += 1;
      };
      server.events.on('request:start', countListCalls);

      renderAt('/contacts');
      await screen.findAllByText('Laura Gómez');
      calls = 0;

      const input = screen.getByRole('searchbox', { name: /buscar contactos/i });
      for (const value of ['L', 'La', 'Lau', 'Laur', 'Laura']) {
        fireEvent.change(input, { target: { value } });
      }

      await waitFor(() => expect(calls).toBe(1), { timeout: 10_000 });
      await waitFor(() => expect(screen.getByText(/mostrando 2 contactos/i)).toBeInTheDocument(), { timeout: 10_000 });
      server.events.removeListener('request:start', countListCalls);
    });

    it('shows a search-specific empty state with a way back to the full list', async () => {
      renderAt('/contacts?q=zzz-no-existe');
      expect(await screen.findByText(/sin resultados para esa búsqueda/i)).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: /ver todos los contactos/i }));
      expect((await screen.findAllByText('Laura Gómez')).length).toBeGreaterThan(0);
      expect(screen.queryByText(/sin resultados para esa búsqueda/i)).toBeNull();
    });

    it('reveals every phone and email with a single privacy control', async () => {
      renderAt('/contacts');
      await screen.findAllByText('Laura Gómez');
      expect(screen.getByText('+573 **** **00')).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: /mostrar teléfonos y correos/i }));

      expect(screen.getByText('+573001000000')).toBeInTheDocument();
      expect(screen.queryByText('+573 **** **00')).toBeNull();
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
      expect((await screen.findAllByText('Laura Gómez')).length).toBeGreaterThan(0);
    });

    it('links each contact to its routed detail page', async () => {
      renderAt('/contacts');
      await screen.findAllByText('Laura Gómez');
      const links = screen.getAllByRole('link', { name: 'Laura Gómez' });
      expect(links[0]).toHaveAttribute('href', `/contacts/${FIRST_ID}`);
    });
  });

  describe('selección y etiquetado en lote', () => {
    it('etiqueta varios contactos seleccionados de una vez', async () => {
      renderAt('/contacts');
      await screen.findAllByText('Laura Gómez');

      const checks = screen.getAllByRole('checkbox', { name: /^seleccionar a /i });
      fireEvent.click(checks[0]!);
      fireEvent.click(checks[1]!);
      expect(screen.getByText(/2 contactos seleccionados/i)).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: /^etiquetar$/i }));
      const dialog = await screen.findByRole('dialog');
      fireEvent.change(within(dialog).getByLabelText(/^etiqueta$/i), { target: { value: 'Mayorista' } });
      fireEvent.click(within(dialog).getByRole('button', { name: /aplicar a 2/i }));

      await waitFor(() => expect(db.contacts.filter((contact) => contact.tags.includes('Mayorista'))).toHaveLength(2));
      expect(await screen.findByText(/se añadió «mayorista» a 2 contactos/i)).toBeInTheDocument();
      expect(screen.queryByText(/2 contactos seleccionados/i)).toBeNull();
    });

    it('avisa cuando no se pudieron actualizar todos los contactos', async () => {
      server.use(
        http.patch('/api/v1/contacts/:id', () =>
          HttpResponse.json({ code: 'server_error', message: 'caído', requestId: 'req_bulk' }, { status: 500 }),
        ),
      );
      renderAt('/contacts');
      await screen.findAllByText('Laura Gómez');

      const checks = screen.getAllByRole('checkbox', { name: /^seleccionar a /i });
      fireEvent.click(checks[0]!);
      fireEvent.click(checks[1]!);
      fireEvent.click(screen.getByRole('button', { name: /^etiquetar$/i }));

      const dialog = await screen.findByRole('dialog');
      fireEvent.change(within(dialog).getByLabelText(/^etiqueta$/i), { target: { value: 'Fallida' } });
      fireEvent.click(within(dialog).getByRole('button', { name: /aplicar a 2/i }));

      expect(await within(dialog).findByText(/2 de 2 contactos no se pudieron actualizar/i)).toBeInTheDocument();
      expect(db.contacts.some((contact) => contact.tags.includes('Fallida'))).toBe(false);
    });
  });

  describe('detalle', () => {
    it('renders the contract data without invented city, last contact or consent', async () => {
      renderAt(`/contacts/${FIRST_ID}`);
      expect(await screen.findByRole('heading', { level: 1, name: 'Laura Gómez' })).toBeInTheDocument();
      expect(document.title).toBe('Laura Gómez · Contactos · SalePilot');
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

    it('does not claim the contact is missing when the server fails', async () => {
      server.use(
        http.get('/api/v1/contacts/:id', () =>
          HttpResponse.json({ code: 'server_error', message: 'caído', requestId: 'req_con_500' }, { status: 500 }),
        ),
      );
      renderAt(`/contacts/${FIRST_ID}`);

      expect(await screen.findByRole('heading', { level: 1, name: /no pudimos cargar el contacto/i })).toBeInTheDocument();
      expect(screen.queryByText(/puede que ya no exista/i)).toBeNull();
      expect(screen.getByText(/req_con_500/)).toBeInTheDocument();
    });

    it('adds and removes a tag through PATCH', async () => {
      renderAt(`/contacts/${FIRST_ID}`);
      await screen.findByRole('heading', { level: 1, name: 'Laura Gómez' });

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

    it('offers to undo an accidental tag removal', async () => {
      renderAt(`/contacts/${FIRST_ID}`);
      fireEvent.click(await screen.findByRole('button', { name: /quitar la etiqueta vip/i }));
      await waitFor(() => expect(db.contacts.find((c) => c.id === FIRST_ID)?.tags).not.toContain('VIP'));

      fireEvent.click(await screen.findByRole('button', { name: /deshacer/i }));
      await waitFor(() => expect(db.contacts.find((c) => c.id === FIRST_ID)?.tags).toContain('VIP'));
    });

    it('asks before discarding unsaved notes', async () => {
      renderAt(`/contacts/${FIRST_ID}`);
      await screen.findByRole('heading', { level: 1, name: 'Laura Gómez' });

      fireEvent.click(screen.getByRole('button', { name: /editar las notas internas/i }));
      fireEvent.change(screen.getByLabelText(/notas internas del contacto/i), { target: { value: 'Borrador' } });
      fireEvent.click(screen.getByRole('button', { name: /^cancelar$/i }));

      expect(screen.getByText(/tienes cambios sin guardar/i)).toBeInTheDocument();

      // Seguir editando conserva el borrador.
      fireEvent.click(screen.getByRole('button', { name: /seguir editando/i }));
      expect(screen.getByLabelText(/notas internas del contacto/i)).toHaveValue('Borrador');

      // Descartar sale sin guardar.
      fireEvent.click(screen.getByRole('button', { name: /^cancelar$/i }));
      fireEvent.click(screen.getByRole('button', { name: /^descartar$/i }));
      expect(screen.queryByLabelText(/notas internas del contacto/i)).toBeNull();
      expect(db.contacts.find((c) => c.id === FIRST_ID)?.notes).not.toBe('Borrador');
    });

    it('saves notes and sends null when they are cleared', async () => {
      renderAt(`/contacts/${FIRST_ID}`);
      await screen.findByRole('heading', { level: 1, name: 'Laura Gómez' });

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
      await screen.findByRole('heading', { level: 1, name: 'Laura Gómez' });
      expect(screen.queryByRole('button', { name: /añadir una etiqueta/i })).toBeNull();
      expect(screen.queryByRole('button', { name: /editar las notas internas/i })).toBeNull();
      expect(screen.queryByRole('button', { name: /suprimir los datos personales/i })).toBeNull();
    });

    it('does not offer erasure to an agent', async () => {
      auth.role = 'agent';
      renderAt(`/contacts/${FIRST_ID}`);
      await screen.findByRole('heading', { level: 1, name: 'Laura Gómez' });
      expect(screen.getByRole('button', { name: /añadir una etiqueta/i })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /suprimir los datos personales/i })).toBeNull();
    });

    it('erases personal data after the two-step confirmation and returns to the list', async () => {
      renderAt(`/contacts/${FIRST_ID}`);
      fireEvent.click(await screen.findByRole('button', { name: /suprimir los datos personales de laura gómez/i }));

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
      expect(db.contacts.find((c) => c.id === FIRST_ID)?.fullName).toBe('Laura Gómez');
    });
  });

  describe('accesibilidad automática (WCAG 2.2 AA)', () => {
    it('la lista no tiene violaciones detectables', async () => {
      const { container } = renderAt('/contacts');
      await screen.findAllByText('Laura Gómez');
      const results = await axe(container);
      expect(results.violations).toEqual([]);
    }, 30_000);

    it('el detalle no tiene violaciones detectables', async () => {
      const { container } = renderAt(`/contacts/${FIRST_ID}`);
      await screen.findByRole('heading', { level: 1, name: 'Laura Gómez' });
      const results = await axe(container);
      expect(results.violations).toEqual([]);
    });

    it('el diálogo de supresión tiene nombre accesible', async () => {
      renderAt(`/contacts/${FIRST_ID}`);
      fireEvent.click(await screen.findByRole('button', { name: /suprimir los datos personales de laura gómez/i }));
      expect(await screen.findByRole('dialog', { name: /supresión de datos personales/i })).toBeInTheDocument();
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
