import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Badge, DetailHeader, ListToolbar, PageHeader, PageShell } from '@/shared/ui';

describe('DetailHeader', () => {
  const renderHeader = (props: Partial<React.ComponentProps<typeof DetailHeader>> = {}) =>
    render(
      <MemoryRouter>
        <DetailHeader title="Pedido #1042" backFallback="/orders" backLabel="Volver a pedidos" {...props} />
      </MemoryRouter>,
    );

  it('puts the back control before the title, in the same row', () => {
    renderHeader();
    const back = screen.getByRole('button', { name: 'Volver a pedidos' });
    const heading = screen.getByRole('heading', { level: 1, name: 'Pedido #1042' });
    expect(back.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(back.closest('div')?.contains(heading)).toBe(true);
  });

  it('uses the common back label when none is given', () => {
    renderHeader({ backLabel: undefined });
    expect(screen.getByRole('button', { name: /volver/i })).toBeInTheDocument();
  });

  it('shows badges, subtitle and actions only when provided', () => {
    const { rerender } = renderHeader();
    expect(screen.queryByText('Pagado')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Editar' })).toBeNull();
    rerender(
      <MemoryRouter>
        <DetailHeader
          title="Pedido #1042"
          backFallback="/orders"
          badges={<Badge variant="success">Pagado</Badge>}
          subtitle="Registrado hoy"
          actions={<button type="button">Editar</button>}
        />
      </MemoryRouter>,
    );
    expect(screen.getByText('Pagado')).toBeInTheDocument();
    expect(screen.getByText('Registrado hoy')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Editar' })).toBeInTheDocument();
  });

  it('keeps the back control working and shows skeletons instead of the title while loading', () => {
    renderHeader({ isLoading: true, title: '', subtitle: 'No debe verse', actions: <button type="button">Editar</button> });
    expect(screen.getByRole('button', { name: 'Volver a pedidos' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 1 })).toBeNull();
    expect(screen.queryByText('No debe verse')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Editar' })).toBeNull();
  });

  it('makes the heading focusable by script so the screen can move focus to it', () => {
    const ref = React.createRef<HTMLHeadingElement>();
    renderHeader({ headingRef: ref });
    expect(ref.current).toBe(screen.getByRole('heading', { level: 1 }));
    expect(ref.current?.getAttribute('tabindex')).toBe('-1');
  });
});

describe('ListToolbar', () => {
  it('announces the count politely and renders the view controls', () => {
    render(
      <ListToolbar summary="Mostrando 12 pedidos">
        <button type="button">Vista</button>
      </ListToolbar>,
    );
    const summary = screen.getByText('Mostrando 12 pedidos');
    expect(summary).toHaveAttribute('aria-live', 'polite');
    expect(screen.getByRole('button', { name: 'Vista' })).toBeInTheDocument();
  });

  it('says it is loading instead of showing a false count', () => {
    render(<ListToolbar isLoading summary="Mostrando 0 pedidos" />);
    expect(screen.queryByText('Mostrando 0 pedidos')).toBeNull();
    expect(screen.getByText(/cargando/i)).toBeInTheDocument();
  });

  it('renders only the count when there are no controls', () => {
    const { container } = render(<ListToolbar summary="Mostrando 1 canal" />);
    expect(container.querySelectorAll('button')).toHaveLength(0);
    expect(screen.getByText('Mostrando 1 canal')).toBeInTheDocument();
  });
});

describe('PageHeader y PageShell', () => {
  it('shows the title, description and actions, with a focusable heading', () => {
    const ref = React.createRef<HTMLHeadingElement>();
    render(<PageHeader headingRef={ref} title="Pedidos" description="Gestiona tus ventas" actions={<button type="button">Crear</button>} />);
    expect(screen.getByRole('heading', { level: 1, name: 'Pedidos' })).toBe(ref.current);
    expect(ref.current?.getAttribute('tabindex')).toBe('-1');
    expect(screen.getByText('Gestiona tus ventas')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Crear' })).toBeInTheDocument();
  });

  it('PageShell announces loading once and never shows the raw error message', () => {
    const { rerender } = render(
      <PageShell title="Ayuda" isLoading>
        <p>contenido</p>
      </PageShell>,
    );
    expect(screen.getAllByRole('status')).toHaveLength(1);
    rerender(
      <PageShell title="Ayuda" error={new Error('stack trace interno')}>
        <p>contenido</p>
      </PageShell>,
    );
    expect(screen.queryByText(/stack trace interno/)).toBeNull();
    expect(screen.getByRole('alert')).toBeInTheDocument();
  });
});
