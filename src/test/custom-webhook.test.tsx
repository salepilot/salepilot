import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { db } from '@/mocks/db';
import { ConnectIntegrationDialog } from '@/features/channels/components/ConnectIntegrationDialog';
import { Settings } from '@/features/channels/pages/Settings';
import { ThemeProvider } from '@/shared/theme';
import { ToastProvider } from '@/shared/ui';

let currentRole: 'owner' | 'admin' | 'viewer' = 'owner';

vi.mock('@/shared/session', () => ({
  useSession: () => ({
    user: { id: 'usr_1', email: 'a@b.co', fullName: 'Ana', role: currentRole, tenantId: 'tenant_1' },
    isAuthenticated: true,
    logout: vi.fn(),
  }),
}));

const SECRET = 'secreto-de-firma-largo-1';
const URL_OK = 'https://api.mi-negocio.co/hooks/salepilot';

const renderWithProviders = (ui: React.ReactElement, path = '/channels') => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <ToastProvider>
          <MemoryRouter initialEntries={[path]}>{ui}</MemoryRouter>
        </ToastProvider>
      </ThemeProvider>
    </QueryClientProvider>,
  );
};

/** Primer paso del alta: se elige el tipo de integración antes de ver los proveedores. */
const chooseCategory = (name: RegExp) => {
  fireEvent.click(screen.getByRole('button', { name }));
};

const openWebhookStep = () => {
  chooseCategory(/conexión propia/i);
  fireEvent.click(screen.getByRole('radio', { name: /webhook personalizado/i }));
  // El webhook no sale al proveedor: pasa a su segundo paso con el botón «Continuar».
  fireEvent.click(screen.getByRole('button', { name: /^continuar$/i }));
};

const fillWebhook = (url = URL_OK, secret = SECRET) => {
  fireEvent.change(screen.getByLabelText(/dirección de tu servidor/i), { target: { value: url } });
  fireEvent.change(screen.getByLabelText(/secreto de firma/i), { target: { value: secret } });
};

const seedWebhook = () => {
  db.integrations = [
    ...db.integrations,
    {
      id: 'int_hook',
      provider: 'custom_webhook',
      name: 'Mi ERP',
      status: 'connected',
      lastErrorCode: null,
      lastSyncAt: null,
      endpointUrl: URL_OK,
    },
  ];
};

describe('Feature: webhook propio (dirección y secreto del negocio)', () => {
  beforeEach(() => {
    currentRole = 'owner';
    // El plan gratuito del mock ya tiene el cupo de integraciones lleno: aquí se parte de un plan con cupo.
    db.billingEntitlements = { ...db.billingEntitlements, limits: { ...db.billingEntitlements.limits, connectors: 20 } };
  });

  describe('Alta en dos pasos', () => {
    it('goes to the provider for Shopify without asking for a URL or a secret', async () => {
      const navigateTo = vi.fn();
      renderWithProviders(<ConnectIntegrationDialog isOpen onClose={vi.fn()} navigateTo={navigateTo} />);

      chooseCategory(/tienda en línea/i);
      fireEvent.click(screen.getByRole('button', { name: /continuar con el proveedor/i }));

      await waitFor(() => expect(navigateTo).toHaveBeenCalledTimes(1));
      expect(screen.queryByLabelText(/secreto de firma/i)).toBeNull();
    });

    it('shows the address and secret step after choosing the custom webhook, and lets the user go back', async () => {
      renderWithProviders(<ConnectIntegrationDialog isOpen onClose={vi.fn()} navigateTo={vi.fn()} />);
      openWebhookStep();

      expect(await screen.findByLabelText(/dirección de tu servidor/i)).toBeInTheDocument();
      expect(screen.queryByRole('radio', { name: /shopify/i })).toBeNull();

      fireEvent.click(screen.getByRole('button', { name: /volver/i }));
      expect(await screen.findByRole('radio', { name: /webhook personalizado/i })).toBeInTheDocument();
    });

    it('asks for the secret as a password field without autocomplete', async () => {
      renderWithProviders(<ConnectIntegrationDialog isOpen onClose={vi.fn()} navigateTo={vi.fn()} />);
      openWebhookStep();

      const secret = await screen.findByLabelText(/secreto de firma/i);
      expect(secret).toHaveAttribute('type', 'password');
      expect(secret).toHaveAttribute('autocomplete', 'off');
    });

    it('validates https and the minimum secret length before sending anything', async () => {
      const before = db.integrations.length;
      renderWithProviders(<ConnectIntegrationDialog isOpen onClose={vi.fn()} navigateTo={vi.fn()} />);
      openWebhookStep();
      await screen.findByLabelText(/dirección de tu servidor/i);

      fillWebhook('http://api.mi-negocio.co/hook', 'corto');
      fireEvent.click(screen.getByRole('button', { name: /crear webhook/i }));

      expect(await screen.findByText(/empiece por https/i)).toBeInTheDocument();
      expect(screen.getByText(/al menos 16 caracteres/i)).toBeInTheDocument();
      expect(db.integrations).toHaveLength(before);
    });

    it('creates the webhook, keeps only the address and closes the dialog', async () => {
      const onClose = vi.fn();
      renderWithProviders(<ConnectIntegrationDialog isOpen onClose={onClose} navigateTo={vi.fn()} />);
      openWebhookStep();
      await screen.findByLabelText(/dirección de tu servidor/i);

      fillWebhook();
      fireEvent.click(screen.getByRole('button', { name: /crear webhook/i }));

      await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
      const created = db.integrations.find((integration) => integration.provider === 'custom_webhook');
      expect(created).toMatchObject({ name: 'Webhook personalizado', status: 'connected', endpointUrl: URL_OK });
      expect(JSON.stringify(db.integrations)).not.toContain(SECRET);
    });

    it('rejects local and private-network addresses with a clear message and keeps what was typed', async () => {
      const before = db.integrations.length;
      renderWithProviders(<ConnectIntegrationDialog isOpen onClose={vi.fn()} navigateTo={vi.fn()} />);
      openWebhookStep();
      await screen.findByLabelText(/dirección de tu servidor/i);

      fillWebhook('https://192.168.1.10/hook');
      fireEvent.click(screen.getByRole('button', { name: /crear webhook/i }));

      expect(await screen.findByText(/no aceptamos esa dirección/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/dirección de tu servidor/i)).toHaveValue('https://192.168.1.10/hook');
      expect(db.integrations).toHaveLength(before);
    });

    it('shows the plan message when the connectors quota is exhausted', async () => {
      db.billingEntitlements = {
        ...db.billingEntitlements,
        limits: { ...db.billingEntitlements.limits, connectors: db.integrations.length },
      };
      renderWithProviders(<ConnectIntegrationDialog isOpen onClose={vi.fn()} navigateTo={vi.fn()} />);
      openWebhookStep();
      await screen.findByLabelText(/dirección de tu servidor/i);

      fillWebhook();
      fireEvent.click(screen.getByRole('button', { name: /crear webhook/i }));

      expect(await screen.findByText(/tu plan no incluye más integraciones/i)).toBeInTheDocument();
    });

    it('shows the plan message when the plan does not include the custom webhook', async () => {
      db.billingEntitlements = {
        ...db.billingEntitlements,
        features: { ...db.billingEntitlements.features, 'connectors.custom_webhook': false },
      };
      renderWithProviders(<ConnectIntegrationDialog isOpen onClose={vi.fn()} navigateTo={vi.fn()} />);
      openWebhookStep();
      await screen.findByLabelText(/dirección de tu servidor/i);

      fillWebhook();
      fireEvent.click(screen.getByRole('button', { name: /crear webhook/i }));

      expect(await screen.findByText(/tu plan no incluye más integraciones o el webhook propio/i)).toBeInTheDocument();
    });

    it('never leaves the secret in the browser storage or in the address bar', async () => {
      renderWithProviders(<ConnectIntegrationDialog isOpen onClose={vi.fn()} navigateTo={vi.fn()} />);
      openWebhookStep();
      await screen.findByLabelText(/dirección de tu servidor/i);

      fillWebhook();
      fireEvent.click(screen.getByRole('button', { name: /crear webhook/i }));
      await waitFor(() => expect(db.integrations.some((integration) => integration.provider === 'custom_webhook')).toBe(true));

      const stored = JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage });
      expect(stored).not.toContain(SECRET);
      expect(window.location.href).not.toContain(SECRET);
    });
  });

  describe('Edición y rotación del secreto', () => {
    it('shows the address on the card and never a secret', async () => {
      seedWebhook();
      renderWithProviders(<Settings />, '/channels?tab=integrations');

      expect(await screen.findByText('Mi ERP')).toBeInTheDocument();
      expect(screen.getByText(URL_OK)).toBeInTheDocument();
      expect(document.body.textContent).not.toMatch(/secreto-de-firma/i);
    });

    it('opens the editor with the current address and an empty secret', async () => {
      seedWebhook();
      renderWithProviders(<Settings />, '/channels?tab=integrations');

      fireEvent.click(await screen.findByRole('button', { name: /editar webhook mi erp/i }));
      const dialog = await screen.findByRole('dialog');

      expect(within(dialog).getByLabelText(/dirección de tu servidor/i)).toHaveValue(URL_OK);
      expect(within(dialog).getByLabelText(/secreto de firma/i)).toHaveValue('');
    });

    it('requires a new secret to save and then updates the address', async () => {
      seedWebhook();
      renderWithProviders(<Settings />, '/channels?tab=integrations');
      fireEvent.click(await screen.findByRole('button', { name: /editar webhook mi erp/i }));
      const dialog = await screen.findByRole('dialog');

      fireEvent.change(within(dialog).getByLabelText(/dirección de tu servidor/i), { target: { value: 'https://erp.mi-negocio.co/nuevo' } });
      fireEvent.click(within(dialog).getByRole('button', { name: /guardar webhook/i }));
      expect(await within(dialog).findByText(/al menos 16 caracteres/i)).toBeInTheDocument();
      expect(db.integrations.find((integration) => integration.id === 'int_hook')?.endpointUrl).toBe(URL_OK);

      fireEvent.change(within(dialog).getByLabelText(/secreto de firma/i), { target: { value: 'otro-secreto-largo-22' } });
      fireEvent.click(within(dialog).getByRole('button', { name: /guardar webhook/i }));

      await waitFor(() => expect(db.integrations.find((integration) => integration.id === 'int_hook')?.endpointUrl).toBe('https://erp.mi-negocio.co/nuevo'));
      expect(JSON.stringify(db.integrations)).not.toContain('otro-secreto-largo-22');
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    });

    it('discards what was typed when the editor is cancelled', async () => {
      seedWebhook();
      renderWithProviders(<Settings />, '/channels?tab=integrations');
      fireEvent.click(await screen.findByRole('button', { name: /editar webhook mi erp/i }));
      let dialog = await screen.findByRole('dialog');
      fireEvent.change(within(dialog).getByLabelText(/secreto de firma/i), { target: { value: SECRET } });
      fireEvent.click(within(dialog).getByRole('button', { name: /cancelar/i }));
      await waitFor(() => expect(screen.queryByLabelText(/secreto de firma/i)).toBeNull());

      fireEvent.click(screen.getByRole('button', { name: /editar webhook mi erp/i }));
      dialog = await screen.findByRole('dialog');
      expect(within(dialog).getByLabelText(/secreto de firma/i)).toHaveValue('');
    });

    it('does not offer the editor on other providers', async () => {
      renderWithProviders(<Settings />, '/channels?tab=integrations');
      await screen.findByText('Tienda Shopify');
      expect(screen.queryByRole('button', { name: /editar webhook/i })).toBeNull();
    });

    it('offers the editor to an admin but not to a viewer', async () => {
      seedWebhook();
      currentRole = 'admin';
      const { unmount } = renderWithProviders(<Settings />, '/channels?tab=integrations');
      expect(await screen.findByRole('button', { name: /editar webhook mi erp/i })).toBeInTheDocument();
      unmount();

      currentRole = 'viewer';
      renderWithProviders(<Settings />, '/channels?tab=integrations');
      await screen.findByText('Mi ERP');
      expect(screen.queryByRole('button', { name: /editar webhook/i })).toBeNull();
    });
  });
});
