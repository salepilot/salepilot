import { beforeEach, describe, expect, it } from 'vitest';
import { apiClient } from '@/shared/api';
import { db } from '@/mocks/db';
import { resetDevState } from '@/mocks/devState';

const seedCheckout = async () => {
  const { data: cart } = await apiClient.POST('/store/carts', {});
  const cartId = cart?.id ?? '';
  const productId = db.products.find((product) => product.status === 'active')?.id ?? '';
  await apiClient.POST('/store/carts/{id}/items', {
    params: { path: { id: cartId } },
    body: { productId, variantId: null, quantity: 1 },
  });
  const { data: draft } = await apiClient.POST('/store/checkouts', { body: { cartId } });
  return draft?.id ?? '';
};

const fillCheckout = async (checkoutId: string, extra: Record<string, unknown> = {}) => {
  return apiClient.PATCH('/store/checkouts/{id}', {
    params: { path: { id: checkoutId } },
    body: {
      contact: { fullName: 'Ana Política', email: 'ana@ejemplo.co', phone: '+573001112233' },
      shippingAddress: { addressLine: 'Calle 1 # 2-3', city: 'Medellín', department: 'Antioquia' },
      deliveryOptionId: 'del_standard',
      paymentMethodKind: 'cash_on_delivery',
      ...extra,
    },
  });
};

describe('Políticas: versión publicada y evidencia de aceptación', () => {
  beforeEach(() => {
    db.reset();
    resetDevState();
  });

  it('increments the policy version only when the policy content changes', async () => {
    const { data: initial } = await apiClient.GET('/store-settings');
    if (!initial) throw new Error('La tienda de prueba no tiene configuración');
    const version = initial.policiesVersion;
    const base = {
      version: initial.version,
      legalData: initial.legalData,
      policies: initial.policies,
      pqrChannelUrl: initial.pqrChannelUrl,
      termsUrl: initial.termsUrl,
      privacyUrl: initial.privacyUrl,
      assistantEnabled: initial.assistantEnabled,
      legalReviewedDate: initial.legalReviewedDate,
    };

    const unchanged = await apiClient.PUT('/store-settings', { body: base });
    expect(unchanged.data?.policiesVersion).toBe(version);

    const changed = await apiClient.PUT('/store-settings', {
      body: {
        ...base,
        version: unchanged.data?.version ?? base.version,
        policies: { ...base.policies, returns: 'Nueva política de devoluciones.' },
      },
    });
    expect(changed.data?.policiesVersion).toBe(version + 1);
    expect(changed.data?.policiesUpdatedAt).toBeTruthy();

    const { data: history } = await apiClient.GET('/store-settings/policies/versions');
    expect(history?.items[0]?.version).toBe(version + 1);
    expect(history?.items[0]?.isCurrent).toBe(true);
    expect(history?.items[1]?.isCurrent).toBe(false);

    const previous = history?.items[1];
    expect(previous).toBeTruthy();
    const restored = await apiClient.POST('/store-settings/policies/versions/{versionId}/restore', {
      params: { path: { versionId: previous?.id ?? '' } },
      body: { version: changed.data?.version ?? 0 },
    });
    expect(restored.data?.policies.returns).toBe(base.policies.returns);
    expect(restored.data?.policiesVersion).toBe(version + 2);
  });

  it('records the accepted policy version and timestamp on the order', async () => {
    const checkoutId = await seedCheckout();
    const acceptedVersion = db.storeSettings.policiesVersion;
    const accepted = await fillCheckout(checkoutId, {
      acceptTerms: true,
      acceptDataProcessing: true,
      policiesVersion: acceptedVersion,
    });
    expect(accepted.data?.acceptTerms).toBe(true);

    const { data: result } = await apiClient.POST('/store/checkouts/{id}/complete', {
      params: { path: { id: checkoutId }, header: { 'Idempotency-Key': 'policies-ok' } },
    });

    expect(result?.order.termsAcceptedAt).toBeTruthy();
    expect(result?.order.dataProcessingAcceptedAt).toBeTruthy();
    expect(result?.order.policiesVersion).toBe(acceptedVersion);
  });

  it('requires a separate authorization for personal data', async () => {
    const checkoutId = await seedCheckout();
    await fillCheckout(checkoutId, { acceptTerms: true });

    await expect(
      apiClient.POST('/store/checkouts/{id}/complete', {
        params: { path: { id: checkoutId }, header: { 'Idempotency-Key': 'policies-data-missing' } },
      }),
    ).rejects.toMatchObject({ code: 'data_consent_required' });
  });

  it('does not complete a checkout without explicit acceptance', async () => {
    const checkoutId = await seedCheckout();
    await fillCheckout(checkoutId);

    await expect(
      apiClient.POST('/store/checkouts/{id}/complete', {
        params: { path: { id: checkoutId }, header: { 'Idempotency-Key': 'policies-missing' } },
      }),
    ).rejects.toMatchObject({ code: 'terms_not_accepted' });
  });
});
