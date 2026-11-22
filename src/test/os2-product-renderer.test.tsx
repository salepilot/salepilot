import React from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { components } from '@/shared/api';
import { db } from '@/mocks/db';
import { server } from '@/mocks/server';
import { ProductDetailPage } from '@/features/storefront/pages/ProductDetailPage';
import {
  createAppearanceForTemplate,
  createProductTemplate,
  fromLegacyAppearance,
  type AppearanceDocument,
  type StoreAppearance,
  type TemplateDocument,
} from '@/shared/storefront-theme';
import { expectDefined } from './expectDefined';

const SLOW = { timeout: 12000 };

const STORE_CONFIG: components['schemas']['StoreConfig'] = {
  businessName: 'Tienda Producto Demo',
  currency: 'COP',
  policies: {
    terms: 'Términos de prueba.',
    privacy: 'Privacidad de prueba.',
    shipping: 'Envíos en 2 a 5 días.',
    returns: 'Devoluciones en 30 días.',
    warranty: 'Garantía de 90 días.',
    rightOfWithdrawal: 'Retracto según la ley.',
    paymentReversal: 'Reversión del pago.',
    pqr: 'PQR de prueba.',
  },
  policiesVersion: 1,
  policiesUpdatedAt: '2026-11-07T15:00:00Z',
  legalData: {
    companyName: 'Tienda Producto S.A.S.',
    nit: '900.123.456-7',
    address: 'Calle 100 # 15-20, Bogotá',
    phone: '+576013000000',
    supportEmail: 'soporte@tiendaproducto.co',
  },
  pqrChannelUrl: 'https://tiendaproducto.co/pqr',
  termsUrl: 'https://tiendaproducto.co/terminos',
  privacyUrl: 'https://tiendaproducto.co/privacidad',
  assistant: { enabled: false },
  appearance: createAppearanceForTemplate('essential'),
};

const publish = (appearance: StoreAppearance) => {
  server.use(
    http.get('/api/v1/store/config', () => HttpResponse.json({ ...STORE_CONFIG, appearance })),
    http.get('/api/v1/store/categories', () => HttpResponse.json({ items: [], nextCursor: null })),
  );
};

const renderProduct = (slug: string) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } })}>
      <MemoryRouter initialEntries={[`/p/${slug}`]}>
        <Routes>
          <Route path="/p/:slug" element={<ProductDetailPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

const categorySibling = (): string => {
  const product = db.products.find(
    (candidate) => db.products.filter((other) => other.category === candidate.category && other.status === 'active').length > 1,
  );
  if (!product) throw new Error('El mock no tiene dos productos en la misma categoría');
  return product.slug;
};

const documentWithProduct = (product: TemplateDocument): AppearanceDocument => {
  const document = fromLegacyAppearance(createAppearanceForTemplate('essential'));
  return { ...document, templates: { ...document.templates, product } };
};

const customizeProductTemplate = (): TemplateDocument => {
  const template = createProductTemplate();
  const descriptionId = template.order.find((id) => template.sections[id]?.type === 'product_description') ?? '';
  const relatedId = template.order.find((id) => template.sections[id]?.type === 'product_related') ?? '';
  template.sections[descriptionId] = {
    ...expectDefined(template.sections[descriptionId]),
    settings: { heading: 'Ficha armada por el documento', showSpecifications: true },
  };
  template.sections[relatedId] = {
    ...expectDefined(template.sections[relatedId]),
    settings: { heading: 'Relacionados del documento', limit: 4 },
  };
  return template;
};

describe('Renderer OS 2.0: ficha de producto', () => {
  beforeEach(() => db.reset());
  afterEach(() => cleanup());

  it('la ficha pública lee templates.product de publishedAppearance, no del borrador', async () => {
    const base = createAppearanceForTemplate('essential');
    db.storeSettings = {
      ...db.storeSettings,
      publishedAppearance: { ...base, document: documentWithProduct(customizeProductTemplate()) },
    };

    // La tienda pública recibe `publishedAppearance` en `GET /store/config`; el borrador no se expone.
    server.use(
      http.get('/api/v1/store/config', () =>
        HttpResponse.json({ ...STORE_CONFIG, appearance: db.storeSettings.publishedAppearance }),
      ),
    );
    renderProduct(categorySibling());

    expect(await screen.findByRole('heading', { name: 'Ficha armada por el documento' }, SLOW)).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Relacionados del documento' }, SLOW)).toBeInTheDocument();
    expect(db.storeSettings.appearance.document?.templates.product).toBeUndefined();
  });

  it('pinta la ficha desde templates.product y la plantilla manda sobre la opción heredada', async () => {
    const base = createAppearanceForTemplate('essential');
    publish({
      ...base,
      product: { showRelated: false },
      document: documentWithProduct(customizeProductTemplate()),
    });

    renderProduct(categorySibling());

    expect(await screen.findByRole('heading', { level: 1 }, SLOW)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Ficha armada por el documento' })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Relacionados del documento' }, SLOW)).toBeInTheDocument();
  });

  it('sin documento conserva exactamente la ficha anterior', async () => {
    const base = createAppearanceForTemplate('essential');
    publish({ ...base, product: { showRelated: true } });

    renderProduct(categorySibling());

    expect(await screen.findByRole('heading', { level: 1 }, SLOW)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Descripción del producto' })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Productos relacionados' }, SLOW)).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Ficha armada por el documento' })).not.toBeInTheDocument();
  });

  it('con un documento inválido vuelve a la ficha anterior sin romper la página', async () => {
    const base = createAppearanceForTemplate('essential');
    const product = customizeProductTemplate();
    product.order = ['missing_section'];
    publish({ ...base, document: documentWithProduct(product) });

    renderProduct(categorySibling());

    expect(await screen.findByRole('heading', { level: 1 }, SLOW)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Descripción del producto' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Ficha armada por el documento' })).not.toBeInTheDocument();
  });

  it('una sección desconocida se omite y el resto de la ficha sigue en pie', async () => {
    const base = createAppearanceForTemplate('essential');
    const product = customizeProductTemplate();
    product.order = [...product.order, 'future_1'];
    product.sections.future_1 = {
      type: 'future_section',
      enabled: true,
      settings: { custom: 'se conserva' },
      blocks: {},
      blockOrder: [],
    };
    publish({ ...base, document: documentWithProduct(product) });

    renderProduct(categorySibling());

    expect(await screen.findByRole('heading', { level: 1 }, SLOW)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Ficha armada por el documento' })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Relacionados del documento' }, SLOW)).toBeInTheDocument();
    expect(screen.queryByText('se conserva')).not.toBeInTheDocument();
  });
});
