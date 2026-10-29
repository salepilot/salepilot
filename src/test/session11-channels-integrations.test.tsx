// @vitest-environment jsdom
/* eslint-disable */
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as matchers from '@testing-library/jest-dom/matchers';
expect.extend(matchers);

import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient } from '@tanstack/react-query';
import { ChannelCard } from '@/features/channels/components/ChannelCard';
import { SecretField } from '@/features/channels/components/SecretField';
import { ConnectChannelWizard } from '@/features/channels/components/ConnectChannelWizard';
import { IntegrationCard } from '@/features/channels/components/IntegrationCard';
import type { ChannelViewModel, IntegrationViewModel } from '@/features/channels/api/mappers';

const mockChannel: ChannelViewModel = {
  id: 'chan_wa_01',
  type: 'whatsapp',
  name: 'WhatsApp Oficial Ventas',
  status: 'active',
  phoneNumber: '+57 300 234 5678',
  lastSyncAt: new Date('2026-10-22T10:00:00Z'),
};

const mockIntegration: IntegrationViewModel = {
  id: 'integ_shopify_01',
  provider: 'shopify',
  name: 'Tienda Shopify Principal',
  status: 'connected',
  connectedAt: new Date('2026-10-22T08:00:00Z'),
};

describe('Sesión 11 - Canales e Integraciones', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    queryClient = new QueryClient();
    vi.clearAllMocks();
    sessionStorage.clear();
  });

  it('ChannelCard displays masked phone number and status badge', () => {
    render(
      <ChannelCard
        channel={mockChannel}
        onToggleStatus={vi.fn()}
      />
    );

    expect(screen.getByText('WhatsApp Oficial Ventas')).toBeInTheDocument();
    expect(screen.getByText('•••• •••• 5678')).toBeInTheDocument();
    expect(screen.getByText('Conectado')).toBeInTheDocument();
  });

  it('SecretField masks saved credentials and never renders secret text in DOM when saved', () => {
    render(
      <SecretField
        label="Meta App Secret"
        isSaved={true}
        value="super_secret_token_12345"
      />
    );

    expect(screen.getByText('•••••••••••••••• guardado')).toBeInTheDocument();
    expect(screen.queryByText('super_secret_token_12345')).not.toBeInTheDocument();

    const changeBtn = screen.getByRole('button', { name: /Cambiar Secreto/i });
    fireEvent.click(changeBtn);

    expect(screen.getByPlaceholderText(/Ingresa la clave/i)).toBeInTheDocument();
  });

  it('ConnectChannelWizard advances through steps and announces accessible progress', async () => {
    const handleClose = vi.fn();
    const handleSuccess = vi.fn();

    render(
      <ConnectChannelWizard
        isOpen={true}
        onClose={handleClose}
        onSuccess={handleSuccess}
      />
    );

    // Step 1: Progressbar check
    const progressbar = screen.getByRole('progressbar');
    expect(progressbar).toHaveAttribute('aria-valuenow', '1');

    // Click Continue
    const continueBtn = screen.getByRole('button', { name: /Continuar/i });
    fireEvent.click(continueBtn);

    // Step 2: Credentials
    await waitFor(() => {
      expect(progressbar).toHaveAttribute('aria-valuenow', '2');
    });

    const verifyBtn = screen.getByRole('button', { name: /Verificar Canal/i });
    fireEvent.click(verifyBtn);

    // Step 3 & 4
    await waitFor(() => {
      expect(screen.getByText('¡Canal Conectado Exitosamente!')).toBeInTheDocument();
    }, { timeout: 3500 });

    const finishBtn = screen.getByRole('button', { name: /Finalizar Asistente/i });
    fireEvent.click(finishBtn);

    expect(handleSuccess).toHaveBeenCalled();
  });

  it('IntegrationCard triggers sync and opens disconnect confirmation modal', async () => {
    const handleSync = vi.fn().mockResolvedValue(undefined);
    const handleDisconnect = vi.fn().mockResolvedValue(undefined);

    render(
      <IntegrationCard
        integration={mockIntegration}
        onSync={handleSync}
        onDisconnect={handleDisconnect}
      />
    );

    expect(screen.getByText('Tienda Shopify Principal')).toBeInTheDocument();

    // Trigger sync
    const syncBtn = screen.getByRole('button', { name: /Sincronizar Ahora/i });
    fireEvent.click(syncBtn);
    await waitFor(() => {
      expect(handleSync).toHaveBeenCalledWith('integ_shopify_01');
    });

    // Click Disconnect button on card once enabled
    const disconnectBtn = screen.getByRole('button', { name: /Desconectar/i });
    await waitFor(() => expect(disconnectBtn).not.toBeDisabled());
    fireEvent.click(disconnectBtn);

    // Verify modal text
    await waitFor(() => {
      expect(screen.getByRole('dialog')).toBeInTheDocument();
      expect(screen.getByText(/desconectar la integración/i)).toBeInTheDocument();
    });

    // Confirm disconnection inside modal
    const confirmButtons = screen.getAllByRole('button', { name: /Desconectar/i });
    const modalConfirmBtn = confirmButtons[confirmButtons.length - 1]!;
    fireEvent.click(modalConfirmBtn);

    await waitFor(() => {
      expect(handleDisconnect).toHaveBeenCalledWith('integ_shopify_01');
    });
  });
});
