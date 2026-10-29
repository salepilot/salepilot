// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { db } from '@/mocks/db';
import { SearchPage } from '@/features/storefront/pages/SearchPage';

const renderSearch = (q: string) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } })}>
      <MemoryRouter initialEntries={[`/search?q=${encodeURIComponent(q)}`]}>
        <Routes>
          <Route path="/search" element={<SearchPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

describe('Búsqueda sin resultados: «¿Quisiste decir…?»', () => {
  beforeEach(() => db.reset());
  afterEach(() => cleanup());

  it('ofrece la corrección como enlace a la búsqueda corregida', async () => {
    renderSearch('tractr');
    const link = await screen.findByRole('link', { name: /¿quisiste decir «tractor»\?/i });
    expect(link).toHaveAttribute('href', '/search?q=tractor');
  });

  it('con tildes en la sugerencia y varias palabras', async () => {
    renderSearch('xilofno');
    expect(await screen.findByRole('link', { name: /¿quisiste decir «xilófono»\?/i })).toHaveAttribute('href', '/search?q=xil%C3%B3fono');
  });

  it('no ofrece nada cuando no hay una escritura cercana', async () => {
    renderSearch('xyzzy');
    expect(await screen.findByRole('heading', { level: 2, name: /no encontramos resultados/i })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /quisiste decir/i })).toBeNull();
  });

  it('no aparece cuando la búsqueda sí tiene resultados', async () => {
    renderSearch('ajedrez');
    expect(await screen.findByRole('heading', { level: 1 })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /quisiste decir/i })).toBeNull();
  });
});
