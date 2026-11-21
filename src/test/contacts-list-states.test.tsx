import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { db } from '@/mocks/db';
import { Contacts } from '@/features/contacts';
import { can, type UserRole } from '@/shared/permissions';

const auth = vi.hoisted(() => ({ role: 'owner' as UserRole }));

vi.mock('@/shared/session', () => ({
  useSession: () => ({
    user: { id: 'usr_12345', email: 'carlos.mendoza@ejemplo.co', fullName: 'Carlos Mendoza', role: auth.role, tenantId: 'ten_1' },
    can: (action: Parameters<typeof can>[1]) => can(auth.role, action),
  }),
}));

vi.mock('@/shared/entitlements', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/entitlements')>()),
  useRBAC: () => ({
    checkPermission: (permission: string) => ({ allowed: permission === 'see_full_pii' ? auth.role !== 'viewer' : true }),
  }),
}));

const stubDesktop = (matches: boolean) =>
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches,
    media: query,
    onchange: null,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
    dispatchEvent: () => false,
  }));

const renderList = (path = '/contacts') =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/contacts" element={<Contacts />} />
          <Route path="/channels" element={<p>Pantalla de canales</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

describe('Contactos: estados del listado, permisos y vistas', { timeout: 30_000 }, () => {
  beforeEach(() => {
    db.reset();
    auth.role = 'owner';
    stubDesktop(false);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('shows one loading status while the list loads and then the count', async () => {
    renderList();
    expect(screen.getByRole('status', { busy: true })).toHaveTextContent(/cargando/i);
    expect(await screen.findByText(/mostrando 20 contactos/i)).toBeInTheDocument();
    expect(screen.queryByRole('status', { busy: true })).toBeNull();
  });

  it('sends the owner to connect a channel when there are no contacts yet', async () => {
    db.contacts = [];
    renderList();

    expect(await screen.findByText(/aún no tienes contactos/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /conectar un canal/i }));
    expect(await screen.findByText('Pantalla de canales')).toBeInTheDocument();
  });

  it('does not offer to connect a channel to a role that cannot', async () => {
    auth.role = 'viewer';
    db.contacts = [];
    renderList();

    expect(await screen.findByText(/aún no tienes contactos/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /conectar un canal/i })).toBeNull();
  });

  it('hides creating and selecting contacts for a read-only role', async () => {
    auth.role = 'viewer';
    renderList();

    await screen.findAllByText('Laura Gómez');
    expect(screen.queryByRole('link', { name: /nuevo contacto/i })).toBeNull();
    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(screen.queryByRole('button', { name: /mostrar datos|ocultar datos/i })).toBeNull();
  });

  it('shows the selection bar and clears it without acting on anyone', async () => {
    renderList();
    await screen.findAllByText('Laura Gómez');

    fireEvent.click(screen.getAllByRole('checkbox', { name: /^seleccionar a /i })[0]!);
    expect(screen.getByRole('region', { name: /acciones sobre contactos seleccionados/i })).toBeInTheDocument();
    expect(screen.getByText(/1 contacto seleccionado/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /^limpiar selección$|^quitar selección$|^limpiar$/i }));
    await waitFor(() => expect(screen.queryByText(/contacto seleccionado/i)).toBeNull());
  });

  it('selects every visible contact from the table header and clears it with the same control', async () => {
    stubDesktop(true);
    renderList('/contacts?view=table');
    await screen.findAllByText('Laura Gómez');

    const all = await screen.findByRole('checkbox', { name: /seleccionar los \d+ contactos|seleccionar todos/i });
    fireEvent.click(all);
    expect(await screen.findByText(/20 contactos seleccionados/i)).toBeInTheDocument();

    fireEvent.click(all);
    await waitFor(() => expect(screen.queryByText(/contactos seleccionados/i)).toBeNull());
  });

  it('keeps the selection tied to the search: a new search drops contacts that are no longer visible', async () => {
    renderList();
    await screen.findAllByText('Laura Gómez');
    fireEvent.click(screen.getAllByRole('checkbox', { name: /^seleccionar a /i })[0]!);
    expect(screen.getByText(/1 contacto seleccionado/i)).toBeInTheDocument();

    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'zzz-no-existe' } });

    await waitFor(() => expect(screen.queryByText(/1 contacto seleccionado/i)).toBeNull(), { timeout: 4000 });
  });
});
