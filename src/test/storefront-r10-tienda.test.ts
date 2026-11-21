import { describe, it, expect } from 'vitest';
import { renderHook } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ApiError } from '@/shared/api';
import { classifyCartError } from '@/features/storefront/model/cartConflict';
import { isNonFilterParam } from '@/features/storefront/hooks/store.constants';
import { useListingSearchParams } from '@/features/storefront/hooks/useListingSearchParams';
import { previewAppearanceSchema, storeAppearanceSchema, DEFAULT_APPEARANCE } from '@/shared/storefront-theme';

describe('R10 tienda: clasificación de errores del carrito (TI-09)', () => {
  it('un 409 de precio no es falta de stock', () => {
    expect(classifyCartError({ status: 409, code: 'price_changed' })).toBe('price');
    expect(classifyCartError({ status: 409, code: 'out_of_stock' })).toBe('stock');
    expect(classifyCartError({ status: 409 })).toBe('stock');
  });

  it('distingue red, servidor y otros fallos', () => {
    expect(classifyCartError(new Error('boom'))).toBe('network');
    expect(classifyCartError(new ApiError(503, 'unavailable', 'x', 'req_1'))).toBe('server');
    expect(classifyCartError({ status: 422 })).toBe('generic');
  });
});

describe('R10 tienda: parámetros de campaña no son filtros (TI-13)', () => {
  it('reconoce utm_*, fbclid y gclid como no filtros', () => {
    expect(isNonFilterParam('utm_source')).toBe(true);
    expect(isNonFilterParam('fbclid')).toBe(true);
    expect(isNonFilterParam('gclid')).toBe(true);
    expect(isNonFilterParam('color')).toBe(false);
  });

  it('el listado solo envía los filtros reales', () => {
    const wrapper = ({ children }: { children: ReactNode }) =>
      createElement(
        QueryClientProvider,
        { client: new QueryClient() },
        createElement(MemoryRouter, { initialEntries: ['/search?q=a&color=rojo&utm_source=x&fbclid=y&gclid=z'] }, children),
      );
    const { result } = renderHook(() => useListingSearchParams(), { wrapper });
    expect(result.current.filters).toEqual({ color: ['rojo'] });
  });
});

describe('R10 tienda: el esquema estricto exige texto alternativo (TI-14)', () => {
  const withEmptyAlt = {
    ...DEFAULT_APPEARANCE,
    logo: { url: 'https://cdn.example.com/logo.png', alt: '', width: 100, height: 100, focalX: 0.5, focalY: 0.5 },
  };

  it('la vista previa admite alt vacío y el servidor simulado no', () => {
    expect(previewAppearanceSchema.safeParse(withEmptyAlt).success).toBe(true);
    expect(storeAppearanceSchema.safeParse(withEmptyAlt).success).toBe(false);
  });
});
