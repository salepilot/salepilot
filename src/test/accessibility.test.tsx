/* eslint-disable @typescript-eslint/ban-ts-comment, i18next/no-literal-string, @typescript-eslint/no-explicit-any */
// @ts-nocheck
// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { axe } from 'jest-axe';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import '@/test/setup';

import { SearchBox } from '@/shared/ui/commerce/molecules/SearchBox';
import { FiltersPanel } from '@/shared/ui/commerce/organisms/FiltersPanel';
import { ProductGallery } from '@/shared/ui/commerce/organisms/ProductGallery';
import { VariantSelector } from '@/shared/ui/commerce/molecules/VariantSelector';
import { CartIndicator } from '@/shared/ui/commerce/molecules/CartIndicator';
import { AssistantLauncher } from '@/shared/ui/commerce/organisms/AssistantLauncher';
import { AssistantPanel } from '@/shared/ui/commerce/organisms/AssistantPanel';

const createTestQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });

const renderWithProviders = (ui: React.ReactElement) => {
  const testQueryClient = createTestQueryClient();
  return render(
    <QueryClientProvider client={testQueryClient}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );
};

describe('Accessibility Automated Audits (jest-axe / WCAG 2.2 AA)', () => {
  it('SearchBox component should have no accessibility violations', async () => {
    const { container } = renderWithProviders(
      <SearchBox onSearch={() => {}} placeholder="Buscar productos..." />
    );
    const results = await axe(container);
    expect(results.violations).toEqual([]);
  });

  it('FiltersPanel component should have no accessibility violations', async () => {
    const facets = [
      {
        name: 'Categoría',
        key: 'category',
        options: [{ value: 'ropa', label: 'Ropa', count: 5 }],
      },
    ];
    const { container } = renderWithProviders(
      <FiltersPanel
        facets={facets}
        activeFilters={{}}
        onFilterChange={() => {}}
        onClearFilters={() => {}}
        isOpen={false}
        onClose={() => {}}
        resultsCount={5}
      />
    );
    const results = await axe(container);
    expect(results.violations).toEqual([]);
  });

  it('ProductGallery component should have no accessibility violations', async () => {
    const images = [
      { url: 'https://via.placeholder.com/150?img=1', alt: 'Camiseta de algodón frente' },
      { url: 'https://via.placeholder.com/150?img=2', alt: 'Camiseta de algodón espalda' },
    ];
    const { container } = renderWithProviders(<ProductGallery images={images} />);
    const results = await axe(container);
    expect(results.violations).toEqual([]);
  });

  it('VariantSelector component should have no accessibility violations', async () => {
    const variants = [
      { id: 'v1', name: 'Talla S', stock: 10, price: { amount: 50000, currency: 'COP', formatted: '$50.000' } },
      { id: 'v2', name: 'Talla M', stock: 0, price: { amount: 50000, currency: 'COP', formatted: '$50.000' } },
    ];
    const { container } = renderWithProviders(
      <VariantSelector variants={variants} onSelect={() => {}} selectedVariantId="v1" />
    );
    const results = await axe(container);
    expect(results.violations).toEqual([]);
  });

  it('CartIndicator component should have no accessibility violations', async () => {
    const { container } = renderWithProviders(<CartIndicator count={3} />);
    const results = await axe(container);
    expect(results.violations).toEqual([]);
  });

  it('AssistantLauncher component should have no accessibility violations', async () => {
    const { container } = renderWithProviders(<AssistantLauncher onClick={() => {}} isOpen={false} />);
    const results = await axe(container);
    expect(results.violations).toEqual([]);
  });

  it('AssistantPanel component should have no accessibility violations', async () => {
    const { container } = renderWithProviders(
      <AssistantPanel isOpen={true} onClose={() => {}}>
        <p>Chat de soporte</p>
      </AssistantPanel>
    );
    const results = await axe(container);
    expect(results.violations).toEqual([]);
  });
});
