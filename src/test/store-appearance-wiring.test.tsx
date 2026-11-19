import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { MemoryRouter } from 'react-router-dom';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { components } from '@/shared/api';
import { server } from '@/mocks/server';
import { StorefrontRoot } from '@/features/storefront/components/StorefrontRoot';
import { StorefrontHome } from '@/features/storefront/pages/StorefrontHome';
import { APPEARANCE_ATTRIBUTE, DEFAULT_APPEARANCE, createAppearanceForTemplate, type StoreAppearance } from '@/shared/storefront-theme';

const IMAGE = { url: 'https://cdn.ejemplo.co/hero.webp', alt: 'Portada de prueba', width: 1600, height: 900, focalX: 0.5, focalY: 0.5 };

const STORE_CONFIG: components['schemas']['StoreConfig'] = {
  businessName: 'Tienda Moda Demo',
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
  policiesUpdatedAt: '2026-11-05T15:00:00Z',
  legalData: { companyName: 'Tienda Moda S.A.S.', nit: '900.123.456-7', address: 'Calle 100 # 15-20, Bogotá', phone: '+576013000000', supportEmail: 'soporte@tiendamoda.co' },
  pqrChannelUrl: 'https://tiendamoda.co/pqr',
  termsUrl: 'https://tiendamoda.co/terminos',
  privacyUrl: 'https://tiendamoda.co/privacidad',
  assistant: { enabled: false },
  appearance: DEFAULT_APPEARANCE,
};

/** Responde la tienda pública con esta apariencia publicada (la tienda mock está en borrador y exige tenant por host). */
const publish = (appearance: StoreAppearance) => {
  server.use(
    http.get('/api/v1/store/config', () => HttpResponse.json({ ...STORE_CONFIG, appearance })),
    http.get('/api/v1/store/categories', () => HttpResponse.json({ items: [{ id: 'cat_1', name: 'Chaquetas', slug: 'chaquetas', count: 12 }], nextCursor: null })),
    http.get('/api/v1/store/products', () => HttpResponse.json({ items: [], nextCursor: null, facets: [], priceRange: { minCop: 0, maxCop: 0 } })),
  );
};

const renderStore = () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <StorefrontRoot>
          <StorefrontHome />
        </StorefrontRoot>
      </MemoryRouter>
    </QueryClientProvider>,
  );
};

const storeRoot = (container: HTMLElement): HTMLElement => {
  const root = container.querySelector<HTMLElement>(`[${APPEARANCE_ATTRIBUTE.template}]`);
  if (!root) throw new Error('La tienda no aplicó ninguna apariencia');
  return root;
};

describe('La tienda aplica su apariencia publicada', () => {
  it('fija color, tipografía, radio y plantilla solo en el raíz de la tienda', async () => {
    publish({
      ...createAppearanceForTemplate('showcase'),
      colors: { primary: '#1d4ed8', accent: '#d97706' },
      fontPairId: 'editorial',
      radius: 'lg',
      content: { announcement: null, faq: [], testimonials: [], testimonialsConfirmed: false, heroTitle: 'Titular propio', heroSubtitle: 'Subtítulo propio', storyTitle: null, storyBody: 'Historia propia.', steps: [] },
      hero: IMAGE,
    });
    const { container } = renderStore();

    expect(await screen.findByRole('heading', { level: 1, name: 'Titular propio' })).toBeInTheDocument();
    const root = storeRoot(container);
    expect(root).toHaveAttribute(APPEARANCE_ATTRIBUTE.template, 'showcase');
    expect(root.style.getPropertyValue('--primary-color')).toBe('#1d4ed8');
    expect(root.style.getPropertyValue('--border-radius')).toBe('0.875rem');
    expect(root.style.getPropertyValue('--store-font-heading')).toContain('Playfair Display Variable');
    expect(document.documentElement.style.getPropertyValue('--primary-color')).toBe('');
    expect(screen.getByText('Historia propia.')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Portada de prueba' })).toBeInTheDocument();
  });

  it('muestra el logo del negocio en la cabecera cuando lo subió', async () => {
    publish({ ...DEFAULT_APPEARANCE, logo: { ...IMAGE, url: 'https://cdn.ejemplo.co/logo.png', alt: 'Logo del negocio' } });
    renderStore();
    expect(await screen.findByRole('img', { name: 'Logo del negocio' })).toHaveAttribute('src', 'https://cdn.ejemplo.co/logo.png');
  });

  it('la apariencia predeterminada usa el layout Catálogo Grid', async () => {
    publish(DEFAULT_APPEARANCE);
    const { container } = renderStore();
    await screen.findByRole('heading', { level: 1 });
    const root = storeRoot(container);
    expect(root).toHaveAttribute(APPEARANCE_ATTRIBUTE.template, 'essential');
    expect(root).toHaveAttribute(APPEARANCE_ATTRIBUTE.layout, 'catalog_grid');
    expect(root.style.getPropertyValue('--primary-color')).toBe(DEFAULT_APPEARANCE.colors.primary);
  });

  it('una apariencia ilegible no llega a pintarse: vuelve a los colores del sistema', async () => {
    publish({ ...DEFAULT_APPEARANCE, colors: { primary: '#ffeb3b', accent: null } });
    const { container } = renderStore();
    await screen.findByRole('heading', { level: 1 });
    expect(storeRoot(container).style.getPropertyValue('--primary-color')).toBe(DEFAULT_APPEARANCE.colors.primary);
  });

  it('con la portada apagada sigue habiendo un único h1 (oculto a la vista)', async () => {
    const base = createAppearanceForTemplate('essential');
    publish({ ...base, sections: base.sections.map((section) => (section.key === 'hero' ? { ...section, enabled: false } : section)) });
    const { container } = renderStore();
    const heading = await screen.findByRole('heading', { level: 1 });
    expect(container.querySelectorAll('h1')).toHaveLength(1);
    expect(heading).toHaveClass('sr-only');
  });

  it('el titular de la portada es el nombre del negocio cuando no escribió uno', async () => {
    publish(createAppearanceForTemplate('essential'));
    renderStore();
    expect(await screen.findByRole('heading', { level: 1, name: 'Tienda Moda Demo' })).toBeInTheDocument();
  });

  it('el raíz de la tienda re-declara los alias de color en su mismo elemento, para que el color del negocio llegue a botones, enlaces y foco', async () => {
    publish({ ...DEFAULT_APPEARANCE, colors: { primary: '#1d4ed8', accent: null } });
    const { container } = renderStore();
    await screen.findByRole('heading', { level: 1 });
    const root = storeRoot(container);
    expect(root).toHaveClass('force-light-theme');

    // Sin esa clase, --color-primary se calcularía en :root y no vería el color fijado en el raíz de la tienda.
    const css = readFileSync(resolve(__dirname, '../../packages/ui/src/tokens.css'), 'utf8');
    const block = css.slice(css.indexOf('.force-light-theme {'));
    const declarations = block.slice(0, block.indexOf('}'));
    expect(declarations).toContain('--color-primary: var(--primary-color);');
    expect(declarations).toContain('--color-primary-contrast: var(--primary-color-contrast);');
  });
});
