import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import {
  MemoryRouter,
  Outlet,
  Route,
  Routes,
  useNavigate,
} from 'react-router-dom';
import { useRef } from 'react';
import { useHistoryScrollRestoration } from '../useHistoryScrollRestoration';

const ScrollLayout = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  useHistoryScrollRestoration(containerRef);

  return (
    <div ref={containerRef} data-testid="scroller">
      <Outlet />
    </div>
  );
};

const ListPage = () => {
  const navigate = useNavigate();

  return (
    <div>
      <h1>Lista</h1>
      <button type="button" onClick={() => navigate('/detail')}>Abrir detalle</button>
      <button type="button" onClick={() => navigate(1)}>Adelante</button>
    </div>
  );
};

const DetailPage = () => {
  const navigate = useNavigate();

  return (
    <div>
      <h1>Detalle</h1>
      <button type="button" onClick={() => navigate(-1)}>Atrás</button>
    </div>
  );
};

const renderApp = () =>
  render(
    <MemoryRouter initialEntries={['/list']}>
      <Routes>
        <Route element={<ScrollLayout />}>
          <Route path="/list" element={<ListPage />} />
          <Route path="/detail" element={<DetailPage />} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );

/** jsdom no calcula scroll: se simulan dimensiones y una posición real. */
const makeScrollable = (element: HTMLElement) => {
  let scrollTop = 0;
  Object.defineProperty(element, 'scrollTop', {
    configurable: true,
    get: () => scrollTop,
    set: (value: number) => {
      scrollTop = value;
    },
  });
  Object.defineProperty(element, 'scrollHeight', { configurable: true, get: () => 1000 });
  Object.defineProperty(element, 'clientHeight', { configurable: true, get: () => 100 });
};

describe('useHistoryScrollRestoration', () => {
  it('reinicia arriba al navegar y restaura la posición al volver', async () => {
    renderApp();
    const scroller = screen.getByTestId('scroller') as HTMLElement;
    makeScrollable(scroller);

    scroller.scrollTop = 420;
    fireEvent.scroll(scroller);

    fireEvent.click(screen.getByRole('button', { name: 'Abrir detalle' }));
    expect(await screen.findByRole('heading', { name: 'Detalle' })).toBeInTheDocument();
    await waitFor(() => expect(scroller.scrollTop).toBe(0));

    scroller.scrollTop = 180;
    fireEvent.scroll(scroller);

    fireEvent.click(screen.getByRole('button', { name: 'Atrás' }));
    expect(await screen.findByRole('heading', { name: 'Lista' })).toBeInTheDocument();
    await waitFor(() => expect(scroller.scrollTop).toBe(420));
  });

  it('también restaura al avanzar en el historial', async () => {
    renderApp();
    const scroller = screen.getByTestId('scroller') as HTMLElement;
    makeScrollable(scroller);

    scroller.scrollTop = 300;
    fireEvent.scroll(scroller);

    fireEvent.click(screen.getByRole('button', { name: 'Abrir detalle' }));
    expect(await screen.findByRole('heading', { name: 'Detalle' })).toBeInTheDocument();

    scroller.scrollTop = 90;
    fireEvent.scroll(scroller);

    fireEvent.click(screen.getByRole('button', { name: 'Atrás' }));
    expect(await screen.findByRole('heading', { name: 'Lista' })).toBeInTheDocument();
    await waitFor(() => expect(scroller.scrollTop).toBe(300));

    fireEvent.click(screen.getByRole('button', { name: 'Adelante' }));
    expect(await screen.findByRole('heading', { name: 'Detalle' })).toBeInTheDocument();
    await waitFor(() => expect(scroller.scrollTop).toBe(90));
  });
});
