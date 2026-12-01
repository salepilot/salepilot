import { describe, expect, it } from 'vitest';
import type { HttpClient, HttpRequest } from '../../../shared/http/httpClient.js';
import type { InvoiceRequest } from '../domain/types.js';
import { createProviderGateways } from './providerGateways.js';

const request = (change: Partial<InvoiceRequest> = {}): InvoiceRequest => ({
  reference: 'PED-000001',
  idempotencyKey: 'sp_clave',
  // 20:30 en Bogotá del 1 de diciembre; en UTC ya es el día 2.
  issuedAt: new Date('2026-12-02T01:30:00Z'),
  buyer: { name: 'Persona', phone: '+573001234567', address: { line: 'Calle 1', city: 'Bogotá', department: 'Cundinamarca' } },
  items: [{ name: 'Producto', quantity: 2, unitPriceCop: 50_000, totalPriceCop: 100_000 }],
  subtotalCop: 84_034,
  taxAmountCop: 15_966,
  shippingCostCop: 12_000,
  totalCop: 112_000,
  ...change,
});

/** Alegra que acepta y numera todo; guarda lo que recibió. */
const alegra = (stampInvoices: boolean) => {
  const sent: Array<Record<string, unknown>> = [];
  const http: HttpClient = {
    request: async (call: HttpRequest) => {
      sent.push(JSON.parse(String(call.body)));
      const body = { id: 1, numberTemplate: { fullNumber: 'FV-1' } };
      return { status: 201, ok: true, headers: {}, bytes: () => new Uint8Array(), text: () => JSON.stringify(body), json: () => body };
    },
  };
  const gateways = createProviderGateways({ alegraUrl: 'https://alegra.test', siigoUrl: 'https://siigo.test', siigoPartnerId: 'sp', carrierUrls: {}, http, stampInvoices });
  return { sent, issue: (invoice: InvoiceRequest) => gateways.issueInvoice('alegra', { kind: 'alegra', email: 'a@ejemplo.co', token: 'token' }, invoice) };
};

describe('factura que se envía al proveedor', () => {
  it('incluye el envío, suma lo cobrado y lleva la fecha del negocio', async () => {
    const provider = alegra(true);

    await expect(provider.issue(request())).resolves.toMatchObject({ kind: 'issued', number: 'FV-1' });

    expect(provider.sent[0]).toMatchObject({
      date: '2026-12-01',
      items: [
        { name: 'Producto', price: 50_000, quantity: 2 },
        { name: 'Envío', price: 12_000, quantity: 1 },
      ],
      stamp: { generateStamp: true },
    });
  });

  it('sin timbrado queda como borrador pendiente, aunque el proveedor le dé número', async () => {
    const provider = alegra(false);

    await expect(provider.issue(request())).resolves.toMatchObject({ kind: 'pending' });
    expect(provider.sent[0]).toMatchObject({ stamp: { generateStamp: false } });
  });

  it('si los valores no suman el total, se rechaza sin llamar al proveedor', async () => {
    const provider = alegra(true);

    await expect(provider.issue(request({ totalCop: 100_000 }))).resolves.toMatchObject({ kind: 'rejected' });
    expect(provider.sent).toHaveLength(0);
  });
});
