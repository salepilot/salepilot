import React from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { components } from '@/shared/api';
import { db } from '@/mocks/db';
import { server } from '@/mocks/server';
import { CartPage } from '@/features/storefront/pages/CartPage';
import { CategoryPage } from '@/features/storefront/pages/CategoryPage';
import { SearchPage } from '@/features/storefront/pages/SearchPage';
import { StoreNotFoundPage } from '@/features/storefront/pages/StoreNotFoundPage';
import {
  createAppearanceForTemplate,
  createCartTemplate,
  createCollectionTemplate,
  createNotFoundTemplate,
  createSearchTemplate,
  fromLegacyAppearance,
  type AppearanceDocument,
  type StoreAppearance,
  type TemplateDocument,
} from '@/shared/storefront-theme';

const SLOW = { timeout: 12000 };
const FAQ_HEADING = 'Preguntas del documento';

const STORE_CONFIG: components['schemas']['StoreConfig'] = {
  businessName: 'Tienda Páginas Demo',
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
    companyName: 'Tienda Páginas S.A.S.',
    nit: '900.123.456-7',
    address: 'Calle 100 # 15-20, Bogotá',
    phone: '+576013000000',
    supportEmail: 'soporte@tiendapaginas.co',
  },
  pqrChannelUrl: 'https://tiendapaginas.co/pqr',
  termsUrl: 'https://tiendapaginas.co/terminos',
  privacyUrl: 'https://tiendapaginas.co/privacidad',
  assistant: { enabled: false },
  appearance: createAppearanceForTemplate('essential'),
};

type TemplatesPatch = Partial<Record<'collection' | 'search' | 'not_found' | 'cart', TemplateDocument>>;

/** Publica una apariencia con (o sin) plantillas de sistema; `undefined` simula la tienda sin documento. */
const publish = (templates?: TemplatesPatch) => {
  const base = createAppearanceForTemplate('essential');
  let appearance: StoreAppearance = base;
  if (templates) {
    const legacy = fromLegacyAppearance(base);
    const document: AppearanceDocument = { ...legacy, templates: { ...legacy.templates, ...templates } };
    appearance = { ...base, document };
  }
  server.use(http.get('/api/v1/store/config', () => HttpResponse.json({ ...STORE_CONFIG, appearance })));
};

const withFaq = (template: TemplateDocument, enabled = true): TemplateDocument => ({
  ...template,
  order: [...template.order, 'faq_1'],
  sections: {
    ...template.sections,
    faq_1: {
      type: 'faq',
      enabled,
      settings: { heading: FAQ_HEADING },
      blocks: { item_1: { type: 'faq_item', enabled: true, settings: { question: '¿Cuánto tarda el envío?', answer: 'De 2 a 5 días.' } } },
      blockOrder: ['item_1'],
    },
  },
});

const renderRoute = (path: string, routePath: string, element: React.ReactElement) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } })}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path={routePath} element={element} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

const categorySlug = (): string => {
  const category = db.categories[0];
  if (!category) throw new Error('El mock no tiene categorías');
  return category.slug;
};

const renderCategory = () => renderRoute(`/c/${categorySlug()}`, '/c/:slug', <CategoryPage />);
const renderSearch = () => renderRoute('/search?q=chaqueta', '/search', <SearchPage />);
const renderCart = () => renderRoute('/cart', '/cart', <CartPage />);
const renderNotFound = () => renderRoute('/no-existe', '*', <StoreNotFoundPage />);

const onlyH1 = async (): Promise<string> => {
  const first = await screen.findByRole('heading', { level: 1 }, SLOW);
  expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  return first.textContent ?? '';
};

describe('Renderer OS 2.0: categoría, búsqueda, carrito y 404', () => {
  beforeEach(() => {
    db.reset();
    localStorage.clear();
  });
  afterEach(() => cleanup());

  describe('sin plantilla conserva el marcado anterior', () => {
    it('categoría, búsqueda, carrito y 404 tienen un solo h1 y no muestran secciones del documento', async () => {
      publish();
      renderCategory();
      expect(await onlyH1()).not.toBe('');
      expect(screen.queryByText(FAQ_HEADING)).not.toBeInTheDocument();
      cleanup();

      renderSearch();
      expect(await onlyH1()).not.toBe('');
      cleanup();

      renderCart();
      expect(await onlyH1()).not.toBe('');
      cleanup();

      renderNotFound();
      expect(await onlyH1()).toBe('No encontramos esta página');
    });

    it('con un documento sin las plantillas nuevas se comporta igual', async () => {
      publish({});
      renderCategory();
      const withDocument = await onlyH1();
      cleanup();

      publish();
      renderCategory();
      expect(await onlyH1()).toBe(withDocument);
    });
  });

  describe('con plantilla', () => {
    it('categoría: pinta el listado del sistema y respeta el orden y el apagado de las secciones extra', async () => {
      publish({ collection: withFaq(createCollectionTemplate()) });
      renderCategory();

      const title = await onlyH1();
      expect(title).not.toBe('');
      const faq = await screen.findByRole('heading', { name: FAQ_HEADING }, SLOW);
      const h1 = screen.getByRole('heading', { level: 1 });
      expect(h1.compareDocumentPosition(faq) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      cleanup();

      publish({ collection: withFaq(createCollectionTemplate(), false) });
      renderCategory();
      expect(await onlyH1()).toBe(title);
      expect(screen.queryByRole('heading', { name: FAQ_HEADING })).not.toBeInTheDocument();
    });

    it('búsqueda: pinta el buscador y los resultados del sistema con un solo h1', async () => {
      publish({ search: createSearchTemplate() });
      renderSearch();

      expect(await onlyH1()).toMatch(/chaqueta/i);
      expect(screen.getByPlaceholderText('Buscar productos...')).toBeInTheDocument();
    });

    it('404: pinta el mensaje del sistema y las secciones extra del documento', async () => {
      publish({ not_found: withFaq(createNotFoundTemplate()) });
      renderNotFound();

      expect(await onlyH1()).toBe('No encontramos esta página');
      expect(await screen.findByRole('heading', { name: FAQ_HEADING }, SLOW)).toBeInTheDocument();
    });

    it('carrito: pinta el carrito del sistema con el mismo h1 que sin plantilla', async () => {
      publish();
      renderCart();
      const plain = await onlyH1();
      cleanup();

      publish({ cart: createCartTemplate() });
      renderCart();
      expect(await onlyH1()).toBe(plain);
    });

    it('sin la sección del sistema encendida aparece el título oculto de respaldo y no se duplica el h1', async () => {
      const collection = createCollectionTemplate();
      const systemId = collection.order[0] ?? '';
      collection.sections[systemId] = { type: 'collection_listing', enabled: false, settings: {}, blocks: {}, blockOrder: [] };
      publish({ collection });
      renderCategory();

      await onlyH1();
    });

    it('una sección desconocida se omite y el resto de la página sigue en pie', async () => {
      const notFound = withFaq(createNotFoundTemplate());
      notFound.order = [...notFound.order, 'future_1'];
      notFound.sections.future_1 = { type: 'future_section', enabled: true, settings: { custom: 'se conserva' }, blocks: {}, blockOrder: [] };
      publish({ not_found: notFound });
      renderNotFound();

      expect(await onlyH1()).toBe('No encontramos esta página');
      expect(await screen.findByRole('heading', { name: FAQ_HEADING }, SLOW)).toBeInTheDocument();
      expect(screen.queryByText('se conserva')).not.toBeInTheDocument();
    });

    it('un documento inválido vuelve al marcado anterior sin romper la página', async () => {
      const search = createSearchTemplate();
      search.order = ['missing_section'];
      publish({ search });
      renderSearch();

      expect(await onlyH1()).not.toBe('');
      expect(screen.getByPlaceholderText('Buscar productos...')).toBeInTheDocument();
    });
  });

  describe('404 de la tienda', () => {
    it('sus salidas llevan solo a rutas de la tienda y no ofrece volver al panel', async () => {
      publish();
      renderNotFound();
      await onlyH1();

      const home = screen.getByRole('link', { name: 'Ir al inicio' });
      const search = screen.getByRole('link', { name: 'Buscar productos' });
      expect(home).toHaveAttribute('href', '/');
      expect(search).toHaveAttribute('href', '/search');
      expect(screen.queryByRole('button', { name: /volver atrás/i })).not.toBeInTheDocument();
    });

    it('con plantilla conserva las mismas salidas', async () => {
      publish({ not_found: createNotFoundTemplate() });
      renderNotFound();
      await onlyH1();

      expect(screen.getByRole('link', { name: 'Ir al inicio' })).toHaveAttribute('href', '/');
      expect(screen.getByRole('link', { name: 'Buscar productos' })).toHaveAttribute('href', '/search');
    });
  });

  describe('carrito con plantilla', () => {
    it('conserva el estado de error con su reintento', async () => {
      localStorage.setItem('store_cart_id', JSON.stringify({ id: 'cart_roto', expiresAt: Date.now() + 100000 }));
      server.use(http.get('/api/v1/store/carts/:id', () => HttpResponse.json({ message: 'Falla' }, { status: 500 })));

      publish();
      renderCart();
      const plain = await onlyH1();
      const plainRetry = await screen.findAllByRole('button', { name: /reintentar/i }, SLOW);
      cleanup();

      publish({ cart: createCartTemplate() });
      renderCart();
      expect(await onlyH1()).toBe(plain);
      expect((await screen.findAllByRole('button', { name: /reintentar/i }, SLOW)).length).toBe(plainRetry.length);
    });
  });
});
