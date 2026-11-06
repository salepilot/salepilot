import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { db } from '@/mocks/db';
import { StoreSettingsPage } from '@/features/store-settings';
import { TestDataRouter } from './TestDataRouter';

type Role = 'owner' | 'admin' | 'viewer';
let currentRole: Role = 'owner';
const redirect = vi.hoisted(() => ({ calls: [] as string[] }));

vi.mock('@/shared/session', () => ({
  useSession: () => ({
    user: { id: 'usr_1', email: 'a@b.co', fullName: 'Ana', role: currentRole, tenantId: 'tenant_1' },
    isAuthenticated: true,
  }),
}));

vi.mock('@/shared/navigation', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/shared/navigation')>();
  return { ...actual, redirectToProvider: (url: string) => void redirect.calls.push(url) };
});

const renderPage = (entry = '/?tab=payments') => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <TestDataRouter initialEntries={[entry]}>
        <StoreSettingsPage />
      </TestDataRouter>
    </QueryClientProvider>,
  );
};

const providerCard = async (name: string) => screen.findByRole('group', { name });

const VALID_KEYS = {
  publicKey: 'pub_test_abc123',
  privateKey: 'prv_test_abc123',
  eventsSecret: 'eventos-secreto-1',
  integritySecret: 'integridad-secreta-1',
};

/** Línea base sin pasarelas conectadas para los flujos de conexión y validación de credenciales. */
const resetPayments = () => {
  db.storePayments = {
    providers: [
      { provider: 'wompi', status: 'not_connected', mode: null, keyHint: null, lastVerifiedAt: null },
      { provider: 'mercadopago', status: 'not_connected', mode: null, keyHint: null, lastVerifiedAt: null },
    ],
    manualMethods: {
      bankTransfer: { isEnabled: false, bankName: '', accountNumber: '', holderName: '', instructions: '' },
      cashOnDelivery: { isEnabled: true, instructions: '' },
    },
  };
};

const fillWompi = (values: Partial<typeof VALID_KEYS> = {}) => {
  const data = { ...VALID_KEYS, ...values };
  fireEvent.change(screen.getByLabelText(/llave pública/i), { target: { value: data.publicKey } });
  fireEvent.change(screen.getByLabelText(/llave privada/i), { target: { value: data.privateKey } });
  fireEvent.change(screen.getByLabelText(/secreto de eventos/i), { target: { value: data.eventsSecret } });
  fireEvent.change(screen.getByLabelText(/secreto de integridad/i), { target: { value: data.integritySecret } });
};

const connectWompi = async () => {
  const card = await providerCard('Wompi');
  fireEvent.click(within(card).getByRole('button', { name: /^conectar$/i }));
  const dialog = await screen.findByRole('dialog');
  fillWompi();
  fireEvent.click(within(dialog).getByRole('button', { name: /conectar y verificar/i }));
  await waitFor(() => expect(within(screen.getByRole('group', { name: 'Wompi' })).getByText(/^conectada$/i)).toBeInTheDocument());
};

describe('Feature: Mi tienda → Pagos (credenciales por negocio)', () => {
  beforeEach(() => {
    currentRole = 'owner';
    redirect.calls = [];
  });

  describe('Estado inicial y permisos', () => {
    it('shows both gateways connected, the events URL and the manual methods active', async () => {
      renderPage();

      const wompi = await providerCard('Wompi');
      const mercadoPago = await providerCard('Mercado Pago');
      expect(within(wompi).getByText(/conectad[ao]/i)).toBeInTheDocument();
      expect(within(mercadoPago).getByText(/conectad[ao]/i)).toBeInTheDocument();
      expect(screen.getByText('https://api.salepilot.co/webhooks/pagos/tnt_mock')).toBeInTheDocument();
      const manual = await screen.findByRole('group', { name: /métodos manuales/i });
      expect(within(manual).getByRole('switch', { name: /transferencia bancaria/i })).toBeChecked();
      expect(within(manual).getByRole('switch', { name: /pago contra entrega/i })).toBeChecked();
    });

    it('lets only the owner manage gateways; an admin sees the reason instead of the buttons', async () => {
      currentRole = 'admin';
      renderPage();

      const wompi = await providerCard('Wompi');
      expect(within(wompi).queryByRole('button', { name: /conectar/i })).toBeNull();
      expect(within(wompi).getByText(/solo la persona propietaria/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /guardar métodos/i })).toBeInTheDocument();
    });

    it('makes the manual methods read-only for a viewer', async () => {
      currentRole = 'viewer';
      renderPage();

      const manual = await screen.findByRole('group', { name: /métodos manuales/i });
      expect(within(manual).getByRole('switch', { name: /transferencia bancaria/i })).toBeDisabled();
      expect(within(manual).queryByRole('button', { name: /guardar métodos/i })).toBeNull();
    });

    it('shows an error with retry when the payments cannot be loaded', async () => {
      const { http, HttpResponse } = await import('msw');
      const { server } = await import('@/mocks/server');
      server.use(http.get('/api/v1/store-settings/payments', () => HttpResponse.json({ code: 'server_error', message: 'x', requestId: 'req_pay_1' }, { status: 500 })));
      renderPage();

      expect(await screen.findByText(/no pudimos cargar los pagos/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /reintentar/i })).toBeInTheDocument();
    });
  });

  describe('Wompi: llaves de solo escritura', () => {
    beforeEach(() => resetPayments());

    it('asks for the four keys as password fields and validates them before sending', async () => {
      renderPage();
      const card = await providerCard('Wompi');
      fireEvent.click(within(card).getByRole('button', { name: /^conectar$/i }));

      const dialog = await screen.findByRole('dialog');
      for (const label of [/llave pública/i, /llave privada/i, /secreto de eventos/i, /secreto de integridad/i]) {
        const field = within(dialog).getByLabelText(label);
        expect(field).toHaveAttribute('type', 'password');
        expect(field).toHaveAttribute('autocomplete', 'off');
      }

      fireEvent.click(within(dialog).getByRole('button', { name: /conectar y verificar/i }));
      expect(await within(dialog).findAllByText(/ingresa la llave completa/i)).toHaveLength(4);
      expect(db.storePayments.providers.find((p) => p.provider === 'wompi')?.status).toBe('not_connected');
    });

    it('shows the server rejection and keeps the gateway disconnected when the keys are invalid', async () => {
      renderPage();
      const card = await providerCard('Wompi');
      fireEvent.click(within(card).getByRole('button', { name: /^conectar$/i }));
      const dialog = await screen.findByRole('dialog');

      fillWompi({ publicKey: 'clave-sin-prefijo-valido' });
      fireEvent.click(within(dialog).getByRole('button', { name: /conectar y verificar/i }));

      expect(await within(dialog).findByText(/wompi no aceptó las credenciales/i)).toBeInTheDocument();
      expect(db.storePayments.providers.find((p) => p.provider === 'wompi')?.status).toBe('not_connected');
    });

    it('connects with valid keys, shows only the masked hint and never renders the secrets', async () => {
      renderPage();
      await connectWompi();

      const card = screen.getByRole('group', { name: 'Wompi' });
      expect(within(card).getByText('…c123')).toBeInTheDocument();
      expect(within(card).getByText(/pruebas/i)).toBeInTheDocument();
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(document.body.textContent).not.toContain(VALID_KEYS.privateKey);
      expect(document.body.textContent).not.toContain(VALID_KEYS.eventsSecret);
      expect(document.body.textContent).not.toContain(VALID_KEYS.integritySecret);
      expect(JSON.stringify(db.storePayments)).not.toContain(VALID_KEYS.privateKey);
    });

    it('discards what was typed when the dialog is closed and opened again', async () => {
      renderPage();
      const card = await providerCard('Wompi');
      fireEvent.click(within(card).getByRole('button', { name: /^conectar$/i }));
      let dialog = await screen.findByRole('dialog');
      fillWompi();
      fireEvent.click(within(dialog).getByRole('button', { name: /cancelar/i }));
      await waitFor(() => expect(screen.queryByLabelText(/llave privada/i)).toBeNull());

      fireEvent.click(within(await providerCard('Wompi')).getByRole('button', { name: /^conectar$/i }));
      dialog = await screen.findByRole('dialog');
      expect(within(dialog).getByLabelText(/llave privada/i)).toHaveValue('');
    });

    it('does not store the keys in the browser storage or in the URL', async () => {
      renderPage();
      await connectWompi();

      const stored = JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage });
      expect(stored).not.toContain(VALID_KEYS.privateKey);
      expect(stored).not.toContain(VALID_KEYS.publicKey);
      expect(window.location.href).not.toContain(VALID_KEYS.privateKey);
    });
  });

  describe('Verificar y desconectar', () => {
    beforeEach(() => resetPayments());

    it('verifies a connected gateway and refreshes its last verification', async () => {
      renderPage();
      await connectWompi();
      const before = db.storePayments.providers.find((p) => p.provider === 'wompi')?.lastVerifiedAt;

      await new Promise((resolve) => setTimeout(resolve, 5));
      fireEvent.click(screen.getByRole('button', { name: /verificar wompi/i }));

      await waitFor(() => expect(db.storePayments.providers.find((p) => p.provider === 'wompi')?.lastVerifiedAt).not.toBe(before));
    });

    it('asks for confirmation before disconnecting and does nothing if cancelled', async () => {
      renderPage();
      await connectWompi();

      fireEvent.click(screen.getByRole('button', { name: /desconectar wompi/i }));
      const dialog = await screen.findByRole('dialog');
      expect(within(dialog).getByText(/¿desconectar wompi\?/i)).toBeInTheDocument();
      fireEvent.click(within(dialog).getByRole('button', { name: /cancelar/i }));

      expect(db.storePayments.providers.find((p) => p.provider === 'wompi')?.status).toBe('connected');
    });

    it('disconnects after confirming and deletes the saved credentials', async () => {
      renderPage();
      await connectWompi();

      fireEvent.click(screen.getByRole('button', { name: /desconectar wompi/i }));
      const dialog = await screen.findByRole('dialog');
      fireEvent.click(within(dialog).getByRole('button', { name: /^desconectar$/i }));

      await waitFor(() => expect(within(screen.getByRole('group', { name: 'Wompi' })).getByText(/sin conectar/i)).toBeInTheDocument());
      expect(db.storePayments.providers.find((p) => p.provider === 'wompi')).toMatchObject({ status: 'not_connected', keyHint: null, mode: null });
    });

    it('returns a published store to draft when its only payment method is disconnected', async () => {
      resetPayments();
      db.storePayments = {
        providers: db.storePayments.providers.map((p) => (p.provider === 'wompi' ? { ...p, status: 'connected', mode: 'test', keyHint: '…c123' } : p)),
        manualMethods: { ...db.storePayments.manualMethods, cashOnDelivery: { isEnabled: false, instructions: '' } },
      };
      db.storeSettings = { ...db.storeSettings, status: 'published', legalReviewedDate: '2026-10-20', legalData: { ...db.storeSettings.legalData, rutFileName: 'rut.pdf', rutFileUrl: 'https://cdn.ejemplo.co/rut/rut.pdf' } };
      renderPage();

      fireEvent.click(await screen.findByRole('button', { name: /desconectar wompi/i }));
      fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: /^desconectar$/i }));

      await waitFor(() => expect(db.storeSettings.status).toBe('draft'));
    });
  });

  describe('Mercado Pago (OAuth)', () => {
    beforeEach(() => resetPayments());

    it('asks the server for the authorization URL and redirects to it without handling secrets', async () => {
      renderPage();
      const card = await providerCard('Mercado Pago');
      fireEvent.click(within(card).getByRole('button', { name: /^conectar$/i }));

      await waitFor(() => expect(redirect.calls).toHaveLength(1));
      expect(redirect.calls[0]).toMatch(/\/store-settings\?tab=payments&connected=mercadopago$/);
    });

    it('shows the result when the server returns to the screen', async () => {
      renderPage('/?tab=payments&connected=mercadopago');
      expect(await screen.findByText(/cuenta conectada/i)).toBeInTheDocument();
    });

    it('shows a friendly error when the authorization failed', async () => {
      renderPage('/?tab=payments&error=access_denied');
      expect(await screen.findByText(/no pudimos conectar la cuenta/i)).toBeInTheDocument();
    });
  });

  describe('Dirección de eventos', () => {
    it('copies the events URL and announces it', async () => {
      const writeText = vi.fn().mockResolvedValue(undefined);
      Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
      renderPage();

      fireEvent.click(await screen.findByRole('button', { name: /copiar dirección de eventos/i }));

      await waitFor(() => expect(writeText).toHaveBeenCalledWith('https://api.salepilot.co/webhooks/pagos/tnt_mock'));
      expect(await screen.findByText(/dirección copiada/i)).toBeInTheDocument();
    });
  });

  describe('Métodos manuales', () => {
    beforeEach(() => resetPayments());

    it('requires bank, account and holder when the transfer is enabled', async () => {
      renderPage();
      const manual = await screen.findByRole('group', { name: /métodos manuales/i });

      fireEvent.click(within(manual).getByRole('switch', { name: /transferencia bancaria/i }));
      fireEvent.click(within(manual).getByRole('button', { name: /guardar métodos/i }));

      expect(await within(manual).findAllByText(/obligatorio para ofrecer la transferencia/i)).toHaveLength(3);
      expect(db.storePayments.manualMethods.bankTransfer.isEnabled).toBe(false);
    });

    it('saves the transfer data and confirms it', async () => {
      renderPage();
      const manual = await screen.findByRole('group', { name: /métodos manuales/i });

      fireEvent.click(within(manual).getByRole('switch', { name: /transferencia bancaria/i }));
      fireEvent.change(within(manual).getByLabelText(/^banco/i), { target: { value: 'Bancolombia' } });
      fireEvent.change(within(manual).getByLabelText(/número de cuenta/i), { target: { value: '123456789' } });
      fireEvent.change(within(manual).getByLabelText(/titular/i), { target: { value: 'Moda y Estilo S.A.S.' } });
      fireEvent.click(within(manual).getByRole('button', { name: /guardar métodos/i }));

      expect(await within(manual).findByText(/métodos de pago guardados/i)).toBeInTheDocument();
      expect(db.storePayments.manualMethods.bankTransfer).toMatchObject({ isEnabled: true, bankName: 'Bancolombia', accountNumber: '123456789' });
    });

    it('keeps the save button disabled until something changes', async () => {
      renderPage();
      const manual = await screen.findByRole('group', { name: /métodos manuales/i });
      expect(within(manual).getByRole('button', { name: /guardar métodos/i })).toBeDisabled();
    });
  });

  describe('Requisito «método de pago» de la publicación', () => {
    it('links the pending requirement to the Payments tab', async () => {
      resetPayments();
      db.storePayments = {
        ...db.storePayments,
        manualMethods: { ...db.storePayments.manualMethods, cashOnDelivery: { isEnabled: false, instructions: '' } },
      };
      renderPage('/');

      const list = await screen.findByRole('list');
      expect(within(list).getByRole('link', { name: /al menos 1 método de pago/i })).toHaveAttribute('href', '/store-settings?tab=payments');
    });

    it('is met by a connected gateway', async () => {
      resetPayments();
      db.storePayments = {
        providers: db.storePayments.providers.map((p) => (p.provider === 'wompi' ? { ...p, status: 'connected', mode: 'test', keyHint: '…c123' } : p)),
        manualMethods: { ...db.storePayments.manualMethods, cashOnDelivery: { isEnabled: false, instructions: '' } },
      };
      renderPage('/');

      // Lo cumplido vive en la fila plegable «Requisitos cumplidos» (cerrada, pero en el DOM).
      expect(await screen.findByRole('button', { name: /requisitos cumplidos/i })).toBeInTheDocument();
      expect(screen.getByText(/al menos 1 método de pago/i).closest('li')).toHaveTextContent(/cumplido/i);
    });

    it('does not count a gateway with invalid credentials', async () => {
      resetPayments();
      db.storePayments = {
        providers: db.storePayments.providers.map((p) => (p.provider === 'wompi' ? { ...p, status: 'invalid_credentials', mode: 'test', keyHint: '…c123' } : p)),
        manualMethods: { ...db.storePayments.manualMethods, cashOnDelivery: { isEnabled: false, instructions: '' } },
      };
      renderPage('/');

      const list = await screen.findByRole('list');
      expect(within(list).getByText(/al menos 1 método de pago/i).closest('li')).toHaveTextContent(/pendiente/i);
    });
  });
});
