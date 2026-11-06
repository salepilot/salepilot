// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { db } from '@/mocks/db';
import { createStoreSettingsFixture } from '@/mocks/fixtures/storeSettings';
import { resetDevState, updateDevState } from '@/mocks/devState';
import { StorefrontRoot } from '@/features/storefront/components/StorefrontRoot';

const JSON_HEADERS = { 'content-type': 'application/json' };
const HOST = { 'x-forwarded-host': 'la-jugueteria.localhost' };

const call = async (method: string, path: string, body?: unknown, headers: Record<string, string> = {}) => {
  const res = await fetch(`/api/v1${path}`, {
    method,
    headers: { ...JSON_HEADERS, ...headers },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  return { status: res.status, body: (await res.json().catch(() => ({}))) as Record<string, unknown> };
};

interface Settings {
  status: string;
  version: number;
  legalData: Record<string, string>;
  policies: Record<string, string>;
  pqrChannelUrl: string;
  termsUrl: string;
  privacyUrl: string;
  assistantEnabled: boolean;
  legalReviewedDate: string | null;
}

const settings = async () => (await call('GET', '/store-settings')).body as unknown as Settings;

const save = async (change: Partial<Settings>) => {
  const current = await settings();
  return call('PUT', '/store-settings', {
    version: current.version,
    legalData: current.legalData,
    policies: current.policies,
    pqrChannelUrl: current.pqrChannelUrl,
    termsUrl: current.termsUrl,
    privacyUrl: current.privacyUrl,
    assistantEnabled: current.assistantEnabled,
    legalReviewedDate: current.legalReviewedDate,
    ...change,
  });
};

/** Deja la tienda completa (la revisión legal la marca una persona; aquí se simula en la prueba). */
const completeConfiguration = async () => {
  const { legalData } = await settings();
  return save({
    legalReviewedDate: '2026-10-28',
    legalData: { ...legalData, rutFileName: 'rut.pdf', rutFileUrl: 'https://cdn.ejemplo.co/rut/rut.pdf' },
  });
};

const storeEndpoints: [string, string][] = [
  ['GET', '/store/config'],
  ['GET', '/store/products'],
  ['GET', '/store/categories'],
  ['GET', '/store/search/suggestions?q=oso'],
  ['POST', '/store/carts'],
];

describe('Una tienda sin configurar completa queda en borrador: no se visita ni se publica', () => {
  beforeEach(() => {
    db.reset();
    db.storeSettings = createStoreSettingsFixture({ published: false });
    resetDevState();
    updateDevState({ storeVisibleOverride: false });
  });
  afterEach(() => {
    cleanup();
    resetDevState();
  });

  it('la tienda arranca en borrador y no cumple los requisitos', async () => {
    const current = await settings();
    expect(current.status).toBe('draft');
    const readiness = (await call('GET', '/store-settings')).body.readiness as { isReady: boolean; items: { key: string; isMet: boolean }[] };
    expect(readiness.isReady).toBe(false);
    expect(readiness.items.find((item) => item.key === 'legal_review')?.isMet).toBe(false);
  });

  it('en borrador, todo /store/* responde 404 store_unavailable; el panel sigue viendo sus ajustes', async () => {
    for (const [method, path] of storeEndpoints) {
      const res = await call(method, path, method === 'POST' ? {} : undefined, HOST);
      expect(res.status, path).toBe(404);
      expect(res.body.code, path).toBe('store_unavailable');
    }
    expect((await call('GET', '/store-settings')).status).toBe(200);
    expect((await call('GET', '/catalog/products')).status).toBe(200);
  });

  it('no se puede publicar mientras falten requisitos y sigue en borrador', async () => {
    const res = await call('POST', '/store-settings/publish');
    expect(res.status).toBe(422);
    expect(res.body.code).toBe('store_not_ready');
    expect((res.body.details as { missing: string[] }).missing).toContain('legal_review');
    expect((await settings()).status).toBe('draft');
    expect((await call('GET', '/store/config', undefined, HOST)).status).toBe(404);
  });

  it('con la configuración completa se puede publicar y la tienda se abre', async () => {
    expect((await completeConfiguration()).status).toBe(200);
    const published = await call('POST', '/store-settings/publish');
    expect(published.status).toBe(200);
    expect(published.body.status).toBe('published');
    expect((await call('GET', '/store/config', undefined, HOST)).status).toBe(200);
    expect((await call('GET', '/store/products')).status).toBe(200);
  });

  it('una tienda publicada que deja de estar completa vuelve sola a borrador y se cierra', async () => {
    await completeConfiguration();
    await call('POST', '/store-settings/publish');
    expect((await call('GET', '/store/categories')).status).toBe(200);

    const current = await settings();
    const saved = await save({ legalData: { ...current.legalData, companyName: '' } });
    expect(saved.status).toBe(200);
    expect(saved.body.status).toBe('draft');
    expect((await call('GET', '/store/categories')).status).toBe(404);
    expect((await call('POST', '/store-settings/publish')).status).toBe(422);
  });

  it('despublicar la cierra y una tienda suspendida tampoco se visita', async () => {
    await completeConfiguration();
    await call('POST', '/store-settings/publish');
    await call('POST', '/store-settings/unpublish');
    expect((await call('GET', '/store/products')).status).toBe(404);

    db.storeSettings = { ...db.storeSettings, status: 'suspended' };
    expect((await call('GET', '/store/products')).status).toBe(404);
  });

  it('el interruptor de desarrollo permite ver la tienda en borrador (solo pruebas y pnpm dev)', async () => {
    updateDevState({ storeVisibleOverride: true });
    expect((await settings()).status).toBe('draft');
    expect((await call('GET', '/store/products')).status).toBe(200);
  });

  it('la tienda muestra «no está disponible» sin menú, buscador ni carrito', async () => {
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter initialEntries={['/']}>
          <StorefrontRoot />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect(await screen.findByRole('heading', { level: 1, name: /esta tienda no está disponible/i })).toBeInTheDocument();
    expect(screen.queryByRole('combobox')).toBeNull();
    expect(screen.queryByRole('button', { name: /ver carrito/i })).toBeNull();
    expect(screen.queryByRole('navigation')).toBeNull();
  });
});
