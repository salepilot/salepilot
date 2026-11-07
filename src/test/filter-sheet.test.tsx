import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, within, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { OrderFilters } from '@/features/orders/components/OrderFilters';
import { CatalogFilters } from '@/features/orders/components/CatalogFilters';
import { BookingFilters } from '@/features/bookings/components/BookingFilters';
import { FilterSheet } from '@/shared/ui';

/** jsdom no tiene ancho de escritorio: este stub hace que todas las consultas `min-width` coincidan. */
const stubDesktop = () => {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: true,
    media: query,
    onchange: null,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
    dispatchEvent: () => false,
  }));
};

const LocationProbe = () => <span data-testid="search">{useLocation().search}</span>;

const withRouter = (path: string, children: React.ReactNode) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <LocationProbe />
        {children}
      </MemoryRouter>
    </QueryClientProvider>,
  );

afterEach(() => vi.unstubAllGlobals());

describe('FilterSheet', () => {
  it('muestra la búsqueda, la insignia con el número de filtros y los chips quitables', () => {
    const onRemove = vi.fn();
    const onClear = vi.fn();
    render(
      <FilterSheet
        title="Filtros de prueba"
        search={<input aria-label="Buscar" />}
        chips={[{ key: 'a', label: 'Activo', onRemove }]}
        onClear={onClear}
      >
        <p>Controles</p>
      </FilterSheet>,
    );

    expect(screen.getByRole('textbox', { name: 'Buscar' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Filtros de prueba (1 activos)' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Quitar filtro: Activo' }));
    expect(onRemove).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Filtros de prueba (1 activos)' }));
    const sheet = screen.getByRole('dialog', { name: 'Filtros de prueba' });
    expect(within(sheet).getByText('Controles')).toBeInTheDocument();
    fireEvent.click(within(sheet).getByRole('button', { name: 'Limpiar filtros' }));
    expect(onClear).toHaveBeenCalledTimes(1);
    fireEvent.click(within(sheet).getByRole('button', { name: 'Ver resultados' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('sin filtros activos no pinta insignia, chips ni el botón de limpiar', () => {
    render(
      <FilterSheet title="Filtros de prueba" search={<input aria-label="Buscar" />} chips={[]} onClear={vi.fn()}>
        <p>Controles</p>
      </FilterSheet>,
    );
    expect(screen.getByRole('button', { name: 'Filtros de prueba' })).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Filtros activos' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Filtros de prueba' }));
    expect(screen.queryByRole('button', { name: 'Limpiar filtros' })).not.toBeInTheDocument();
  });
});

describe('Filtros de Pedidos', () => {
  it('por debajo de lg usa la hoja y el chip quita el filtro de la dirección', async () => {
    withRouter('/orders?status=pending', <OrderFilters />);

    expect(screen.queryByRole('combobox', { name: 'Filtrar por estado del pedido' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Filtros de pedidos (1 activos)' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /^Quitar filtro:/ }));
    await waitFor(() => expect(screen.getByTestId('search')).not.toHaveTextContent('status='));
  });

  it('desde lg mantiene la tarjeta con los selectores visibles', () => {
    stubDesktop();
    withRouter('/orders', <OrderFilters />);
    expect(screen.getByRole('combobox', { name: 'Filtrar por estado del pedido' })).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Filtrar por estado de pago' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Filtros de pedidos/ })).not.toBeInTheDocument();
  });
});

describe('Filtros de Catálogo', () => {
  const props = {
    search: '',
    status: 'active',
    categoryId: '',
    collectionId: '',
    categories: [],
    collections: [],
    hasFilters: true,
    onSearch: vi.fn(),
    onCategory: vi.fn(),
    onCollection: vi.fn(),
  };

  it('por debajo de lg lleva los selectores a la hoja y el chip llama a onStatus vacío', () => {
    const onStatus = vi.fn();
    render(<CatalogFilters {...props} onStatus={onStatus} onClear={vi.fn()} />);

    expect(screen.queryByRole('combobox', { name: 'Filtrar por estado' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Filtros del catálogo (1 activos)' }));
    const sheet = screen.getByRole('dialog', { name: 'Filtros del catálogo' });
    expect(within(sheet).getByRole('combobox', { name: 'Filtrar por estado' })).toBeInTheDocument();
    expect(within(sheet).getByRole('combobox', { name: 'Filtrar por categoría' })).toBeInTheDocument();
    fireEvent.click(within(sheet).getByRole('button', { name: 'Ver resultados' }));

    fireEvent.click(screen.getByRole('button', { name: /^Quitar filtro:/ }));
    expect(onStatus).toHaveBeenCalledWith('');
  });

  it('desde lg mantiene la tarjeta con los selectores visibles', () => {
    stubDesktop();
    render(<CatalogFilters {...props} onStatus={vi.fn()} onClear={vi.fn()} />);
    expect(screen.getByRole('combobox', { name: 'Filtrar por estado' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Filtros del catálogo/ })).not.toBeInTheDocument();
  });
});

describe('Filtros de Reservas', () => {
  it('por debajo de lg el alcance «Todas» sale como chip y quitarlo vuelve a «Próximas»', () => {
    const onScopeChange = vi.fn();
    withRouter('/bookings', <BookingFilters scope="all" onScopeChange={onScopeChange} />);

    expect(screen.getByRole('button', { name: 'Filtros de reservas (1 activos)' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Quitar filtro: Todas' }));
    expect(onScopeChange).toHaveBeenCalledWith('upcoming');
  });

  it('por debajo de lg la hoja trae el alcance y las fechas, y las fechas salen como chips', async () => {
    withRouter('/bookings?from=2026-11-01', <BookingFilters scope="all" onScopeChange={vi.fn()} />);

    expect(screen.getByRole('button', { name: 'Quitar filtro: Desde 2026-11-01' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^Filtros de reservas/ }));
    const sheet = screen.getByRole('dialog', { name: 'Filtros de reservas' });
    expect(within(sheet).getByRole('group', { name: 'Periodo de la agenda' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Quitar filtro: Desde 2026-11-01' }));
    await waitFor(() => expect(screen.getByTestId('search')).not.toHaveTextContent('from='));
  });

  it('desde lg mantiene la tarjeta y no monta el alcance (vive en la barra de la lista)', () => {
    stubDesktop();
    withRouter('/bookings', <BookingFilters scope="upcoming" onScopeChange={vi.fn()} />);
    expect(screen.getByRole('combobox', { name: 'Estado' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Filtros de reservas/ })).not.toBeInTheDocument();
  });
});
