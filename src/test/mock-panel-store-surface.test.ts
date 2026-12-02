import { beforeEach, describe, expect, it } from 'vitest';
import { getDevStateSnapshot, resetDevState, updateDevState } from '@/mocks/devState';
import { readQueryFlags } from '@/mocks/panel/queryFlags';

/** Los escenarios del mock entran solo por la URL (`?mock=`): ya no hay panel de escenarios (ahora los cubre el admin y las pruebas del API). */
describe('Escenarios del mock por la URL', () => {
  beforeEach(() => {
    resetDevState();
  });

  it('reads the checkout scenarios from the address, keeping what is already active', () => {
    updateDevState({ scenarios: { ...getDevStateSnapshot().scenarios, payOnDelivery: true } });
    const patch = readQueryFlags('?mock=paymentrejected,outofstock,offline', getDevStateSnapshot());
    expect(patch.offline).toBe(true);
    expect(patch.scenarios).toMatchObject({ paymentRejected: true, outOfStockCheckout: true, payOnDelivery: true, paymentPending: false });
  });

  it('ignores unknown flags', () => {
    expect(readQueryFlags('?mock=nada,otra', getDevStateSnapshot())).toEqual({});
  });
});
