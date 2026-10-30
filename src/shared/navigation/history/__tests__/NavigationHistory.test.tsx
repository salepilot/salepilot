import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { Link, MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { BackButton } from '@/shared/ui';
import { NavigationHistoryProvider, useBackNavigation } from '../NavigationHistory';

const ListPage = () => {
  const location = useLocation();

  return (
    <div>
      <h1>Lista</h1>
      <p>{`query:${location.search}`}</p>
      <Link to="/orders/1">Abrir pedido</Link>
    </div>
  );
};

const DetailPage = () => {
  const { canGoBack, previous } = useBackNavigation();

  return (
    <div>
      <h1>Detalle</h1>
      <p>{canGoBack ? 'con historial' : 'sin historial'}</p>
      <p>{`anterior:${previous?.pathname ?? 'ninguna'}`}</p>
      <BackButton fallback="/orders" label="Volver a pedidos" />
    </div>
  );
};

const renderAt = (initialEntries: string[]) =>
  render(
    <MemoryRouter initialEntries={initialEntries}>
      <NavigationHistoryProvider>
        <Routes>
          <Route path="/orders" element={<ListPage />} />
          <Route path="/orders/:id" element={<DetailPage />} />
          <Route path="/" element={<ListPage />} />
        </Routes>
      </NavigationHistoryProvider>
    </MemoryRouter>,
  );

describe('useBackNavigation', () => {
  it('vuelve a la pantalla anterior conservando su query', async () => {
    renderAt(['/orders?status=open']);

    fireEvent.click(screen.getByRole('link', { name: 'Abrir pedido' }));

    expect(await screen.findByRole('heading', { name: 'Detalle' })).toBeInTheDocument();
    expect(screen.getByText('con historial')).toBeInTheDocument();
    expect(screen.getByText('anterior:/orders')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Volver a pedidos' }));

    expect(await screen.findByRole('heading', { name: 'Lista' })).toBeInTheDocument();
    expect(screen.getByText('query:?status=open')).toBeInTheDocument();
  });

  it('usa la ruta padre cuando no hay historial interno (enlace directo)', async () => {
    renderAt(['/orders/1']);

    expect(screen.getByText('sin historial')).toBeInTheDocument();
    expect(screen.getByText('anterior:ninguna')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Volver a pedidos' }));

    expect(await screen.findByRole('heading', { name: 'Lista' })).toBeInTheDocument();
    expect(screen.getByText('query:')).toBeInTheDocument();
  });

  it('después del respaldo, el nuevo detalle vuelve a tener historial', async () => {
    renderAt(['/orders/1']);

    fireEvent.click(screen.getByRole('button', { name: 'Volver a pedidos' }));
    expect(await screen.findByRole('heading', { name: 'Lista' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('link', { name: 'Abrir pedido' }));
    expect(await screen.findByText('con historial')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Volver a pedidos' }));
    expect(await screen.findByRole('heading', { name: 'Lista' })).toBeInTheDocument();
  });
});
