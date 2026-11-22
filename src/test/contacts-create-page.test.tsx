import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { server } from '@/mocks/server';
import { db } from '@/mocks/db';
import { ContactDetail, CreateContactPage } from '@/features/contacts';
import { can, type UserRole } from '@/shared/permissions';
import { ToastProvider } from '@/shared/ui';

const auth = vi.hoisted(() => ({ role: 'owner' as UserRole }));

vi.mock('@/shared/session', () => ({
  useSession: () => ({
    user: { id: 'usr_12345', email: 'carlos.mendoza@ejemplo.co', fullName: 'Carlos Mendoza', role: auth.role, tenantId: 'ten_1' },
    can: (action: Parameters<typeof can>[1]) => can(auth.role, action),
  }),
}));

const makeClient = () => new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });

const renderAt = (path: string) =>
  render(
    <QueryClientProvider client={makeClient()}>
      <ToastProvider>
        {/* El formulario compartido usa la guarda de cambios, que exige un enrutador de datos. */}
        <RouterProvider
          router={createMemoryRouter(
            [
              { path: '/contacts/new', element: <CreateContactPage /> },
              { path: '/contacts/:id', element: <ContactDetail /> },
            ],
            { initialEntries: [path] },
          )}
        />
      </ToastProvider>
    </QueryClientProvider>,
  );

describe('Contactos: alta en página', { timeout: 20_000 }, () => {
  beforeEach(() => {
    db.reset();
    auth.role = 'owner';
  });

  it('creates a contact from a direct URL and navigates to its detail', async () => {
    renderAt('/contacts/new');

    expect(await screen.findByRole('heading', { level: 1, name: /nuevo contacto/i })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/nombre completo/i), { target: { value: 'Cliente Nuevo' } });
    fireEvent.change(screen.getByLabelText(/^teléfono/i), { target: { value: '+573001112233' } });
    fireEvent.change(screen.getByLabelText(/correo electrónico/i), { target: { value: 'nuevo@ejemplo.co' } });
    fireEvent.click(screen.getByRole('button', { name: /registrar contacto/i }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Cliente Nuevo' })).toBeInTheDocument();
    await waitFor(() => expect(db.contacts.some((contact) => contact.fullName === 'Cliente Nuevo')).toBe(true));
  });

  it('explains a duplicate phone with the server message', async () => {
    server.use(
      http.post('/api/v1/contacts', () =>
        HttpResponse.json({ code: 'already_exists', message: 'teléfono duplicado', requestId: 'req_contact_dup' }, { status: 409 }),
      ),
    );
    renderAt('/contacts/new');

    fireEvent.change(await screen.findByLabelText(/nombre completo/i), { target: { value: 'Cliente Nuevo' } });
    fireEvent.change(screen.getByLabelText(/^teléfono/i), { target: { value: '+573001112233' } });
    fireEvent.click(screen.getByRole('button', { name: /registrar contacto/i }));

    expect(await screen.findByText(/ya existe un contacto con ese teléfono/i)).toBeInTheDocument();
  });

  it('shows a forbidden state for a role without write access', async () => {
    auth.role = 'viewer';
    renderAt('/contacts/new');

    expect(await screen.findByRole('heading', { level: 1, name: /no tienes permiso para crear contactos/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /registrar contacto/i })).toBeNull();
  });
});
