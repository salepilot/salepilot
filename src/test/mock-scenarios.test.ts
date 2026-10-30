import { beforeEach, describe, expect, it } from 'vitest';
import { apiClient } from '@/shared/api';
import { db } from '@/mocks/db';
import { resetDevState, updateDevState } from '@/mocks/devState';
import { matchesOverride } from '@/mocks/scenarios';

describe('Middleware de escenarios del mock', () => {
  beforeEach(() => {
    db.reset();
    resetDevState();
  });

  it('sin escenario deja pasar al handler del endpoint', async () => {
    const { data } = await apiClient.GET('/conversations');
    expect(data?.items.length).toBeGreaterThan(0);
  });

  it('un override «unauthorized» responde 401 con el código de sesión vencida', async () => {
    updateDevState({ overrides: [{ method: '*', path: '/conversations', kind: 'unauthorized' }] });
    await expect(apiClient.GET('/conversations')).rejects.toMatchObject({ status: 401, code: 'unauthenticated' });
  });

  it('forbidden responde 403 en cualquier endpoint', async () => {
    updateDevState({ forbidden: true });
    await expect(apiClient.GET('/conversations')).rejects.toMatchObject({ status: 403, code: 'forbidden' });
  });

  it('offline falla como error de red', async () => {
    updateDevState({ offline: true });
    await expect(apiClient.GET('/conversations')).rejects.toBeDefined();
  });

  it('override vacío devuelve lista vacía solo en el endpoint indicado', async () => {
    updateDevState({ overrides: [{ method: 'GET', path: '/conversations', kind: 'empty' }] });
    const { data } = await apiClient.GET('/conversations');
    expect(data?.items).toEqual([]);
    const contacts = await apiClient.GET('/contacts');
    expect(contacts.data?.items.length).toBeGreaterThan(0);
  });

  it('override de error usa el estado y trae requestId', async () => {
    updateDevState({ overrides: [{ method: 'GET', path: '/contacts', kind: 'server_error', status: 503 }] });
    await expect(apiClient.GET('/contacts')).rejects.toMatchObject({ status: 503, requestId: 'req_500' });
  });

  it('matchesOverride soporta :param, * y método comodín', () => {
    expect(matchesOverride({ method: '*', path: '/orders/:id', kind: 'empty' }, 'PATCH', '/orders/ord_1')).toBe(true);
    expect(matchesOverride({ method: 'GET', path: '/products/*', kind: 'empty' }, 'GET', '/products/a/b')).toBe(true);
    expect(matchesOverride({ method: 'GET', path: '/orders', kind: 'empty' }, 'POST', '/orders')).toBe(false);
    expect(matchesOverride({ method: 'GET', path: '/orders', kind: 'empty' }, 'GET', '/orders/1')).toBe(false);
  });
});
