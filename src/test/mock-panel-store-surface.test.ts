import { beforeEach, describe, expect, it } from 'vitest';
import { getDevStateSnapshot, resetDevState, updateDevState } from '@/mocks/devState';
import { shouldMountDevPanel } from '@/mocks/panel/mountPolicy';
import { buildStoreUrl, readQueryFlags } from '@/mocks/panel/queryFlags';
import { startScenarioPersistence } from '@/mocks/panel/persistence';

describe('Panel de escenarios y tienda pública', () => {
  beforeEach(() => {
    resetDevState();
    sessionStorage.clear();
  });

  it('is mounted in the private panel but never in a store host or the marketing page', () => {
    expect(shouldMountDevPanel('localhost', '/landing')).toBe(false);
    expect(shouldMountDevPanel('salepilot.localhost', '/')).toBe(false);
    expect(shouldMountDevPanel('localhost', '/')).toBe(true);
    expect(shouldMountDevPanel('app.localhost', '/dashboard')).toBe(true);
    expect(shouldMountDevPanel('la-jugueteria.localhost', '/')).toBe(false);
    expect(shouldMountDevPanel('la-jugueteria.localhost', '/checkout')).toBe(false);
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

  it('builds the store address with the active scenarios and the store applies them', () => {
    updateDevState({ offline: false, scenarios: { ...getDevStateSnapshot().scenarios, paymentPending: true, timeoutCheckout: true }, storeVisibleOverride: true });
    const url = new URL(buildStoreUrl(getDevStateSnapshot()));
    expect(url.hostname).toMatch(/^la-jugueteria\./);
    expect(url.searchParams.get('mock')).toBe('storevisible,paymentpending,timeout');

    resetDevState();
    startScenarioPersistence(url.search);
    expect(getDevStateSnapshot().scenarios).toMatchObject({ paymentPending: true, timeoutCheckout: true, paymentRejected: false });
    expect(getDevStateSnapshot().storeVisibleOverride).toBe(true);
  });

  it('opens the plain store address when no scenario is active', () => {
    // En pruebas el estado inicial deja la tienda visible; en el navegador arranca en falso.
    updateDevState({ storeVisibleOverride: false });
    expect(buildStoreUrl(getDevStateSnapshot())).not.toContain('mock=');
  });
});
