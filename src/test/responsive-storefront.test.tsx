// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { PRODUCT_GRID_CLASSES } from '@/shared/ui/commerce/organisms/ProductGrid';
import { StoreHeader } from '@/shared/ui/commerce/organisms/StoreHeader';
import { APP_CONTAINER_CLASSES, RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import { StoreThemeProvider } from '@/shared/theme';
import { createTestQueryClient } from './test-utils';

const CATEGORIES = [
  { id: 'cat_1', name: 'Juguetes', slug: 'juguetes' },
  { id: 'cat_2', name: 'Didácticos', slug: 'didacticos' },
];

const renderHeader = (onSelectCategory = vi.fn()) => {
  const client = createTestQueryClient();
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <StoreThemeProvider>
          <StoreHeader
            businessName="La Juguetería"
            logoFallbackLabel="Tienda"
            cartCount={0}
            categories={CATEGORIES}
            shippingRegionLabel="Información de envíos"
            onHome={vi.fn()}
            onOpenSearch={vi.fn()}
            onSearch={vi.fn()}
            onCart={vi.fn()}
            onSelectCategory={onSelectCategory}
          />
        </StoreThemeProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );
  return onSelectCategory;
};

describe('Estrategia responsive de la tienda', () => {
  it('define la rejilla de productos de 1 a 5 columnas con los prefijos estándar', () => {
    expect(PRODUCT_GRID_CLASSES).toBe(RESPONSIVE_GRID.catalog);
    expect(PRODUCT_GRID_CLASSES).toContain('grid-cols-1');
    expect(PRODUCT_GRID_CLASSES).toContain('sm:grid-cols-2');
    expect(PRODUCT_GRID_CLASSES).toContain('md:grid-cols-3');
    expect(PRODUCT_GRID_CLASSES).toContain('lg:grid-cols-4');
    expect(PRODUCT_GRID_CLASSES).toContain('2xl:grid-cols-5');
  });

  it('comparte contenedor y recetas responsive entre panel y tienda', () => {
    expect(APP_CONTAINER_CLASSES).toContain('max-w-7xl');
    expect(APP_CONTAINER_CLASSES).toContain('px-4');
    expect(APP_CONTAINER_CLASSES).toContain('sm:px-6');
    expect(APP_CONTAINER_CLASSES).toContain('lg:px-8');

    expect(RESPONSIVE_GRID.entity).toContain('sm:grid-cols-2');
    expect(RESPONSIVE_GRID.entity).toContain('md:grid-cols-3');
    expect(RESPONSIVE_GRID.entity).toContain('2xl:grid-cols-4');
    expect(RESPONSIVE_GRID.metrics).toContain('lg:grid-cols-4');
    expect(RESPONSIVE_GRID.metrics).toContain('2xl:grid-cols-5');
    expect(RESPONSIVE_GRID.form).toContain('sm:grid-cols-2');
  });

  it('abre la navegación móvil colapsada y navega a una categoría', () => {
    const onSelectCategory = renderHeader();

    fireEvent.click(screen.getByRole('button', { name: 'Abrir menú de categorías' }));

    const dialog = screen.getByRole('dialog', { name: 'Categorías de la tienda' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Juguetes' }));

    expect(onSelectCategory).toHaveBeenCalledWith('juguetes');
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
