/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { apiClient, apiEvents } from '@/shared/api';
import { db } from '@/mocks/db';
import {
  getDevState,
  updateDevState,
  resetDevState,
  getServerTime,
} from '@/mocks/devState';
import { mockValidator } from '@/mocks/validator';

describe('MSW & Data Layer Global Handling', () => {
  beforeEach(() => {
    db.reset();
    resetDevState();
    vi.clearAllMocks();
  });

  it('5 & 6. Petición exitosa retorna datos esperados de MSW', async () => {
    const { data, error } = await apiClient.GET('/conversations');
    expect(error).toBeUndefined();
    expect(data).toBeDefined();
    expect(data?.items.length).toBeGreaterThan(0);
  });

  it('5. Error 4xx no reintenta y devuelve error 404', async () => {
    try {
      await apiClient.GET('/conversations/{id}', {
        params: { path: { id: 'conv_inexistente' } },
      });
      expect.fail('Debería haber lanzado ApiError');
    } catch (err: any) {
      expect(err.status).toBe(404);
      expect(err.code).toBe('not_found');
    }
  });

  it('5. Manejo de error 5xx y simulación con evento server_error', async () => {
    updateDevState({ simulateError500: true });
    const listener = vi.fn();
    apiEvents.on('server_error', listener);

    try {
      await apiClient.POST('/auth/login', {
        body: { email: 'test@ejemplo.co', password: '123' },
      });
    } catch {
      // Expected ApiError
    }

    expect(listener).toHaveBeenCalledWith(
      expect.objectContaining({
        status: 500,
        message: expect.stringContaining('Error interno'),
      })
    );
    apiEvents.off('server_error', listener);
  });

  it('6. Manejo global de error 429 con evento rate_limited y Retry-After', async () => {
    updateDevState({ simulateError429: true });
    const listener = vi.fn();
    apiEvents.on('rate_limited', listener);

    try {
      await apiClient.POST('/auth/login', {
        body: { email: 'test@ejemplo.co', password: '123' },
      });
    } catch {
      // Expected ApiError
    }

    expect(listener).toHaveBeenCalledWith(
      expect.objectContaining({
        retryAfterSeconds: 30,
      })
    );
    apiEvents.off('rate_limited', listener);
  });

  it('9. Validación de respuestas mock contra el validador OpenAPI', () => {
    const userValidation = mockValidator.validateUser({
      id: 'usr_1',
      email: 'admin@ejemplo.co',
      role: 'owner',
    });
    expect(userValidation.valid).toBe(true);

    const convValidation = mockValidator.validateConversation(db.conversations[0]);
    expect(convValidation.valid).toBe(true);

    const prodValidation = mockValidator.validateProduct(db.products[0]);
    expect(prodValidation.valid).toBe(true);

    const subValidation = mockValidator.validateSubscription({
      ...db.billingSubscription,
      serverTime: getServerTime(),
    });
    expect(subValidation.valid).toBe(true);
  });

  it('12. Simulación de ciclo de vida de cuenta, consumo y reloj del servidor', () => {
    // Probar estados de suscripción
    updateDevState({ subscriptionStatus: 'trial_expired' });
    expect(getDevState().subscriptionStatus).toBe('trial_expired');

    updateDevState({ subscriptionStatus: 'past_due' });
    expect(getDevState().subscriptionStatus).toBe('past_due');

    updateDevState({ subscriptionStatus: 'canceled' });
    expect(getDevState().subscriptionStatus).toBe('canceled');

    // Consumo al 80% y 100%
    updateDevState({ usagePercentage: 80 });
    expect(getDevState().usagePercentage).toBe(80);

    updateDevState({ usagePercentage: 100 });
    expect(getDevState().usagePercentage).toBe(100);

    // Reloj simulado del servidor difiere del navegador
    const serverTimeMs = new Date(getServerTime()).getTime();
    const browserTimeMs = Date.now();
    expect(Math.abs(serverTimeMs - browserTimeMs)).toBeGreaterThan(3600000);
  });

  it('13. Operaciones bloqueadas devuelven 402 cuando la cuenta lo exige', async () => {
    updateDevState({ subscriptionStatus: 'trial_expired' });

    try {
      await apiClient.POST('/conversations/{id}/messages', {
        params: { path: { id: 'conv_1000' } },
        body: { text: 'Mensaje de prueba' },
      });
      expect.fail('Debería haber lanzado ApiError');
    } catch (err: any) {
      expect(err.status).toBe(402);
      expect(err.code).toBe('payment_required');
    }
  });

  it('13b. Catálogo >= 120 productos, facets, y checkout con idempotencia', async () => {
    expect(db.products.length).toBeGreaterThanOrEqual(120);

    const { data: prodData } = await (apiClient as any).GET('/store/products');
    expect((prodData as any)?.facets?.categories.length).toBeGreaterThan(0);

    // Checkout con Idempotency-Key devuelve el mismo pedido al repetir la clave
    const idempotencyKey = 'idem_key_unique_test_123';
    const res1 = await (apiClient as any).POST('/store/checkouts/{id}/complete', {
      params: { path: { id: 'chk_1' }, header: { 'Idempotency-Key': idempotencyKey } },
      headers: { 'Idempotency-Key': idempotencyKey },
    });
    const order1 = (res1.data as any);

    const res2 = await (apiClient as any).POST('/store/checkouts/{id}/complete', {
      params: { path: { id: 'chk_1' }, header: { 'Idempotency-Key': idempotencyKey } },
      headers: { 'Idempotency-Key': idempotencyKey },
    });
    const order2 = (res2.data as any);

    expect(order1?.orderNumber).toBe(order2?.orderNumber);
    expect(order1?.orderId).toBe(order2?.orderId);
  });

  it('13c. /store/* con host sin negocio responde 404 store_not_found; con <slug>.localhost responde el negocio', async () => {
    // Host sin negocio
    try {
      await (apiClient as any).GET('/store/config', {
        headers: { 'x-forwarded-host': 'tienda-inexistente.salepilot.co' },
      });
      expect.fail('Debería haber lanzado ApiError 404');
    } catch (err: any) {
      expect(err.status).toBe(404);
      expect(err.code).toBe('store_not_found');
    }

    // Host con slug existente
    const resSlug = await (apiClient as any).GET('/store/config', {
      headers: { 'x-forwarded-host': 'modas-medellin.localhost:3000' },
    });
    expect((resSlug.data as any)?.slug).toBe('modas-medellin');
  });
});
