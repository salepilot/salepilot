import { describe, it, expect } from 'vitest';
import type { RequestHandler } from 'msw';
import { db } from '@/mocks/db';
import { storeHandlers } from '@/mocks/storeHandlers';
import { channelsHandlers } from '@/mocks/channelsHandlers';

const call = async (handlers: readonly RequestHandler[], method: string, path: string, body?: unknown): Promise<Response> => {
  const request = new Request(`http://localhost${path}`, {
    method,
    ...(body === undefined ? {} : { body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } }),
  });
  for (const handler of handlers) {
    const result = await handler.run({ request, requestId: 'req_test', resolutionContext: { baseUrl: 'http://localhost' } });
    if (result?.response) return result.response;
  }
  throw new Error('no_handler');
};

const kinds = async (): Promise<string[]> => {
  const res = await call(storeHandlers, 'GET', '/api/v1/store/checkouts/chk_1/payment-methods');
  const body = (await res.json()) as { items: { kind: string }[] };
  return body.items.map((item) => item.kind);
};

describe('Mock: el checkout refleja lo configurado en «Mi tienda → Pagos»', () => {
  it('offers only cash on delivery by default (no gateway connected)', async () => {
    expect(await kinds()).toEqual(['cash_on_delivery']);
  });

  it('offers the gateway only when a gateway is connected', async () => {
    db.storePayments = {
      ...db.storePayments,
      providers: db.storePayments.providers.map((p) => (p.provider === 'wompi' ? { ...p, status: 'connected', mode: 'test', keyHint: '…c123' } : p)),
    };
    expect(await kinds()).toEqual(['hosted_redirect', 'cash_on_delivery']);

    db.storePayments = {
      ...db.storePayments,
      providers: db.storePayments.providers.map((p) => (p.provider === 'wompi' ? { ...p, status: 'invalid_credentials' } : p)),
    };
    expect(await kinds()).toEqual(['cash_on_delivery']);
  });

  it('offers the bank transfer with the business data as instructions and hides disabled methods', async () => {
    db.storePayments = {
      ...db.storePayments,
      manualMethods: {
        bankTransfer: { isEnabled: true, bankName: 'Bancolombia', accountNumber: '123', holderName: 'Moda S.A.S.', instructions: 'Envía el soporte.' },
        cashOnDelivery: { isEnabled: false, instructions: '' },
      },
    };
    const res = await call(storeHandlers, 'GET', '/api/v1/store/checkouts/chk_1/payment-methods');
    const body = (await res.json()) as { items: { kind: string; instructions: string | null }[] };
    expect(body.items).toHaveLength(1);
    expect(body.items[0]).toMatchObject({ kind: 'bank_transfer' });
    expect(body.items[0]?.instructions).toBe('Bancolombia · 123 · Moda S.A.S.. Envía el soporte.');
  });
});

describe('Mock: webhook propio', () => {
  it('answers 404 when the integration is not a custom webhook', async () => {
    const res = await call(channelsHandlers, 'PUT', '/api/v1/integrations/int_shopify/custom-webhook', {
      url: 'https://api.mi-negocio.co/hook',
      signingSecret: 'secreto-de-firma-largo-1',
    });
    expect(res.status).toBe(404);
  });

  it('answers 404 for an unknown integration', async () => {
    const res = await call(channelsHandlers, 'PUT', '/api/v1/integrations/no_existe/custom-webhook', {
      url: 'https://api.mi-negocio.co/hook',
      signingSecret: 'secreto-de-firma-largo-1',
    });
    expect(res.status).toBe(404);
  });

  it('refuses to create a custom webhook through the OAuth connect session', async () => {
    const res = await call(channelsHandlers, 'POST', '/api/v1/integrations/connect-sessions', { provider: 'custom_webhook', name: 'Mi ERP' });
    expect(res.status).toBe(422);
  });
});
