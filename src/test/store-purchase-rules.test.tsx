import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { db } from '@/mocks/db';
import { server } from '@/mocks/server';
import { DEFAULT_APPEARANCE } from '@/shared/storefront-theme';
import { StoreSettingsPage } from '@/features/store-settings';
import { CartPage } from '@/features/storefront/pages/CartPage';
import { evaluatePurchaseRules } from '@/features/storefront/model/purchaseRules';
import { TestDataRouter } from './TestDataRouter';

type Role = 'owner' | 'admin' | 'viewer';
let currentRole: Role = 'owner';

vi.mock('@/shared/session', () => ({
  useSession: () => ({
    user: { id: 'usr_1', email: 'a@b.co', fullName: 'Ana', role: currentRole, tenantId: 'tenant_1' },
    isAuthenticated: true,
  }),
}));

const SLOW = { timeout: 12000 };
const CART_KEY = 'store_cart_id';

interface Json {
  [key: string]: unknown;
}

const call = async (method: string, path: string, body?: unknown) => {
  const response = await fetch(`/api/v1${path}`, {
    method,
    headers: { 'content-type': 'application/json' },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  return { status: response.status, body: (await response.json().catch(() => ({}))) as Json };
};

/** La tienda pública resuelve su negocio por host: en pruebas se responde la configuración con las reglas vigentes. */
const publishConfig = () => {
  server.use(
    http.get('/api/v1/store/config', () =>
      HttpResponse.json({
        businessName: 'Tienda Demo',
        currency: 'COP',
        policies: { shipping: 'Envíos en 2 a 5 días.', returns: 'Devoluciones en 30 días.', warranty: 'Garantía de 90 días.', rightOfWithdrawal: 'Retracto según la ley.' },
        policiesVersion: 1,
        policiesUpdatedAt: '2026-11-05T00:00:00.000Z',
        legalData: { companyName: 'Tienda Demo S.A.S.', nit: '900.123.456-7', address: 'Calle 100 # 15-20, Bogotá', phone: '+576013000000', supportEmail: 'soporte@tienda.co' },
        pqrChannelUrl: 'https://tienda.co/pqr',
        termsUrl: 'https://tienda.co/terminos',
        privacyUrl: 'https://tienda.co/privacidad',
        assistant: { enabled: false },
        appearance: DEFAULT_APPEARANCE,
        purchaseRules: db.storePurchaseRules,
      }),
    ),
  );
};

const newClient = () => new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } } });

/** Arma un carrito real en el servidor simulado y devuelve su id y su total. */
const seedCart = async (): Promise<{ id: string; totalCop: number }> => {
  const created = await call('POST', '/store/carts');
  const id = String(created.body.id);
  const product = db.products.find((candidate) => candidate.status === 'active' && candidate.inStock && candidate.variants.length <= 1 && !candidate.tags.includes('servicio'));
  if (!product) throw new Error('El mock no tiene un producto simple');
  const added = await call('POST', `/store/carts/${id}/items`, { productId: product.id, variantId: product.variants[0]?.id, quantity: 1 });
  return { id, totalCop: Number(added.body.totalCop) };
};

describe('Reglas de compra: pura', () => {
  it('sin reglas no hay nada que mostrar', () => {
    expect(evaluatePurchaseRules(50000, undefined)).toMatchObject({ belowMinimum: false, hasFreeShippingRule: false, hasFreeShipping: false });
  });

  it('calcula lo que falta para el mínimo y para el envío gratis, y el avance', () => {
    const status = evaluatePurchaseRules(30000, { freeShippingFromCop: 120000, minimumOrderCop: 50000 });
    expect(status).toMatchObject({ belowMinimum: true, minimumMissingCop: 20000, hasFreeShipping: false, freeShippingMissingCop: 90000, freeShippingProgress: 25 });
  });

  it('el valor exacto del umbral ya cuenta como alcanzado', () => {
    const status = evaluatePurchaseRules(120000, { freeShippingFromCop: 120000, minimumOrderCop: 50000 });
    expect(status).toMatchObject({ belowMinimum: false, minimumMissingCop: 0, hasFreeShipping: true, freeShippingMissingCop: 0, freeShippingProgress: 100 });
  });
});

const tenantSlug = (): string => db.tenants[0]?.slug ?? '';

describe('Reglas de compra: servidor simulado', () => {
  beforeEach(() => db.reset());

  it('por defecto no hay reglas', async () => {
    expect((await call('GET', '/store-settings/purchase-rules')).body).toEqual({ freeShippingFromCop: null, minimumOrderCop: null });
    expect((await call('GET', `/store/config?tenant=${tenantSlug()}`)).body.purchaseRules).toEqual({ freeShippingFromCop: null, minimumOrderCop: null });
  });

  it('guarda las reglas y las publica en la configuración de la tienda', async () => {
    const saved = await call('PUT', '/store-settings/purchase-rules', { freeShippingFromCop: 150000, minimumOrderCop: 40000 });
    expect(saved.status).toBe(200);
    expect((await call('GET', `/store/config?tenant=${tenantSlug()}`)).body.purchaseRules).toEqual({ freeShippingFromCop: 150000, minimumOrderCop: 40000 });
  });

  it.each([
    ['negativo', { freeShippingFromCop: -1, minimumOrderCop: null }],
    ['con más de dos decimales', { freeShippingFromCop: 1000.555, minimumOrderCop: null }],
    ['sobre el tope', { freeShippingFromCop: null, minimumOrderCop: 100_000_001 }],
    ['envío gratis menor que el mínimo', { freeShippingFromCop: 20000, minimumOrderCop: 50000 }],
  ])('rechaza un valor %s', async (_name, body) => {
    const response = await call('PUT', '/store-settings/purchase-rules', body);
    expect(response.status).toBe(422);
    expect(db.storePurchaseRules).toEqual({ freeShippingFromCop: null, minimumOrderCop: null });
  });

  it('rechaza crear el checkout por debajo del mínimo y lo acepta al alcanzarlo', async () => {
    const cart = await seedCart();
    db.storePurchaseRules = { freeShippingFromCop: null, minimumOrderCop: cart.totalCop + 1 };
    const rejected = await call('POST', '/store/checkouts', { cartId: cart.id });
    expect(rejected.status).toBe(422);
    expect(rejected.body.code).toBe('minimum_order_not_met');

    db.storePurchaseRules = { freeShippingFromCop: null, minimumOrderCop: cart.totalCop };
    expect((await call('POST', '/store/checkouts', { cartId: cart.id })).status).toBe(201);
  });

  it('el envío es gratis en todas las opciones al alcanzar el umbral y se cobra por debajo', async () => {
    const cart = await seedCart();
    const checkout = (await call('POST', '/store/checkouts', { cartId: cart.id })).body;
    const costs = async () =>
      ((await call('GET', `/store/checkouts/${String(checkout.id)}/delivery-options`)).body.items as { costCop: number }[]).map((option) => option.costCop);

    db.storePurchaseRules = { freeShippingFromCop: cart.totalCop + 1, minimumOrderCop: null };
    expect((await costs()).every((cost) => cost > 0)).toBe(true);

    db.storePurchaseRules = { freeShippingFromCop: cart.totalCop, minimumOrderCop: null };
    expect((await costs()).every((cost) => cost === 0)).toBe(true);

    const options = (await call('GET', `/store/checkouts/${String(checkout.id)}/delivery-options`)).body.items as { id: string }[];
    const updated = await call('PATCH', `/store/checkouts/${String(checkout.id)}`, { deliveryOptionId: options[0]?.id });
    expect(updated.body.totalCop).toBe(cart.totalCop);
  });
});

describe('Mi tienda: pestaña «Compra y envío»', () => {
  beforeEach(() => {
    db.reset();
    currentRole = 'owner';
  });
  afterEach(() => cleanup());

  const renderTab = () =>
    render(
      <QueryClientProvider client={newClient()}>
        <TestDataRouter initialEntries={['/?tab=purchase']}>
          <StoreSettingsPage />
        </TestDataRouter>
      </QueryClientProvider>,
    );

  it('el propietario activa las dos reglas, las guarda y el servidor las conserva', async () => {
    renderTab();
    fireEvent.click(await screen.findByRole('switch', { name: /envío gratis desde un valor/i }, SLOW));
    fireEvent.change(await screen.findByLabelText(/pedido desde/i), { target: { value: '150000' } });
    fireEvent.click(screen.getByRole('switch', { name: /compra mínima/i }));
    fireEvent.change(await screen.findByLabelText(/valor mínimo del pedido/i), { target: { value: '40000' } });

    fireEvent.click(screen.getByRole('button', { name: /guardar reglas/i }));
    await waitFor(() => expect(db.storePurchaseRules).toEqual({ freeShippingFromCop: 150000, minimumOrderCop: 40000 }), SLOW);
    expect(await screen.findByText(/reglas guardadas/i)).toBeInTheDocument();
  }, 30000);

  it('apagar una regla la quita (null) sin tocar la otra', async () => {
    db.storePurchaseRules = { freeShippingFromCop: 150000, minimumOrderCop: 40000 };
    renderTab();
    const free = await screen.findByRole('switch', { name: /envío gratis desde un valor/i }, SLOW);
    expect(free).toBeChecked();
    fireEvent.click(free);
    fireEvent.click(screen.getByRole('button', { name: /guardar reglas/i }));
    await waitFor(() => expect(db.storePurchaseRules).toEqual({ freeShippingFromCop: null, minimumOrderCop: 40000 }), SLOW);
  }, 30000);

  it('pide un monto válido y no deja un envío gratis menor que la compra mínima', async () => {
    renderTab();
    fireEvent.click(await screen.findByRole('switch', { name: /envío gratis desde un valor/i }, SLOW));
    fireEvent.click(screen.getByRole('switch', { name: /compra mínima/i }));
    fireEvent.click(screen.getByRole('button', { name: /guardar reglas/i }));
    expect((await screen.findAllByText(/escribe un valor en pesos mayor que 0/i)).length).toBe(2);

    fireEvent.change(screen.getByLabelText(/pedido desde/i), { target: { value: '20000' } });
    fireEvent.change(screen.getByLabelText(/valor mínimo del pedido/i), { target: { value: '50000' } });
    fireEvent.click(screen.getByRole('button', { name: /guardar reglas/i }));
    expect(await screen.findByText(/el envío gratis debe ser igual o mayor que la compra mínima/i)).toBeInTheDocument();
    expect(db.storePurchaseRules).toEqual({ freeShippingFromCop: null, minimumOrderCop: null });
  });

  it.each<Role>(['admin', 'viewer'])('un %s ve las reglas pero no puede cambiarlas', async (role) => {
    currentRole = role;
    db.storePurchaseRules = { freeShippingFromCop: 150000, minimumOrderCop: null };
    renderTab();
    const free = await screen.findByRole('switch', { name: /envío gratis desde un valor/i }, SLOW);
    expect(free).toBeDisabled();
    expect(screen.getByText(/solo el propietario de la tienda puede cambiar estas reglas/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /guardar reglas/i })).not.toBeInTheDocument();
  });
});

describe('Carrito: reglas de compra del propietario', () => {
  beforeEach(() => {
    db.reset();
    localStorage.clear();
  });
  afterEach(() => cleanup());

  /** Total de un carrito con un producto: sirve para fijar umbrales relativos a él. */
  const cartTotal = async (): Promise<number> => (await seedCart()).totalCop;

  const renderCart = async (rules: { freeShippingFromCop: number | null; minimumOrderCop: number | null }) => {
    const cart = await seedCart();
    localStorage.setItem(CART_KEY, JSON.stringify({ id: cart.id, expiresAt: Date.now() + 3_600_000 }));
    db.storePurchaseRules = rules;
    publishConfig();
    render(
      <QueryClientProvider client={newClient()}>
        <MemoryRouter initialEntries={['/cart']}>
          <Routes>
            <Route path="/cart" element={<CartPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
    return cart;
  };

  it('sin reglas no muestra nada y el pago está habilitado', async () => {
    await renderCart({ freeShippingFromCop: null, minimumOrderCop: null });
    await screen.findByRole('heading', { level: 1 }, SLOW);
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    expect(screen.queryByText(/aún no alcanzas el pedido mínimo/i)).not.toBeInTheDocument();
    screen.getAllByRole('button', { name: /ir a pagar/i }).forEach((button) => expect(button).toBeEnabled());
  });

  it('por debajo del mínimo explica lo que falta y deshabilita el pago en las dos barras', async () => {
    await renderCart({ freeShippingFromCop: null, minimumOrderCop: await cartTotal() + 10000 });
    expect(await screen.findByText(/aún no alcanzas el pedido mínimo/i, undefined, SLOW)).toBeInTheDocument();
    const buttons = screen.getAllByRole('button', { name: /ir a pagar/i });
    expect(buttons.length).toBeGreaterThan(0);
    buttons.forEach((button) => expect(button).toBeDisabled());
    expect(screen.getAllByText(/alcanza el pedido mínimo de la tienda para continuar con el pago/i).length).toBeGreaterThan(0);
  });

  it('muestra cuánto falta para el envío gratis con una barra de avance accesible', async () => {
    await renderCart({ freeShippingFromCop: (await cartTotal()) * 2, minimumOrderCop: null });
    const bar = await screen.findByRole('progressbar', { name: /avance hacia el envío gratis/i }, SLOW);
    expect(bar).toHaveAttribute('aria-valuenow', '50');
    expect(screen.getByText(/te faltan/i)).toBeInTheDocument();
    screen.getAllByRole('button', { name: /ir a pagar/i }).forEach((button) => expect(button).toBeEnabled());
  });

  it('al alcanzar el umbral anuncia el envío gratis y el resumen lo marca como gratis', async () => {
    await renderCart({ freeShippingFromCop: await cartTotal(), minimumOrderCop: null });
    const message = await screen.findByText(/tu pedido tiene envío gratis/i, undefined, SLOW);
    expect(within(message.closest('section') ?? document.body).getByRole('progressbar')).toHaveAttribute('aria-valuenow', '100');
    expect(screen.getByText(/^gratis$/i)).toBeInTheDocument();
  });
});
