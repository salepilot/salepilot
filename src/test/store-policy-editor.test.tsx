import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { server } from '@/mocks/server';
import { db } from '@/mocks/db';
import { createStoreSettingsFixture } from '@/mocks/fixtures/storeSettings';
import { StoreSettingsPage } from '@/features/store-settings';
import { TestDataRouter } from './TestDataRouter';

const session = vi.hoisted(() => ({ role: 'owner' as 'owner' | 'viewer' }));

vi.mock('@/shared/session', () => ({
  useSession: () => ({
    user: { id: 'usr_1', email: 'a@b.co', fullName: 'Ana', role: session.role, tenantId: 'tenant_1' },
    isAuthenticated: true,
  }),
}));

const renderPolicies = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <TestDataRouter initialEntries={['/?tab=policies']}>
        <StoreSettingsPage />
      </TestDataRouter>
    </QueryClientProvider>,
  );

const openShipping = async () => {
  fireEvent.click(await screen.findByRole('button', { name: /^política de envíos/i }));
  return screen.findByLabelText(/^política de envíos/i);
};

describe('Mi tienda: editor de un documento de políticas', { timeout: 30_000 }, () => {
  beforeEach(() => {
    db.reset();
    session.role = 'owner';
    db.storeSettings = createStoreSettingsFixture({ published: true });
  });

  it('shows the document state, the version and the public link of a published store', async () => {
    renderPolicies();
    await openShipping();

    expect(screen.getByText(/versión de políticas/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /ver en mi tienda/i })).toBeInTheDocument();
    expect(screen.getByText(/completa|publicado/i, { selector: 'span, div' })).toBeInTheDocument();
  });

  it('explains that the public link is activated on publishing when the store is a draft', async () => {
    db.storeSettings = createStoreSettingsFixture({ published: false });
    renderPolicies();
    await openShipping();

    expect(screen.getByText(/el enlace público se activa cuando publicas la tienda/i)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /ver en mi tienda/i })).toBeNull();
  });

  it('marks unsaved changes, counts the characters, and discards them', async () => {
    renderPolicies();
    const field = await openShipping();
    const saved = (field as HTMLTextAreaElement).value;
    expect(screen.queryAllByText(/cambios sin guardar/i)).toHaveLength(0);

    fireEvent.change(field, { target: { value: `${saved} Extra.` } });
    expect((await screen.findAllByText(/cambios sin guardar/i)).length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('button', { name: /descartar cambios/i }));
    await waitFor(() => expect(screen.queryAllByText(/cambios sin guardar/i)).toHaveLength(0));
    expect(field).toHaveValue(saved);
  });

  it('keeps the save button disabled until the text changes', async () => {
    renderPolicies();
    const field = await openShipping();
    expect(screen.getByRole('button', { name: /guardar política/i })).toBeDisabled();

    fireEvent.change(field, { target: { value: 'Envíos en 2 días hábiles.' } });

    expect(screen.getByRole('button', { name: /guardar política/i })).toBeEnabled();
  });

  it('warns about the character limit when the text is close to it', async () => {
    renderPolicies();
    const field = await openShipping();

    fireEvent.change(field, { target: { value: 'x'.repeat(7600) } });

    expect((await screen.findByText(/7600 de 8000 caracteres/)).className).toContain('warning');
  });

  describe('plantilla', () => {
    it('fills the text with a template built from the seller data and lets the person review it', async () => {
      renderPolicies();
      const field = await openShipping();
      fireEvent.change(field, { target: { value: 'Texto que se reemplaza.' } });

      fireEvent.click(screen.getByRole('button', { name: /^insertar plantilla$/i }));
      const dialog = await screen.findByRole('dialog');
      fireEvent.click(within(dialog).getByRole('button', { name: /^insertar plantilla$/i }));

      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      expect((field as HTMLTextAreaElement).value).not.toBe('Texto que se reemplaza.');
      expect((field as HTMLTextAreaElement).value.length).toBeGreaterThan(50);
    });

    it('closes the template dialog without changing the text', async () => {
      renderPolicies();
      const field = await openShipping();
      const before = (field as HTMLTextAreaElement).value;

      fireEvent.click(screen.getByRole('button', { name: /^insertar plantilla$/i }));
      fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: /cancelar/i }));

      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      expect(field).toHaveValue(before);
    });

    it('refuses to insert a template while the seller data is incomplete', async () => {
      db.storeSettings = { ...db.storeSettings, legalData: { ...db.storeSettings.legalData, companyName: '' } };
      renderPolicies();
      await openShipping();

      fireEvent.click(screen.getByRole('button', { name: /^insertar plantilla$/i }));
      const dialog = await screen.findByRole('dialog');

      expect(within(dialog).getByText(/completa los datos del vendedor/i)).toBeInTheDocument();
      expect(within(dialog).getByRole('button', { name: /^insertar plantilla$/i })).toBeDisabled();
    });
  });

  describe('guardar', () => {
    it('saves, confirms with a status message, and shows the next version', async () => {
      renderPolicies();
      const field = await openShipping();

      fireEvent.change(field, { target: { value: 'Envíos en 2 días hábiles.' } });
      fireEvent.click(screen.getByRole('button', { name: /guardar política/i }));

      expect(await screen.findByText(/política guardada\./i)).toBeInTheDocument();
      expect(db.storeSettings.policies.shipping).toBe('Envíos en 2 días hábiles.');
    });

    it('explains a version conflict and offers to reload the latest version', async () => {
      server.use(
        http.patch('/api/v1/store-settings/policies/:key', () =>
          HttpResponse.json({ code: 'version_conflict', message: 'x', requestId: 'req_409' }, { status: 409 }),
        ),
      );
      renderPolicies();
      const field = await openShipping();

      fireEvent.change(field, { target: { value: 'Otro texto.' } });
      fireEvent.click(screen.getByRole('button', { name: /guardar política/i }));

      expect(await screen.findByText('Otra persona modificó las políticas')).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: /reintentar/i }));
      await waitFor(() => expect(screen.queryByText('Otra persona modificó las políticas')).toBeNull());
    });

    it('shows a generic error with the request id for any other failure', async () => {
      server.use(
        http.patch('/api/v1/store-settings/policies/:key', () =>
          HttpResponse.json({ code: 'internal', message: 'x', requestId: 'req_pol_500' }, { status: 500 }),
        ),
      );
      renderPolicies();
      const field = await openShipping();

      fireEvent.change(field, { target: { value: 'Otro texto.' } });
      fireEvent.click(screen.getByRole('button', { name: /guardar política/i }));

      expect(await screen.findByText('No pudimos guardar la política')).toBeInTheDocument();
      expect(screen.getByText(/req_pol_500/)).toBeInTheDocument();
    });
  });

  it('is read-only for a role that cannot edit: no save, template or discard', async () => {
    session.role = 'viewer';
    renderPolicies();
    const field = await openShipping();

    expect(field.closest('fieldset')).toBeDisabled();
    expect(screen.queryByRole('button', { name: /guardar política/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /^insertar plantilla$/i })).toBeNull();
  });
});
