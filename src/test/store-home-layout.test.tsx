import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { StoreHomeLayout } from '@/shared/ui/commerce/templates/StoreHomeLayout';
import { HeroBanner } from '@/shared/ui/commerce/organisms/HeroBanner';
import { CategoryCard } from '@/shared/ui/commerce/molecules/CategoryCard';
import { StoreLogo } from '@/shared/ui/commerce/atoms/StoreLogo';
import { focalObjectPosition } from '@/shared/ui/commerce/atoms/appearanceImage.constants';
import { DS_SAMPLE_APPEARANCES, DS_SAMPLE_HOME_CATEGORIES, DS_SAMPLE_HOME_CONTACT } from '@/app/pages/designSystem/homeTemplateSamples.constants';
import { STORE_TEMPLATE_IDS, createAppearanceForTemplate, type StoreAppearance, type StoreTemplateId } from '@/shared/storefront-theme';

const GRID_MARKER = 'rejilla-de-productos';

const renderHome = (appearance: StoreAppearance, contact = DS_SAMPLE_HOME_CONTACT as typeof DS_SAMPLE_HOME_CONTACT | null) => {
  const renderFeatured = vi.fn((gridClassName: string) => <div data-testid={GRID_MARKER} className={gridClassName} />);
  const onExplore = vi.fn();
  const onCategory = vi.fn();
  const view = render(
    <MemoryRouter>
    <StoreHomeLayout
      appearance={appearance}
      businessName="Tienda de muestra"
      categories={DS_SAMPLE_HOME_CATEGORIES}
      contact={contact}
      renderFeatured={renderFeatured}
      policies={<p>Política de muestra</p>}
      onExplore={onExplore}
      onCategory={onCategory}
    />
    </MemoryRouter>,
  );
  return { ...view, renderFeatured, onExplore, onCategory };
};

const headings = (container: HTMLElement) => Array.from(container.querySelectorAll('h1, h2')).map((heading) => heading.textContent);

describe('StoreHomeLayout', () => {
  it('cada plantilla pinta un solo h1 con el titular del negocio (o el nombre si no hay titular)', () => {
    for (const id of STORE_TEMPLATE_IDS) {
      const { container, unmount } = renderHome(DS_SAMPLE_APPEARANCES[id]);
      expect(container.querySelectorAll('h1')).toHaveLength(1);
      unmount();
    }
    renderHome(createAppearanceForTemplate('essential'));
    expect(screen.getByRole('heading', { level: 1, name: 'Tienda de muestra' })).toBeInTheDocument();
  });

  it('esencial: portada compacta, categorías en tarjetas y rejilla de catálogo', () => {
    const { container, renderFeatured } = renderHome(DS_SAMPLE_APPEARANCES.essential);
    expect(headings(container)).toEqual(['Tienda de muestra', 'Categorías Destacadas', 'Productos Destacados']);
    expect(renderFeatured).toHaveBeenCalledWith(expect.stringContaining('lg:grid-cols-4'));
    expect(screen.queryByText('Cómo funciona')).not.toBeInTheDocument();
  });

  it('vitrina: la portada usa la imagen con su texto alternativo y aparece la historia del negocio', () => {
    const { container } = renderHome(DS_SAMPLE_APPEARANCES.showcase);
    expect(screen.getAllByRole('img', { name: 'Imagen de portada de muestra' }).length).toBeGreaterThan(0);
    expect(headings(container)).toContain('Hecho a mano');
    expect(screen.getByText('Un segundo párrafo de muestra.')).toBeInTheDocument();
  });

  it('servicios: pasos, contacto con enlaces reales y botón «Contactar» que lleva al contacto', () => {
    const scrollIntoView = vi.fn();
    const anchor = document.createElement('section');
    anchor.id = 'store-contact';
    anchor.scrollIntoView = scrollIntoView;
    document.body.append(anchor);

    const { container } = renderHome(DS_SAMPLE_APPEARANCES.services);
    expect(headings(container)).toContain('Servicios destacados');
    expect(container.querySelectorAll('ol > li')).toHaveLength(3);
    expect(screen.getByRole('link', { name: DS_SAMPLE_HOME_CONTACT.phone })).toHaveAttribute('href', `tel:${DS_SAMPLE_HOME_CONTACT.phone}`);
    expect(screen.getByRole('link', { name: DS_SAMPLE_HOME_CONTACT.email })).toHaveAttribute('href', `mailto:${DS_SAMPLE_HOME_CONTACT.email}`);

    fireEvent.click(screen.getByRole('button', { name: 'Contactar' }));
    expect(scrollIntoView).toHaveBeenCalled();
    anchor.remove();
  });

  it('una sección sin su texto o sin sus datos no se muestra', () => {
    const noSteps: StoreAppearance = { ...DS_SAMPLE_APPEARANCES.services, content: { ...DS_SAMPLE_APPEARANCES.services.content, steps: [] } };
    renderHome(noSteps, null);
    expect(screen.queryByText('Cómo funciona')).not.toBeInTheDocument();
    expect(screen.queryByText('Contacto')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Contactar' })).not.toBeInTheDocument();
  });

  it('las secciones apagadas no se pintan y el orden lo fija la plantilla', () => {
    const base = DS_SAMPLE_APPEARANCES.showcase;
    const appearance: StoreAppearance = { ...base, sections: base.sections.map((s) => (s.key === 'story' || s.key === 'categories' ? { ...s, enabled: false } : s)) };
    const { container } = renderHome(appearance);
    expect(headings(container)).toEqual(['Tienda de muestra', 'Productos Destacados']);
  });

  it('la densidad compacta usa menos separación entre secciones', () => {
    const base = createAppearanceForTemplate('essential');
    const compact = renderHome({ ...base, density: 'compact' });
    expect(compact.container.firstElementChild).toHaveClass('gap-8');
    compact.unmount();
    const comfortable = renderHome({ ...base, density: 'comfortable' });
    expect(comfortable.container.firstElementChild).toHaveClass('gap-12');
  });

  it('elegir una categoría y explorar llaman a las acciones recibidas', () => {
    const { onCategory, onExplore } = renderHome(DS_SAMPLE_APPEARANCES.showcase);
    fireEvent.click(screen.getByRole('link', { name: /Camisetas/ }));
    expect(onCategory).toHaveBeenCalledWith('camisetas');
    fireEvent.click(screen.getByRole('button', { name: /Explorar Catálogo/ }));
    expect(onExplore).toHaveBeenCalled();
  });
});

describe('Variantes de componentes', () => {
  it('HeroBanner image sin imagen cae al banner y con imagen aplica el punto focal', () => {
    const { rerender, container } = render(<HeroBanner variant="image" title="T" ctaLabel="Ir" onCta={() => undefined} />);
    expect(container.querySelector('img')).toBeNull();
    const image = { ...(DS_SAMPLE_APPEARANCES.showcase.hero as NonNullable<StoreAppearance['hero']>), focalX: 0.25, focalY: 0.75 };
    rerender(<HeroBanner variant="image" title="T" ctaLabel="Ir" onCta={() => undefined} image={image} />);
    expect(container.querySelector('img')).toHaveStyle({ objectPosition: '25% 75%' });
    expect(focalObjectPosition(image)).toBe('25% 75%');
  });

  it('CategoryCard chip y tile muestran nombre y conteo', () => {
    const { rerender } = render(<CategoryCard name="Gorras" count={5} onClick={() => undefined} variant="chip" />);
    expect(screen.getByRole('button', { name: /Gorras/ })).toHaveTextContent('5 productos');
    rerender(<CategoryCard name="Gorras" count={5} onClick={() => undefined} />);
    expect(screen.getByRole('button', { name: /Gorras/ })).toHaveTextContent('5 productos');
  });

  it('CategoryCard tile usa la imagen de la categoría y su texto alternativo', () => {
    render(
      <CategoryCard
        name="Gorras"
        count={5}
        image={{ url: 'https://cdn.ejemplo.co/gorras.webp', altText: 'Gorras de colores' }}
        onClick={() => undefined}
      />,
    );
    expect(screen.getByRole('img', { name: 'Gorras de colores' })).toHaveAttribute('src', 'https://cdn.ejemplo.co/gorras.webp');
  });

  it('StoreLogo muestra la imagen del negocio y, sin ella, su nombre', () => {
    const image = { url: 'https://cdn.ejemplo.co/logo.png', alt: 'Logo de muestra', width: 200, height: 60, focalX: 0.5, focalY: 0.5 };
    const { rerender } = render(<StoreLogo businessName="Tienda" fallbackLabel="Mi tienda" image={image} />);
    expect(screen.getByRole('img', { name: 'Logo de muestra' })).toBeInTheDocument();
    rerender(<StoreLogo businessName="Tienda" fallbackLabel="Mi tienda" />);
    expect(screen.getByText('Tienda')).toBeInTheDocument();
  });
});

const TEMPLATE_IDS_UNDER_TEST: readonly StoreTemplateId[] = STORE_TEMPLATE_IDS;
describe('Muestras del catálogo', () => {
  it('cada plantilla tiene una apariencia de muestra publicable', () => {
    expect(TEMPLATE_IDS_UNDER_TEST.every((id) => DS_SAMPLE_APPEARANCES[id].templateId === id)).toBe(true);
  });
});
