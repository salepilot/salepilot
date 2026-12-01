import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from '../../../testing/harness.js';

describe('acuse de recibo del pedido (Ley 1480, art. 50)', { timeout: 180_000 }, () => {
  let h: Harness;
  beforeAll(async () => {
    h = await startHarness();
  });
  afterAll(async () => {
    await h.stop();
  });

  const receipts = async () => {
    await h.flushMail();
    return h.mails.filter((mail) => mail.kind === 'order-receipt');
  };

  it('llega a quien compró con precio total, envío, plazo y vendedor, sin texto escrito por el comprador', async () => {
    const store = await h.newStore(await h.newTenant(), { stock: 20 });
    const before = (await receipts()).length;

    const placed = await h.placeOrder(store, { phone: '+573002220001' });

    const sent = (await receipts()).slice(before);
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ to: 'persona@ejemplo.co' });
    expect(sent[0]?.subject).toContain(placed.orderNumber);
    const text = sent[0]?.text ?? '';
    for (const expected of ['Total a pagar, con impuestos y envío', '131.000', '12.000', 'IVA incluido', 'Contra entrega', '2 a 4 días hábiles', 'NIT', 'retracto']) {
      expect(text).toContain(expected);
    }
    expect(text).not.toContain('Persona de Prueba');
    expect(text).not.toContain('Calle 1 # 2-3');
  });

  it('repetir la compra no lo reenvía y un mismo correo no recibe más del tope diario', async () => {
    const store = await h.newStore(await h.newTenant(), { stock: 20 });
    const first = await h.placeOrder(store, { phone: '+573002220002' });
    const before = (await receipts()).length;

    await h.shop(store, 'POST', `/checkouts/${first.checkoutId}/complete`, undefined, { 'idempotency-key': `clave-checkout-${first.checkoutId}` });
    expect(await receipts()).toHaveLength(before);

    for (let order = 3; order <= 9; order += 1) await h.placeOrder(store, { phone: `+57300222000${order}` });
    expect((await receipts()).filter((mail) => mail.to === 'persona@ejemplo.co').length).toBeLessThanOrEqual(5);
  });
});
