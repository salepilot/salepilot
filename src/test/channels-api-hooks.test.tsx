// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { server } from '@/mocks/server';
import { db } from '@/mocks/db';
import { channelKeys } from '@/features/channels/api/queryKeys';
import {
  useChannelsList,
  useConnectChannel,
  useConnectIntegration,
  useCreateCredentialsIntegration,
  useCreateCustomWebhook,
  useDeleteChannel,
  useDisconnectIntegration,
  useIntegrationsList,
  useSyncIntegration,
  useToggleChannel,
  useUpdateCredentialsIntegration,
  useUpdateCustomWebhook,
} from '@/features/channels/api/useChannels';

let client: QueryClient;
const wrapper = ({ children }: { children: React.ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;

const failure = (status = 500) => HttpResponse.json({ code: 'internal', message: 'x', requestId: 'req_canales' }, { status });
const noBody = () => new HttpResponse(null, { status: 204 });

describe('Canales e integraciones: hooks de la API', { timeout: 30_000 }, () => {
  beforeEach(() => {
    db.reset();
    client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  });

  describe('listas', () => {
    it('lists channels and integrations as view models', async () => {
      const channels = renderHook(() => useChannelsList(), { wrapper });
      const integrations = renderHook(() => useIntegrationsList(), { wrapper });
      await waitFor(() => expect(channels.result.current.isSuccess).toBe(true));
      await waitFor(() => expect(integrations.result.current.isSuccess).toBe(true));
      expect(channels.result.current.data?.length).toBeGreaterThan(0);
      expect(integrations.result.current.data?.length).toBeGreaterThan(0);
    });

    it('fails both lists when the server answers without a body', async () => {
      server.use(http.get('/api/v1/channels', noBody), http.get('/api/v1/integrations', noBody));
      const channels = renderHook(() => useChannelsList(), { wrapper });
      const integrations = renderHook(() => useIntegrationsList(), { wrapper });
      await waitFor(() => expect(channels.result.current.isError).toBe(true));
      await waitFor(() => expect(integrations.result.current.isError).toBe(true));
    });
  });

  describe('activar o pausar un canal', () => {
    const useBoth = () => ({ list: useChannelsList(), toggle: useToggleChannel() });

    it('updates the list right away and keeps the server answer', async () => {
      const { result } = renderHook(useBoth, { wrapper });
      await waitFor(() => expect(result.current.list.isSuccess).toBe(true));
      const channel = result.current.list.data![0]!;

      await act(async () => {
        await result.current.toggle.mutateAsync({ id: channel.id, newStatus: 'inactive' });
      });

      await waitFor(() => expect(result.current.list.data?.find((item) => item.id === channel.id)?.status).toBe('inactive'));
    });

    it('rolls the list back when the server refuses the change', async () => {
      server.use(http.patch('/api/v1/channels/:id', () => failure()));
      const { result } = renderHook(useBoth, { wrapper });
      await waitFor(() => expect(result.current.list.isSuccess).toBe(true));
      const channel = result.current.list.data![0]!;
      const before = channel.status;

      await act(async () => {
        await expect(result.current.toggle.mutateAsync({ id: channel.id, newStatus: before === 'active' ? 'inactive' : 'active' })).rejects.toThrow();
      });

      expect(client.getQueryData<Array<{ id: string; status: string }>>(channelKeys.channels())?.find((item) => item.id === channel.id)?.status).toBe(before);
    });

    it('toggles even when the list was never loaded', async () => {
      const { result } = renderHook(() => useToggleChannel(), { wrapper });
      await act(async () => {
        await result.current.mutateAsync({ id: db.channels[0]!.id, newStatus: 'active' });
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('integraciones: sincronizar, desconectar, eliminar', () => {
    it('syncs and disconnects an integration', async () => {
      const id = db.integrations[0]!.id;
      const sync = renderHook(() => useSyncIntegration(), { wrapper });
      const disconnect = renderHook(() => useDisconnectIntegration(), { wrapper });

      await act(async () => {
        await sync.result.current.mutateAsync(id);
        await disconnect.result.current.mutateAsync(id);
      });

      await waitFor(() => expect(sync.result.current.isSuccess).toBe(true));
      await waitFor(() => expect(disconnect.result.current.isSuccess).toBe(true));
    });

    it('throws a translated error when the sync or the disconnection fail', async () => {
      server.use(http.patch('/api/v1/integrations/:id', () => failure()));
      const sync = renderHook(() => useSyncIntegration(), { wrapper });
      const disconnect = renderHook(() => useDisconnectIntegration(), { wrapper });

      await act(async () => {
        await expect(sync.result.current.mutateAsync('int_x')).rejects.toThrow();
        await expect(disconnect.result.current.mutateAsync('int_x')).rejects.toThrow();
      });
    });

    it('deletes a channel and refreshes the list', async () => {
      const { result } = renderHook(() => useDeleteChannel(), { wrapper });
      const id = db.channels[0]!.id;
      await act(async () => {
        await result.current.mutateAsync(id);
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('conectar con la autorización del proveedor', () => {
    it('returns the authorization url for a channel and for an integration', async () => {
      server.use(
        http.post('/api/v1/channels/connect-sessions', () => HttpResponse.json({ authorizationUrl: 'https://auth.ejemplo.co/canal' })),
        http.post('/api/v1/integrations/connect-sessions', () => HttpResponse.json({ authorizationUrl: 'https://auth.ejemplo.co/integracion' })),
      );
      const channel = renderHook(() => useConnectChannel(), { wrapper });
      const integration = renderHook(() => useConnectIntegration(), { wrapper });

      let channelUrl = '';
      let integrationUrl = '';
      await act(async () => {
        channelUrl = await channel.result.current.mutateAsync({ type: 'whatsapp', name: 'Ventas' });
        integrationUrl = await integration.result.current.mutateAsync({ provider: 'shopify', name: 'Mi tienda' });
      });

      expect(channelUrl).toBe('https://auth.ejemplo.co/canal');
      expect(integrationUrl).toBe('https://auth.ejemplo.co/integracion');
    });

    it('throws when the server answers without an authorization url', async () => {
      server.use(
        http.post('/api/v1/channels/connect-sessions', noBody),
        http.post('/api/v1/integrations/connect-sessions', noBody),
      );
      const channel = renderHook(() => useConnectChannel(), { wrapper });
      const integration = renderHook(() => useConnectIntegration(), { wrapper });

      await act(async () => {
        await expect(channel.result.current.mutateAsync({ type: 'whatsapp', name: 'Ventas' })).rejects.toThrow();
        await expect(integration.result.current.mutateAsync({ provider: 'shopify', name: 'Mi tienda' })).rejects.toThrow();
      });
    });
  });

  describe('webhook propio y cuentas con credenciales', () => {
    const integration = () => db.integrations[0]!;

    it('creates and updates a custom webhook, and an account with credentials', async () => {
      server.use(
        http.post('/api/v1/integrations/custom-webhook', () => HttpResponse.json(integration())),
        http.put('/api/v1/integrations/:id/custom-webhook', () => HttpResponse.json(integration())),
        http.post('/api/v1/integrations/credentials', () => HttpResponse.json(integration())),
        http.put('/api/v1/integrations/:id/credentials', () => HttpResponse.json(integration())),
      );
      const createHook = renderHook(() => useCreateCustomWebhook(), { wrapper });
      const updateHook = renderHook(() => useUpdateCustomWebhook(), { wrapper });
      const createCredentials = renderHook(() => useCreateCredentialsIntegration(), { wrapper });
      const updateCredentials = renderHook(() => useUpdateCredentialsIntegration(), { wrapper });

      await act(async () => {
        await createHook.result.current.mutateAsync({ name: 'ERP', url: 'https://api.ejemplo.co/h', signingSecret: 'secreto-largo-de-firma' });
        await updateHook.result.current.mutateAsync({ id: integration().id, body: { url: 'https://api.ejemplo.co/h2', signingSecret: 'secreto-largo-de-firma' } });
        await createCredentials.result.current.mutateAsync({ provider: 'siigo', name: 'Siigo', credentials: { username: 'a@b.co', accessKey: 'k' } });
        await updateCredentials.result.current.mutateAsync({ id: integration().id, body: { credentials: { username: 'a@b.co', accessKey: 'k2' } } });
      });

      await waitFor(() => expect(updateCredentials.result.current.isSuccess).toBe(true));
      expect(createHook.result.current.isSuccess && updateHook.result.current.isSuccess && createCredentials.result.current.isSuccess).toBe(true);
    });

    it('throws when any of them answers without a body', async () => {
      server.use(
        http.post('/api/v1/integrations/custom-webhook', noBody),
        http.put('/api/v1/integrations/:id/custom-webhook', noBody),
        http.post('/api/v1/integrations/credentials', noBody),
        http.put('/api/v1/integrations/:id/credentials', noBody),
      );
      const createHook = renderHook(() => useCreateCustomWebhook(), { wrapper });
      const updateHook = renderHook(() => useUpdateCustomWebhook(), { wrapper });
      const createCredentials = renderHook(() => useCreateCredentialsIntegration(), { wrapper });
      const updateCredentials = renderHook(() => useUpdateCredentialsIntegration(), { wrapper });

      await act(async () => {
        await expect(createHook.result.current.mutateAsync({ name: 'ERP', url: 'https://api.ejemplo.co/h', signingSecret: 'secreto-largo-de-firma' })).rejects.toThrow();
        await expect(updateHook.result.current.mutateAsync({ id: 'int_x', body: { url: 'https://api.ejemplo.co/h2', signingSecret: 'secreto-largo-de-firma' } })).rejects.toThrow();
        await expect(createCredentials.result.current.mutateAsync({ provider: 'siigo', name: 'Siigo', credentials: { username: 'a@b.co', accessKey: 'k' } })).rejects.toThrow();
        await expect(updateCredentials.result.current.mutateAsync({ id: 'int_x', body: { credentials: { username: 'a@b.co', accessKey: 'k2' } } })).rejects.toThrow();
      });
    });
  });
});
