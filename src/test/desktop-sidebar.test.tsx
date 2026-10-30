import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { DesktopSidebar } from '@/app/layouts/DesktopSidebar';

const renderSidebar = (pathname = '/orders') =>
  render(
    <MemoryRouter initialEntries={[pathname]}>
      <DesktopSidebar
        isOpen
        onToggle={vi.fn()}
        pathname={pathname}
        isRoleAllowed={() => true}
      />
    </MemoryRouter>,
  );

describe('DesktopSidebar', () => {
  it('shows links in one continuous list without group headings', () => {
    renderSidebar();

    expect(screen.queryByRole('button', { name: /ventas|automatización|administración/i })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Pedidos' })).toBeVisible();
  });

  it('shows every route in one continuous scrollable navigation list', () => {
    renderSidebar();

    const navigation = screen.getByRole('navigation', { name: 'Navegación principal de escritorio' });
    const links = Array.from(navigation.querySelectorAll('a')).map((link) => link.textContent?.trim());

    expect(links.slice(0, 10)).toEqual([
      'Inicio',
      'Chats',
      'Pedidos',
      'Contactos',
      'Catálogo',
      'Tienda',
      'Bot',
      'Canales',
      'Equipo',
      'Plan',
    ]);
    expect(navigation).toHaveClass('overflow-y-auto', 'overscroll-contain');
    expect(navigation.querySelector('a[href="/help"]')).not.toBeNull();
    expect(navigation.querySelector('a[href="/health"]')).not.toBeNull();
    expect(navigation.querySelectorAll('ul')).toHaveLength(1);
  });

  it('keeps route icons available while the whole sidebar is collapsed', () => {
    render(
      <MemoryRouter initialEntries={['/orders']}>
        <DesktopSidebar
          isOpen={false}
          onToggle={vi.fn()}
          pathname="/orders"
          isRoleAllowed={() => true}
        />
      </MemoryRouter>,
    );

    expect(screen.getByRole('link', { name: 'Pedidos' })).toBeVisible();
    expect(screen.getByRole('navigation', { name: 'Navegación principal de escritorio' })).toHaveClass('overflow-y-auto');
  });

  it('fills its parent height instead of extending one viewport below the banners', () => {
    renderSidebar();

    const sidebar = screen.getByRole('complementary');
    expect(sidebar).toHaveClass('h-full');
    expect(sidebar).not.toHaveClass('h-[100dvh]');
  });

  it('se muestra solo desde el breakpoint de escritorio (lg)', () => {
    renderSidebar();

    const sidebar = screen.getByRole('complementary');
    expect(sidebar).toHaveClass('hidden', 'lg:flex');
  });

  it('moves the collapse control into the brand header', () => {
    renderSidebar();

    const collapseButton = screen.getByRole('button', { name: 'Colapsar menú lateral' });
    expect(collapseButton.closest('div')).toHaveClass('h-16');
    expect(screen.getByRole('link', { name: 'SalePilot' }).querySelector('img[src="/assets/brand/salepilot-full-light.png"]')).not.toBeNull();
    expect(screen.queryByRole('button', { name: 'Colapsar menú' })).not.toBeInTheDocument();
  });

  it('uses compact navigation targets and icons in collapsed mode', () => {
    render(
      <MemoryRouter initialEntries={['/orders']}>
        <DesktopSidebar
          isOpen={false}
          onToggle={vi.fn()}
          pathname="/orders"
          isRoleAllowed={() => true}
        />
      </MemoryRouter>,
    );

    const ordersLink = screen.getByRole('link', { name: 'Pedidos' });
    expect(ordersLink).toHaveClass('min-h-[30px]');
    expect(ordersLink.querySelector('svg')).toHaveClass('w-[17.6px]', 'h-[17.6px]');
    const expandButton = screen.getByRole('button', { name: 'Expandir menú lateral' });
    expect(expandButton.querySelector('img[src="/assets/brand/salepilot-mark-light.png"]')).not.toBeNull();
    expect(expandButton.closest('div')).toHaveClass('h-16');
  });
});
