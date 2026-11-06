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

  it('13b. Catálogo >= 48 productos, facets, y checkout con idempotencia', async () => {
    expect(db.products.length).toBeGreaterThanOrEqual(48);

    const { data: prodData } = await apiClient.GET('/store/products', {});
    // Facets como lista { name, key, options } y rango de precios, según el contrato
    expect(prodData?.facets.some((facet) => facet.key === 'availability' && facet.options.length > 0)).toBe(true);
    expect(prodData?.priceRange.maxCop).toBeGreaterThanOrEqual(prodData?.priceRange.minCop ?? 0);
    expect(prodData?.items.length).toBeGreaterThan(0);

    // Flujo real: carrito -> checkout -> completar dos veces con la misma Idempotency-Key
    const { data: cart } = await apiClient.POST('/store/carts', {});
    const productId = db.products.find((product) => product.status === 'active')?.id ?? '';
    await apiClient.POST('/store/carts/{id}/items', {
      params: { path: { id: cart?.id ?? '' } },
      body: { productId, variantId: null, quantity: 2 },
    });
    const { data: draft } = await apiClient.POST('/store/checkouts', { body: { cartId: cart?.id ?? '' } });
    const checkoutId = draft?.id ?? '';
    const { data: updated } = await apiClient.PATCH('/store/checkouts/{id}', {
      params: { path: { id: checkoutId } },
      body: {
        contact: { fullName: 'María Torres', email: 'maria@ejemplo.co', phone: '3001234567' },
        shippingAddress: { addressLine: 'Calle 100 # 15-20', city: 'Bogotá D.C.', department: 'Cundinamarca' },
        deliveryOptionId: 'del_standard',
        paymentMethodKind: 'cash_on_delivery',
        acceptTerms: true,
        acceptDataProcessing: true,
      },
    });
    // El total del servidor incluye el envío elegido
    expect(updated?.totalCop).toBe((db.carts.get(cart?.id ?? '')?.totalCop ?? 0) + 12000);

    const idempotencyKey = 'idem_key_unique_test_123';
    const complete = () =>
      apiClient.POST('/store/checkouts/{id}/complete', {
        params: { path: { id: checkoutId }, header: { 'Idempotency-Key': idempotencyKey } },
      });
    const res1 = await complete();
    const res2 = await complete();

    expect(res1.data?.order.orderNumber).toBeTruthy();
    expect(res1.data?.order.id).toBe(res2.data?.order.id);
    expect(res1.data?.order.orderNumber).toBe(res2.data?.order.orderNumber);
    expect(res1.data?.order.paymentStatus).toBe('pay_on_delivery');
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
      headers: { 'x-forwarded-host': 'la-jugueteria.localhost:3000' },
    });
    expect((resSlug.data as any)?.slug).toBe('la-jugueteria');
  });
});
