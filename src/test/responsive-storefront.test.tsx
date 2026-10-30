// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { PRODUCT_GRID_CLASSES } from '@/shared/ui/commerce/organisms/ProductGrid';
import { StoreHeader } from '@/shared/ui/commerce/organisms/StoreHeader';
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
    expect(PRODUCT_GRID_CLASSES).toContain('grid-cols-1');
    expect(PRODUCT_GRID_CLASSES).toContain('sm:grid-cols-2');
    expect(PRODUCT_GRID_CLASSES).toContain('md:grid-cols-3');
    expect(PRODUCT_GRID_CLASSES).toContain('lg:grid-cols-4');
    expect(PRODUCT_GRID_CLASSES).toContain('2xl:grid-cols-5');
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
