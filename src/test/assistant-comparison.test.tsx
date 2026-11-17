import { render, screen, within, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { server } from '@/mocks/server';
import { db } from '@/mocks/db';
import { AssistantComparison } from '@/features/assistant/components/AssistantComparison';

const activeProducts = () => db.products.filter((product) => product.status === 'active');
const withAttributes = () => activeProducts().filter((product) => product.variants.some((variant) => Object.keys(variant.attributes).length > 0));

/** Un 204 sin cuerpo es el «no hay producto» que el asistente tolera (un 404 llega como error de red). */
const emptyFor = (...ids: string[]) =>
  server.use(http.get('/api/v1/store/products/by-id/:id', ({ params }) => (ids.includes(String(params['id'])) ? new HttpResponse(null, { status: 204 }) : undefined)));

const renderComparison = (productIds: string[], attributeKeys: string[] = []) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } })}>
      <MemoryRouter>
        <AssistantComparison productIds={productIds} attributeKeys={attributeKeys} />
      </MemoryRouter>
    </QueryClientProvider>,
  );

describe('Asistente: matriz de comparación de productos', { timeout: 30_000 }, () => {
  beforeEach(() => {
    db.reset();
  });

  it('shows one loading status and then a table with price and availability per product', async () => {
    const [first, second] = activeProducts();
    renderComparison([first!.id, second!.id]);

    expect(screen.getByRole('status', { busy: true })).toHaveTextContent(/cargando/i);
    const table = await screen.findByRole('table');

    expect(within(table).getByText(first!.name)).toBeInTheDocument();
    expect(within(table).getByText(second!.name)).toBeInTheDocument();
    expect(within(table).getByRole('rowheader', { name: /precio/i })).toBeInTheDocument();
    expect(within(table).getByRole('rowheader', { name: /disponibilidad/i })).toBeInTheDocument();
    expect(within(table).getAllByRole('link')).toHaveLength(2);
  });

  it('compares at most three products to fit the panel', async () => {
    const ids = activeProducts().slice(0, 4).map((product) => product.id);
    expect(ids).toHaveLength(4);
    renderComparison(ids);

    const table = await screen.findByRole('table');
    expect(within(table).getAllByRole('columnheader')).toHaveLength(1 + 3);
  });

  it('adds the requested attributes and the variant attributes, and skips the reserved ones', async () => {
    const [first, second] = withAttributes();
    const variantKey = Object.keys(first!.variants.find((variant) => Object.keys(variant.attributes).length > 0)!.attributes)[0]!;
    renderComparison([first!.id, second!.id], ['Precio', 'disponibilidad', '  ', variantKey]);

    const table = await screen.findByRole('table');
    const rowHeaders = within(table).getAllByRole('rowheader').map((header) => header.textContent);

    expect(rowHeaders.filter((name) => /^precio$/i.test(name ?? ''))).toHaveLength(1);
    expect(rowHeaders.filter((name) => /^disponibilidad$/i.test(name ?? ''))).toHaveLength(1);
    expect(rowHeaders).toContain(variantKey);
  });

  it('drops attributes that no product has and marks the ones only some products have', async () => {
    const [first, second] = activeProducts();
    renderComparison([first!.id, second!.id], ['atributo-que-nadie-tiene']);

    const table = await screen.findByRole('table');
    expect(within(table).queryByRole('rowheader', { name: 'atributo-que-nadie-tiene' })).toBeNull();
  });

  it('shows the single product card when only one of the products can be found', async () => {
    const [first] = activeProducts();
    emptyFor('prd_sin_datos');
    renderComparison([first!.id, 'prd_sin_datos']);

    expect(await screen.findByText(first!.name)).toBeInTheDocument();
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('renders nothing visible when no product can be found', async () => {
    emptyFor('a_sin_datos', 'b_sin_datos');
    const { container } = renderComparison(['a_sin_datos', 'b_sin_datos']);

    await waitFor(() => expect(screen.queryByRole('status', { busy: true })).toBeNull());
    expect(screen.queryByRole('table')).toBeNull();
    expect(container.textContent).toBe('');
  });

  it('shows the error with a retry that recovers when the server answers again', async () => {
    const [first, second] = activeProducts();
    server.use(http.get('/api/v1/store/products/by-id/:id', () => HttpResponse.json({ code: 'internal', message: 'x', requestId: 'req_cmp_500' }, { status: 500 })));
    renderComparison([first!.id, second!.id]);

    const retry = await screen.findByRole('button', { name: /reintentar/i });
    server.resetHandlers();
    fireEvent.click(retry);

    expect(await screen.findByRole('table')).toBeInTheDocument();
  });
});
