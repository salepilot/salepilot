// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AppProviders } from '@/app/providers';
import { DesignSystemPreview, DesignSystemShowcase } from '@/app/pages';

const renderShowcase = () =>
  render(
    <AppProviders>
      <MemoryRouter>
        <DesignSystemShowcase />
      </MemoryRouter>
    </AppProviders>,
  );

const renderPreview = (section: string) =>
  render(
    <AppProviders>
      <MemoryRouter initialEntries={[`/ui/preview?section=${section}`]}>
        <DesignSystemPreview />
      </MemoryRouter>
    </AppProviders>,
  );

describe('Catálogo de componentes: banco de pruebas', { timeout: 30_000 }, () => {
  afterEach(cleanup);

  it('shows the components in the page by default, with no frame', async () => {
    renderShowcase();
    expect(await screen.findByRole('heading', { name: /banco de pruebas/i })).toBeInTheDocument();
    expect(screen.queryByTitle(/vista previa del catálogo/i)).toBeNull();
  });

  it('opens an iframe with the real width of each screen size and the active section', async () => {
    renderShowcase();
    fireEvent.click(await screen.findByRole('button', { name: '360 px' }));
    const frame = screen.getByTitle(/vista previa del catálogo a 360 px/i);
    expect(frame).toHaveAttribute('width', '360');
    expect(frame.getAttribute('src')).toMatch(/ui\/preview\?section=foundations&disabled=false/);

    fireEvent.click(screen.getByRole('button', { name: '1536 px' }));
    expect(screen.getByTitle(/a 1536 px/i)).toHaveAttribute('width', '1536');
  });

  it('forces the disabled state and resets everything', async () => {
    renderShowcase();
    fireEvent.click(await screen.findByRole('button', { name: '768 px' }));
    fireEvent.click(screen.getByRole('button', { name: /deshabilitado/i }));
    expect(screen.getByTitle(/a 768 px/i).getAttribute('src')).toContain('disabled=true');

    fireEvent.click(screen.getByRole('button', { name: /restablecer banco de pruebas/i }));
    expect(screen.queryByTitle(/vista previa del catálogo/i)).toBeNull();
    expect(screen.getByRole('button', { name: /^normal$/i })).toHaveAttribute('aria-pressed', 'true');
  });

  it('renders the preview with the section and the disabled state from the address', async () => {
    const { container } = render(
      <AppProviders>
        <MemoryRouter initialEntries={['/ui/preview?section=actions&disabled=true']}>
          <DesignSystemPreview />
        </MemoryRouter>
      </AppProviders>,
    );
    expect(await screen.findByRole('heading', { level: 1, name: /vista previa de componentes/i })).toBeInTheDocument();
    expect(container.querySelector('fieldset')).toBeDisabled();
  });

  it('muestra organismos reales en vivo en la sección de la tienda y en la de navegación', async () => {
    renderPreview('store');
    expect(await screen.findByText('CartLines y CartSummary')).toBeInTheDocument();
    expect(screen.getByText('Camiseta básica')).toBeInTheDocument();
    expect(screen.getAllByText(/Total a pagar/i).length).toBeGreaterThan(0);
    cleanup();

    renderPreview('navigation');
    expect(await screen.findByRole('tab', { name: 'Segunda' })).toBeInTheDocument();
  });

  it('muestra en vivo los organismos de la tienda y del panel con datos de muestra', async () => {
    renderPreview('store');
    expect(await screen.findByText('StoreHeader y CategoryMenu')).toBeInTheDocument();
    expect(screen.getByText('ProductGrid y ProductCard')).toBeInTheDocument();
    expect((await screen.findAllByText('Gorra de lana')).length).toBeGreaterThan(0);
    // El pie y el aviso legal leen la configuración de muestra, no la de una tienda real.
    expect((await screen.findAllByText(/Tienda de muestra S.A.S./)).length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: /abrir asistente|asistente/i })).toBeInTheDocument();
    cleanup();

    renderPreview('feedback');
    expect(await screen.findByText('TrialStatus y TrialBanner')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /abrir pago del plan/i })).toBeInTheDocument();
  });
});
