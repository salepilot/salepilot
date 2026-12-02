import { fireEvent, render, screen, within } from '@testing-library/react';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { DesktopSidebar } from '@/app/layouts/DesktopSidebar';
import { BOOKING_ACTIVATION_KEY } from '@/shared/commerce';

const clientWith = (sellsServices: boolean) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(BOOKING_ACTIVATION_KEY, { sellsServices, isDeclared: true });
  return client;
};

const renderSidebar = (pathname = '/orders', isOpen = true, sellsServices = true) =>
  render(
    <QueryClientProvider client={clientWith(sellsServices)}>
      <MemoryRouter initialEntries={[pathname]}>
        <DesktopSidebar isOpen={isOpen} onToggle={vi.fn()} pathname={pathname} isRoleAllowed={() => true} />
      </MemoryRouter>
    </QueryClientProvider>,
  );

describe('DesktopSidebar', () => {
  it('oculta la Agenda si el negocio no vende servicios', () => {
    renderSidebar('/orders', true, false);

    const navigation = screen.getByRole('navigation', { name: 'Navegación principal de escritorio' });
    const links = within(navigation).getAllByRole('link').map((link) => link.textContent?.trim());
    expect(links).toContain('Pedidos');
    expect(links).not.toContain('Agenda');
  });

  it('agrupa los enlaces en Operación, Negocio y Sistema', () => {
    renderSidebar();

    const navigation = screen.getByRole('navigation', { name: 'Navegación principal de escritorio' });
    const groups = within(navigation).getAllByRole('list');
    expect(groups.map((group) => group.getAttribute('aria-labelledby'))).toEqual([
      'sidebar-group-operation',
      'sidebar-group-business',
      'sidebar-group-system',
    ]);
    expect(within(groups[0]!).getAllByRole('link').map((link) => link.textContent?.trim())).toEqual([
      'Inicio',
      'Chats',
      'Pedidos',
      'Agenda',
      'Contactos',
    ]);
    expect(within(groups[1]!).getAllByRole('link').map((link) => link.textContent?.trim())).toEqual([
      'Catálogo',
      'Tienda',
      'BotIA',
      'Canales',
      'Equipo',
    ]);
    expect(navigation.querySelector('a[href="/help"]')).not.toBeNull();
    expect(navigation.querySelector('a[href="/health"]')).toBeNull();
    expect(navigation).toHaveClass('overflow-y-auto', 'overscroll-contain');
  });

  it('muestra los títulos de sección y usa w-64 al expandir', () => {
    renderSidebar();

    expect(screen.getByText('Operación')).toHaveClass('uppercase');
    expect(screen.getByRole('complementary')).toHaveClass('w-64', 'transition-all', 'duration-300');
  });

  it('colapsado usa w-20, oculta títulos y nombres y deja los iconos centrados', () => {
    renderSidebar('/orders', false);

    expect(screen.getByRole('complementary')).toHaveClass('w-20');
    expect(screen.getByText('Operación')).toHaveClass('sr-only');
    const ordersLink = screen.getByRole('link', { name: 'Pedidos' });
    expect(ordersLink).toHaveClass('justify-center', 'min-h-11');
    expect(ordersLink.textContent).toBe('');
    expect(ordersLink.querySelector('svg')).not.toBeNull();
  });

  it('colapsado muestra un tooltip con el nombre al pasar el cursor', () => {
    renderSidebar('/orders', false);

    fireEvent.mouseEnter(screen.getByRole('link', { name: 'Pedidos' }));
    expect(screen.getByRole('tooltip')).toHaveTextContent('Pedidos');
  });

  it('marca la ruta activa con aria-current y los tokens de marca', () => {
    renderSidebar('/orders');

    const active = screen.getByRole('link', { name: 'Pedidos' });
    expect(active).toHaveAttribute('aria-current', 'page');
    expect(active).toHaveClass('bg-[var(--color-primary-light)]', 'text-[var(--color-primary)]');
  });

  it('expandido indica con una insignia que el Bot usa IA', () => {
    renderSidebar();

    expect(screen.getByRole('link', { name: 'Bot, Asistente de IA' })).toBeVisible();
  });

  it('colapsado el Bot muestra un punto y no el texto de la insignia', () => {
    renderSidebar('/orders', false);

    const botLink = screen.getByRole('link', { name: 'Bot, Asistente de IA' });
    expect(botLink.textContent).toBe('');
    expect(botLink.querySelector('span[aria-hidden="true"].rounded-full')).not.toBeNull();
  });

  it('fills its parent height instead of extending one viewport below the banners', () => {
    renderSidebar();

    const sidebar = screen.getByRole('complementary');
    expect(sidebar).toHaveClass('h-full');
    expect(sidebar).not.toHaveClass('h-[100dvh]');
  });

  it('se muestra desde el breakpoint de escritorio (lg)', () => {
    renderSidebar();

    expect(screen.getByRole('complementary')).toHaveClass('hidden', 'lg:flex');
  });

  it('moves the collapse control into the brand header', () => {
    renderSidebar();

    const collapseButton = screen.getByRole('button', { name: 'Colapsar menú lateral' });
    expect(collapseButton.closest('div')).toHaveClass('h-16');
    expect(screen.getByRole('link', { name: 'SalePilot' }).querySelector('img[src="/assets/brand/salepilot-full-light.png"]')).not.toBeNull();
  });

  it('el control de colapsar usa el icono de panel y el de expandir lo revela al enfocar', () => {
    const { unmount } = renderSidebar();
    expect(screen.getByRole('button', { name: 'Colapsar menú lateral' }).querySelector('svg.lucide-panel-left-close')).not.toBeNull();
    unmount();

    renderSidebar('/orders', false);
    const expandButton = screen.getByRole('button', { name: 'Expandir menú lateral' });
    expect(expandButton.querySelector('svg.lucide-panel-left-open')).not.toBeNull();
    expect(screen.getByRole('complementary')).toHaveClass('border-r');
  });

  it('colapsado ofrece el botón de expandir con la marca', () => {
    renderSidebar('/orders', false);

    const expandButton = screen.getByRole('button', { name: 'Expandir menú lateral' });
    expect(expandButton.querySelector('img[src="/assets/brand/salepilot-mark-light.png"]')).not.toBeNull();
    expect(expandButton.closest('div')).toHaveClass('h-16');
  });

  it('colapsado muestra siempre el icono de expandir y revela la marca solo al enfocar', () => {
    renderSidebar('/orders', false);

    const expandButton = screen.getByRole('button', { name: 'Expandir menú lateral' });
    const openIcon = expandButton.querySelector('svg.lucide-panel-left-open');
    expect(openIcon).not.toBeNull();
    expect(openIcon).not.toHaveClass('opacity-0');

    const mark = expandButton.querySelector('img[src="/assets/brand/salepilot-mark-light.png"]');
    expect(mark?.parentElement?.className).toContain('opacity-0');
  });

  it('los controles de colapsar y expandir apuntan con aria-controls a la barra lateral', () => {
    renderSidebar();

    const collapseButton = screen.getByRole('button', { name: 'Colapsar menú lateral' });
    expect(collapseButton).toHaveAttribute('aria-controls', 'app-sidebar');
    expect(screen.getByRole('complementary')).toHaveAttribute('id', 'app-sidebar');
  });
});
