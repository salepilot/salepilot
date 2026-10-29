import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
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

const brandingHeading = () => screen.findByRole('heading', { name: /branding y apariencia/i });
const primaryInput = () => screen.getByLabelText(/^color principal/i);
const accentInput = () => screen.getByLabelText(/^color de acento/i);
const themeScope = () => document.querySelector<HTMLElement>('[data-store-theme]');
const saveBranding = () => fireEvent.click(screen.getByRole('button', { name: /guardar apariencia/i }));

describe('Feature: Branding y apariencia de la tienda', () => {
  beforeEach(() => {
    currentRole = 'owner';
  });

  it('loads the design tokens from the API and shows them in the form', async () => {
    renderPage();
    await brandingHeading();

    expect(await screen.findByLabelText(/^color principal/i)).toHaveValue('#4F46E5');
    expect(accentInput()).toHaveValue('#4338CA');
    expect(screen.getByLabelText(/^tipografía$/i)).toHaveValue('system');
    expect(screen.getByLabelText(/^url del logo/i)).toHaveValue('');
    expect(screen.getByText(/así se verá tu tienda/i)).toBeInTheDocument();
  });

  it('previews the changes in real time inside an isolated theme scope', async () => {
    renderPage();
    await brandingHeading();

    fireEvent.change(primaryInput(), { target: { value: '#FF0000' } });
    fireEvent.change(accentInput(), { target: { value: '#00AA00' } });

    await waitFor(() => {
      expect(themeScope()?.style.getPropertyValue('--primary-color')).toBe('#FF0000');
      expect(themeScope()?.style.getPropertyValue('--secondary-color')).toBe('#00AA00');
    });
    expect(db.storeBranding.primaryColor).toBe('#4F46E5');
  });

  it('saves with PUT and the public store configuration reflects the new identity', async () => {
    renderPage();
    await brandingHeading();

    fireEvent.change(primaryInput(), { target: { value: '#10B981' } });
    fireEvent.change(accentInput(), { target: { value: '#047857' } });
    fireEvent.change(screen.getByLabelText(/^tipografía$/i), { target: { value: 'poppins' } });
    fireEvent.change(screen.getByLabelText(/^url del logo/i), {
      target: { value: 'https://cdn.ejemplo.co/logos/jugueteria.png' },
    });
    saveBranding();

    expect(await screen.findByText(/apariencia guardada/i)).toBeInTheDocument();
    expect(db.storeBranding.primaryColor).toBe('#10B981');
    expect(db.storeBranding.accentColor).toBe('#047857');
    expect(db.storeBranding.typography).toBe('poppins');
    expect(db.storeBranding.logoUrl).toBe('https://cdn.ejemplo.co/logos/jugueteria.png');
    expect(db.storeBranding.version).toBe(2);

    const res = await fetch('/api/v1/store/config', { headers: { 'x-forwarded-host': 'la-jugueteria.localhost' } });
    const config = (await res.json()) as {
      logoUrl: string;
      allowedThemeTokens: { primaryColor: string; accentColor: string; typography: string };
    };
    expect(config.allowedThemeTokens).toEqual({
      primaryColor: '#10B981',
      accentColor: '#047857',
      typography: 'poppins',
    });
    expect(config.logoUrl).toBe('https://cdn.ejemplo.co/logos/jugueteria.png');
  });

  it('rejects an invalid hexadecimal color before sending anything', async () => {
    renderPage();
    await brandingHeading();

    fireEvent.change(primaryInput(), { target: { value: 'azul' } });
    saveBranding();

    expect(await screen.findByText(/escribe un color hexadecimal válido/i)).toBeInTheDocument();
    expect(db.storeBranding.version).toBe(1);
  });

  it('explains a version conflict and offers to reload', async () => {
    renderPage();
    await brandingHeading();

    server.use(
      http.put('/api/v1/stores/:storeId/branding', () =>
        HttpResponse.json({ code: 'version_conflict', message: 'x', requestId: 'req_brand_409' }, { status: 409 }),
      ),
    );
    fireEvent.change(primaryInput(), { target: { value: '#123456' } });
    saveBranding();

    expect(await screen.findByText(/otra persona modificó la apariencia/i)).toBeInTheDocument();
    expect(screen.getByText(/req_brand_409/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /reintentar/i })).toBeInTheDocument();
    expect(db.storeBranding.primaryColor).toBe('#4F46E5');
  });

  it('is read only for roles that cannot edit', async () => {
    currentRole = 'viewer';
    renderPage();
    await brandingHeading();

    expect(primaryInput()).toBeDisabled();
    expect(screen.getByLabelText(/elegir el color principal/i)).toBeDisabled();
    expect(screen.queryByRole('button', { name: /guardar apariencia/i })).toBeNull();
  });

  it('shows an error with the request id and retry when the branding cannot be loaded', async () => {
    server.use(
      http.get('/api/v1/stores/:storeId/branding', () =>
        HttpResponse.json({ code: 'server_error', message: 'caído', requestId: 'req_brand_500' }, { status: 500 }),
      ),
    );
    renderPage();

    expect(await screen.findByText(/no pudimos cargar la apariencia de tu tienda/i)).toBeInTheDocument();
    expect(screen.getByText(/req_brand_500/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /reintentar/i })).toBeInTheDocument();
  });
});
