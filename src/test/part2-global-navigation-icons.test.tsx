// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { createTestQueryClient } from './test-utils';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { DesktopSidebar } from '@/app/layouts/DesktopSidebar';
import { NAV_ITEMS } from '@/app/layouts/navigation';
import { CartIndicator } from '@/shared/ui/commerce/molecules/CartIndicator';
import { BOOKING_ACTIVATION_KEY } from '@/shared/commerce';

describe('Parte 2: iconografía de la navegación global', () => {
  it('cada enlace del menú lateral lleva un icono decorativo junto a su texto', () => {
    const client = createTestQueryClient();
    client.setQueryData(BOOKING_ACTIVATION_KEY, { sellsServices: true, isDeclared: true });
    render(
      <QueryClientProvider client={client}><MemoryRouter initialEntries={['/orders']}>
        <DesktopSidebar isOpen onToggle={vi.fn()} pathname="/orders" isRoleAllowed={() => true} />
      </MemoryRouter></QueryClientProvider>,
    );
    const navigation = screen.getByRole('navigation', { name: 'Navegación principal de escritorio' });
    const links = Array.from(navigation.querySelectorAll('a'));
    expect(links).toHaveLength(NAV_ITEMS.length);
    links.forEach((link) => {
      expect(link.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    });
  });

  it('el botón de colapsar tiene nombre accesible y área táctil de 44 px', () => {
    render(
      <QueryClientProvider client={createTestQueryClient()}><MemoryRouter>
        <DesktopSidebar isOpen onToggle={vi.fn()} pathname="/" isRoleAllowed={() => true} />
      </MemoryRouter></QueryClientProvider>,
    );
    const button = screen.getByRole('button', { name: /contraer|colapsar/i });
    expect(button).toHaveClass('min-h-11', 'min-w-11');
  });

  it('el indicador del carrito expone el conteo por texto y su icono es decorativo', () => {
    const { container } = render(<CartIndicator count={3} />);
    expect(screen.getByRole('button', { name: /3/ })).toBeInTheDocument();
    expect(container.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
  });
});
