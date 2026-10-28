import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { server } from '@/mocks/server';
import { db } from '@/mocks/db';
import { StoreSettingsPage } from '@/features/store-settings';

let currentRole: 'owner' | 'viewer' = 'owner';

vi.mock('@/shared/session', () => ({
  useSession: () => ({
    user: { id: 'usr_1', email: 'a@b.co', fullName: 'Ana', role: currentRole, tenantId: 'tenant_1' },
    isAuthenticated: true,
  }),
}));

const renderPage = () => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <StoreSettingsPage />
    </QueryClientProvider>,
  );
};

const publishButton = () => screen.getByRole('button', { name: /^publicar tienda$/i });

describe('Feature: Mi tienda (datos legales y publicación)', () => {
  beforeEach(() => {
    currentRole = 'owner';
  });

  it('shows the requirements computed by the server and blocks publishing until the legal review is registered', async () => {
    renderPage();

    expect(await screen.findByRole('heading', { level: 1, name: /mi tienda/i })).toBeInTheDocument();
    const list = await screen.findByRole('list');
    const pending = within(list).getAllByText(/^pendiente$/i);
    expect(pending).toHaveLength(1);
    expect(within(list).getByText(/revisión legal registrada/i).closest('li')).toHaveTextContent(/pendiente/i);

    expect(publishButton()).toBeDisabled();
    expect(screen.getAllByText(/completa los requisitos pendientes/i).length).toBeGreaterThan(0);
  });

  it('saves the legal review date, unlocks publishing and publishes after confirming', async () => {
    renderPage();
    const date = await screen.findByLabelText(/fecha de revisión legal/i);

    fireEvent.change(date, { target: { value: '2026-10-20' } });
    fireEvent.click(screen.getByRole('button', { name: /guardar cambios/i }));

    expect(await screen.findByText(/cambios guardados/i)).toBeInTheDocument();
    expect(db.storeSettings.legalReviewedDate).toBe('2026-10-20');
    await waitFor(() => expect(publishButton()).toBeEnabled());

    fireEvent.click(publishButton());
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/¿publicar la tienda\?/i)).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: /publicar tienda/i }));

    expect(await screen.findByText(/^publicada$/i)).toBeInTheDocument();
    expect(db.storeSettings.status).toBe('published');
    expect(screen.getByRole('button', { name: /despublicar tienda/i })).toBeInTheDocument();
  });

  it('the public store configuration reflects what the panel saved', async () => {
    renderPage();
    const company = await screen.findByLabelText(/razón social/i);
    fireEvent.change(company, { target: { value: 'Demo Legal S.A.S.' } });
    fireEvent.click(screen.getByRole('button', { name: /guardar cambios/i }));
    await screen.findByText(/cambios guardados/i);

    const res = await fetch('/api/v1/store/config', { headers: { 'x-forwarded-host': 'modas-medellin.localhost' } });
    const config = (await res.json()) as { legalData: { companyName: string } };
    expect(config.legalData.companyName).toBe('Demo Legal S.A.S.');
  });

  it('validates the fields in Spanish before sending', async () => {
    renderPage();
    const nit = await screen.findByLabelText(/^nit/i);
    fireEvent.change(nit, { target: { value: 'abc' } });
    fireEvent.change(screen.getByLabelText(/fecha de revisión legal/i), { target: { value: '2999-01-01' } });
    fireEvent.click(screen.getByRole('button', { name: /guardar cambios/i }));

    expect(await screen.findByText(/escribe un nit válido/i)).toBeInTheDocument();
    expect(db.storeSettings.version).toBe(1);
  });

  it('explains a version conflict and offers to reload', async () => {
    renderPage();
    const company = await screen.findByLabelText(/razón social/i);
    server.use(
      http.put('/api/v1/store-settings', () =>
        HttpResponse.json({ code: 'version_conflict', message: 'x', requestId: 'req_conf_3' }, { status: 409 }),
      ),
    );
    fireEvent.change(company, { target: { value: 'Otro Nombre S.A.S.' } });
    fireEvent.click(screen.getByRole('button', { name: /guardar cambios/i }));

    expect(await screen.findByText(/otra persona modificó la tienda/i)).toBeInTheDocument();
    expect(screen.getByText(/req_conf_3/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /reintentar/i })).toBeInTheDocument();
  });

  it('is read only for roles that cannot edit', async () => {
    currentRole = 'viewer';
    renderPage();
    await screen.findByLabelText(/razón social/i);

    expect(screen.getByText(/puede ver esta pantalla, pero no modificarla/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/razón social/i)).toBeDisabled();
    expect(screen.queryByRole('button', { name: /guardar cambios/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /^publicar tienda$/i })).toBeNull();
  });

  it('shows an error with the request id and retry when the settings cannot be loaded', async () => {
    server.use(
      http.get('/api/v1/store-settings', () =>
        HttpResponse.json({ code: 'server_error', message: 'caído', requestId: 'req_set_8' }, { status: 500 }),
      ),
    );
    renderPage();
    expect(await screen.findByText(/no pudimos cargar la configuración de tu tienda/i)).toBeInTheDocument();
    expect(screen.getByText(/req_set_8/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /reintentar/i })).toBeInTheDocument();
  });

  it('the server rejects publishing when requirements are missing even if the button were forced', async () => {
    const res = await fetch('/api/v1/store-settings/publish', { method: 'POST' });
    expect(res.status).toBe(422);
    const body = (await res.json()) as { code: string; details: { missing: string[] } };
    expect(body.code).toBe('store_not_ready');
    expect(body.details.missing).toEqual(['legal_review']);
    expect(db.storeSettings.status).toBe('draft');
  });
});
