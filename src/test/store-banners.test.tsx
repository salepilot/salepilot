import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider, useMutation } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { db } from '@/mocks/db';
import { AppearanceEditorPage } from '@/features/store-settings';
import { createAppearanceFormSchema } from '@/features/store-settings/model/appearanceForm';
import { BannersBlock } from '@/shared/ui/commerce/organisms/BannersBlock';
import { PromoBanner } from '@/shared/ui/commerce/organisms/PromoBanner';
import { bannerHref } from '@/shared/ui/commerce/organisms/banners.constants';
import { StoreHomeLayout } from '@/shared/ui/commerce/templates/StoreHomeLayout';
import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import {
  CONTENT_LIMITS,
  STOREFRONT_LAYOUT_IDS,
  STOREFRONT_LAYOUTS,
  createAppearanceForLayout,
  findBannerCopyIssue,
  storeAppearanceSchema,
  type StoreAppearance,
  type StoreBanner,
} from '@/shared/storefront-theme';
import { TestDataRouter } from './TestDataRouter';

// jsdom no decodifica imágenes ni dibuja en canvas: el editor se sustituye por uno que aplica el archivo tal cual.
vi.mock('@/shared/ui/organisms/imageEditor/ImageEditorDialog', () => ({
  ImageEditorDialog: ({ isOpen, source, onApply }: { isOpen: boolean; source: File | string | null; onApply: (file: File) => void }) =>
    isOpen && source instanceof File ? <button type="button" onClick={() => onApply(source)}>Usar imagen</button> : null,
}));

vi.mock('@/shared/session', () => ({
  useSession: () => ({
    user: { id: 'usr_1', email: 'a@b.co', fullName: 'Ana', role: 'owner', tenantId: 'tenant_1' },
    isAuthenticated: true,
  }),
}));

// jsdom y el fetch de Node no comparten FormData: la subida se simula en el hook.
vi.mock('@/features/store-settings/api/useAppearanceImage', () => ({
  useUploadAppearanceImage: () =>
    useMutation({
      mutationFn: async ({ file, kind }: { file: File; kind: string }) => ({
        url: `https://cdn.ejemplo.co/tienda/${kind}/${file.name}`,
        width: 1600,
        height: 600,
      }),
    }),
  useAppearanceMediaLibrary: () => ({ data: [], isLoading: false, error: null, refetch: () => undefined }),
}));

const SLOW = { timeout: 12000 };
const newClient = () => new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } } });

const stubDesktop = () => {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: true,
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(() => false),
  }));
  URL.createObjectURL = vi.fn(() => 'blob:vista-previa');
  URL.revokeObjectURL = vi.fn();
};

const IMAGE = { url: 'https://cdn.ejemplo.co/tienda/banner/a.webp', alt: 'Estantería con juguetes de madera', width: 1600, height: 600, focalX: 0.5, focalY: 0.5 };
const TEXT_BANNER: StoreBanner = { style: 'text', title: 'Envíos a todo el país', text: 'Consulta tiempos y costos antes de pagar.', ctaLabel: 'Ver el catálogo', ctaTarget: 'catalog', image: null };
const IMAGE_TEXT_BANNER: StoreBanner = { style: 'image_text', title: 'Nueva colección', text: null, ctaLabel: 'Ver todo', ctaTarget: 'catalog', image: IMAGE };
const IMAGE_BANNER: StoreBanner = { style: 'image', title: null, text: null, ctaLabel: null, ctaTarget: 'shipping', image: IMAGE };

const inRouter = (node: React.ReactNode) => <MemoryRouter>{node}</MemoryRouter>;

/** Apariencia válida del servidor con los banners dados (estructura promocional, donde la sección está activa). */
const appearanceWith = (banners: StoreBanner[]): StoreAppearance => ({ ...createAppearanceForLayout('promotional_retail'), banners });

afterEach(() => cleanup());

describe('Banners (P14): cupos y disposición', () => {
  it('sin banners no se pinta nada', () => {
    const { container } = render(inRouter(<BannersBlock items={[]} />));
    expect(container).toBeEmptyDOMElement();
  });

  it.each([
    [1, RESPONSIVE_GRID.storeBannersOne],
    [2, RESPONSIVE_GRID.storeBannersTwo],
    [3, RESPONSIVE_GRID.storeBannersThree],
  ])('con %i banner(es) usa la receta de rejilla que le corresponde y los muestra todos a la vez', (count, recipe) => {
    const items = Array.from({ length: count }, (_, index) => ({ ...TEXT_BANNER, title: `Banner ${index + 1}` }));
    render(inRouter(<BannersBlock items={items} />));
    expect(screen.getByTestId('banners-block')).toHaveClass(...recipe.split(' '));
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(count);
  });

  it('es estático: sin rotación, sin región en vivo y sin controles de carrusel', () => {
    render(inRouter(<BannersBlock items={[TEXT_BANNER, IMAGE_TEXT_BANNER, IMAGE_BANNER]} />));
    expect(document.querySelector('[aria-live]')).toBeNull();
    expect(document.querySelector('[aria-roledescription="carousel"]')).toBeNull();
    expect(screen.queryByRole('button', { name: /(siguiente|anterior|pausa|reproducir)/i })).not.toBeInTheDocument();
  });

  it('el contrato admite como máximo 3 banners', () => {
    const base = appearanceWith([]);
    const four = Array.from({ length: CONTENT_LIMITS.bannerItems + 1 }, () => TEXT_BANNER);
    expect(storeAppearanceSchema.safeParse({ ...base, banners: four }).success).toBe(false);
    expect(storeAppearanceSchema.safeParse({ ...base, banners: four.slice(0, CONTENT_LIMITS.bannerItems) }).success).toBe(true);
  });

  it('una apariencia anterior, sin la lista, se completa con ninguna', () => {
    const legacy = Object.fromEntries(Object.entries(appearanceWith([])).filter(([key]) => key !== 'banners'));
    const parsed = storeAppearanceSchema.parse(legacy);
    expect(parsed.banners).toEqual([]);
  });
});

describe('Banners (P14): los tres estilos', () => {
  it('solo texto: titular h2, texto y un botón que lleva al catálogo', () => {
    render(inRouter(<PromoBanner banner={TEXT_BANNER} />));
    expect(screen.getByRole('heading', { level: 2, name: 'Envíos a todo el país' })).toBeInTheDocument();
    expect(screen.getByText('Consulta tiempos y costos antes de pagar.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /ver el catálogo/i })).toHaveAttribute('href', bannerHref('catalog'));
  });

  it('imagen con texto: la foto es decorativa porque el texto ya dice lo importante, y hay capa de contraste', () => {
    const { container } = render(inRouter(<PromoBanner banner={IMAGE_TEXT_BANNER} />));
    expect(screen.getByRole('heading', { level: 2, name: 'Nueva colección' })).toBeInTheDocument();
    expect(container.querySelector('img')).toHaveAttribute('alt', '');
    expect(container.querySelector('[aria-hidden="true"].bg-gradient-to-t')).not.toBeNull();
  });

  it('imagen con texto pero sin foto (aún no subida o rota) se ve como solo texto', () => {
    const { container } = render(inRouter(<PromoBanner banner={{ ...IMAGE_TEXT_BANNER, image: null }} />));
    expect(container.querySelector('img')).toBeNull();
    expect(screen.getByRole('heading', { level: 2, name: 'Nueva colección' })).toBeInTheDocument();
  });

  it('solo imagen con destino: toda la tarjeta es un enlace y su nombre es el texto alternativo', () => {
    render(inRouter(<PromoBanner banner={IMAGE_BANNER} />));
    const link = screen.getByRole('link', { name: IMAGE.alt });
    expect(link).toHaveAttribute('href', bannerHref('shipping'));
    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
  });

  it('solo imagen sin destino: no es un enlace y conserva su nombre accesible', () => {
    render(inRouter(<PromoBanner banner={{ ...IMAGE_BANNER, ctaTarget: null }} />));
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.getByLabelText(IMAGE.alt)).toBeInTheDocument();
  });

  it('un banner vacío no deja un hueco en la página', () => {
    const empty: StoreBanner = { style: 'text', title: null, text: null, ctaLabel: null, ctaTarget: null, image: null };
    const { container } = render(inRouter(<PromoBanner banner={empty} />));
    expect(container.querySelector('h2')).toBeNull();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it('un botón sin texto no se pinta aunque tenga destino', () => {
    render(inRouter(<PromoBanner banner={{ ...TEXT_BANNER, ctaLabel: null }} />));
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });
});

describe('Banners (P14): destinos internos', () => {
  it('el catálogo lleva a la búsqueda y cada política a su página', () => {
    expect(bannerHref('catalog')).toBe('/search');
    expect(bannerHref('shipping')).toBe('/politicas/shipping');
    expect(bannerHref('returns')).toBe('/politicas/returns');
  });

  it('el contrato rechaza un destino que no sea interno', () => {
    const base = appearanceWith([]);
    const external = { ...TEXT_BANNER, ctaTarget: 'https://ejemplo.com/oferta' };
    expect(storeAppearanceSchema.safeParse({ ...base, banners: [external] }).success).toBe(false);
    const script = { ...TEXT_BANNER, ctaTarget: 'javascript:alert(1)' };
    expect(storeAppearanceSchema.safeParse({ ...base, banners: [script] }).success).toBe(false);
  });
});

describe('Banners (P14): honestidad comercial', () => {
  it.each(['Llévalo por $ 19.900', 'Hasta 30% de descuento', '50 % off en todo', '15.000 pesos menos', 'Desde 20 mil COP'])('rechaza precios y descuentos escritos a mano: %s', (copy) => {
    expect(findBannerCopyIssue(copy)).toBe('price');
  });

  it.each(['Solo por hoy', 'Últimas unidades', 'Últimas horas', 'Apresúrate', 'No te lo pierdas', 'Oferta relámpago', 'Se acaba mañana'])('rechaza la urgencia artificial: %s', (copy) => {
    expect(findBannerCopyIssue(copy)).toBe('urgency');
  });

  it.each(['Envíos a todo el país', 'Nueva colección de temporada', 'Mira el catálogo completo', null, ''])('acepta un texto neutro: %s', (copy) => {
    expect(findBannerCopyIssue(copy)).toBeNull();
  });

  it('el contrato también lo rechaza, no solo el formulario', () => {
    const base = appearanceWith([]);
    expect(storeAppearanceSchema.safeParse({ ...base, banners: [{ ...TEXT_BANNER, title: 'Todo a $ 9.900' }] }).success).toBe(false);
    expect(storeAppearanceSchema.safeParse({ ...base, banners: [{ ...TEXT_BANNER, text: 'Solo por hoy' }] }).success).toBe(false);
    expect(storeAppearanceSchema.safeParse({ ...base, banners: [TEXT_BANNER] }).success).toBe(true);
  });

  it('respeta los largos del contrato', () => {
    const base = appearanceWith([]);
    expect(storeAppearanceSchema.safeParse({ ...base, banners: [{ ...TEXT_BANNER, title: 'a'.repeat(CONTENT_LIMITS.bannerTitle + 1) }] }).success).toBe(false);
    expect(storeAppearanceSchema.safeParse({ ...base, banners: [{ ...TEXT_BANNER, text: 'a'.repeat(CONTENT_LIMITS.bannerText + 1) }] }).success).toBe(false);
    expect(storeAppearanceSchema.safeParse({ ...base, banners: [{ ...TEXT_BANNER, ctaLabel: 'a'.repeat(CONTENT_LIMITS.bannerCta + 1) }] }).success).toBe(false);
  });
});

describe('Banners (P14): reglas del formulario', () => {
  const schema = createAppearanceFormSchema((key) => key);
  const issuesFor = (banners: StoreBanner[]) => {
    const result = schema.safeParse(appearanceWith(banners));
    return result.success ? [] : result.error.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message }));
  };

  it('un banner completo es válido', () => {
    expect(issuesFor([TEXT_BANNER, IMAGE_TEXT_BANNER, IMAGE_BANNER])).toEqual([]);
  });

  it('exige una foto o un texto', () => {
    const empty: StoreBanner = { style: 'text', title: null, text: null, ctaLabel: null, ctaTarget: null, image: null };
    expect(issuesFor([empty]).map((issue) => issue.message)).toContain('storeSettings.appearanceContent.errBannerEmpty');
  });

  it('«solo imagen» exige foto', () => {
    expect(issuesFor([{ ...IMAGE_BANNER, image: null }]).map((issue) => issue.message)).toContain('storeSettings.appearanceContent.errBannerEmpty');
  });

  it('la foto exige texto alternativo', () => {
    const noAlt = { ...IMAGE_BANNER, image: { ...IMAGE, alt: '' } };
    expect(issuesFor([noAlt]).map((issue) => issue.path)).toContain('banners.0.image.alt');
  });

  it('el botón necesita texto y destino a la vez, o ninguno', () => {
    expect(issuesFor([{ ...TEXT_BANNER, ctaTarget: null }]).map((issue) => issue.path)).toContain('banners.0.ctaLabel');
    expect(issuesFor([{ ...TEXT_BANNER, ctaLabel: null }]).map((issue) => issue.path)).toContain('banners.0.ctaLabel');
    expect(issuesFor([{ ...TEXT_BANNER, ctaLabel: null, ctaTarget: null }])).toEqual([]);
  });

  it('señala el campo que lleva precios o urgencia', () => {
    expect(issuesFor([{ ...TEXT_BANNER, title: 'Todo a $ 9.900' }]).map((issue) => issue.path)).toContain('banners.0.title');
    expect(issuesFor([{ ...TEXT_BANNER, text: 'Últimas unidades' }]).map((issue) => issue.path)).toContain('banners.0.text');
  });
});

describe('Banners (P14): activación y orden en cada estructura', () => {
  it('todas las estructuras ofrecen la sección y solo la promocional la trae activa', () => {
    STOREFRONT_LAYOUT_IDS.forEach((id) => {
      const section = STOREFRONT_LAYOUTS[id].sections.find((item) => item.key === 'banners');
      expect(section, id).toBeDefined();
      expect(section?.required, id).toBe(false);
      expect(section?.enabledByDefault, id).toBe(id === 'promotional_retail');
    });
  });

  it('una apariencia nueva incluye la sección en su lista y los banners vacíos', () => {
    const appearance = createAppearanceForLayout('editorial_magazine');
    expect(appearance.sections.find((item) => item.key === 'banners')).toEqual({ key: 'banners', enabled: false });
    expect(appearance.banners).toEqual([]);
  });

  const homeProps = {
    businessName: 'Tienda Demo',
    categories: [],
    contact: null,
    policies: null,
    onExplore: () => undefined,
    onCategory: () => undefined,
  };
  const featured = () => <p>Productos de ejemplo</p>;

  it('la tienda pinta los banners en el lugar que el negocio les dio entre las secciones', () => {
    const base = appearanceWith([TEXT_BANNER]);
    const withBannersFirst = { ...base, sections: [{ key: 'banners' as const, enabled: true }, { key: 'featured' as const, enabled: true }, ...base.sections.filter((item) => item.key !== 'banners' && item.key !== 'featured')] };
    const { unmount } = render(inRouter(<StoreHomeLayout appearance={withBannersFirst} renderFeatured={featured} {...homeProps} />));
    const first = screen.getByRole('heading', { level: 2, name: 'Envíos a todo el país' });
    const products = screen.getByText('Productos de ejemplo');
    expect(first.compareDocumentPosition(products) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    unmount();

    const withBannersLast = { ...base, sections: [...base.sections.filter((item) => item.key !== 'banners'), { key: 'banners' as const, enabled: true }] };
    render(inRouter(<StoreHomeLayout appearance={withBannersLast} renderFeatured={featured} {...homeProps} />));
    const last = screen.getByRole('heading', { level: 2, name: 'Envíos a todo el país' });
    expect(screen.getByText('Productos de ejemplo').compareDocumentPosition(last) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('con la sección apagada los banners configurados no se muestran', () => {
    const base = appearanceWith([TEXT_BANNER]);
    const off = { ...base, sections: base.sections.map((item) => (item.key === 'banners' ? { ...item, enabled: false } : item)) };
    render(inRouter(<StoreHomeLayout appearance={off} renderFeatured={featured} {...homeProps} />));
    expect(screen.queryByText('Envíos a todo el país')).not.toBeInTheDocument();
  });
});

describe('Banners (P14): editor', () => {
  beforeEach(() => {
    db.reset();
    const appearance = createAppearanceForLayout('editorial_magazine');
    db.storeSettings = { ...db.storeSettings, appearance, publishedAppearance: appearance };
    stubDesktop();
  });

  const renderEditor = () =>
    render(
      <QueryClientProvider client={newClient()}>
        <TestDataRouter initialEntries={['/store-settings/apariencia?panel=content']}>
          <AppearanceEditorPage />
        </TestDataRouter>
      </QueryClientProvider>,
    );

  it('se agregan hasta 3 banners, luego ya no se ofrece otro, y quitar uno devuelve el botón', async () => {
    renderEditor();
    fireEvent.click(await screen.findByRole('switch', { name: /^banners$/i }, SLOW));
    fireEvent.click(await screen.findByRole('button', { name: /editar el contenido de banners/i }));

    for (let index = 0; index < CONTENT_LIMITS.bannerItems; index += 1) {
      fireEvent.click(screen.getByRole('button', { name: /^agregar banner$/i }));
    }
    expect(screen.queryByRole('button', { name: /^agregar banner$/i })).not.toBeInTheDocument();
    expect(screen.getByLabelText(/titular del banner 3/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /subir el banner 1/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /bajar el banner 3/i })).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: /quitar el banner 2/i }));
    expect(screen.getByRole('button', { name: /^agregar banner$/i })).toBeInTheDocument();
    expect(screen.queryByLabelText(/titular del banner 3/i)).not.toBeInTheDocument();
  }, 40000);

  it('«solo texto» no pide foto y «solo imagen» no pide titular', async () => {
    renderEditor();
    fireEvent.click(await screen.findByRole('switch', { name: /^banners$/i }, SLOW));
    fireEvent.click(await screen.findByRole('button', { name: /editar el contenido de banners/i }));
    fireEvent.click(screen.getByRole('button', { name: /^agregar banner$/i }));

    const style = screen.getByRole('radiogroup', { name: /estilo del banner 1/i });
    fireEvent.click(within(style).getByRole('radio', { name: /solo texto/i }));
    expect(screen.getByLabelText(/titular del banner 1/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /elegir foto del banner 1/i })).not.toBeInTheDocument();

    fireEvent.click(within(style).getByRole('radio', { name: /solo imagen/i }));
    expect(screen.queryByLabelText(/titular del banner 1/i)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /elegir foto del banner 1/i })).toBeInTheDocument();
  }, 40000);

  it('se sube una foto, se exige su texto alternativo y el banner se guarda como borrador', async () => {
    const { container } = renderEditor();
    fireEvent.click(await screen.findByRole('switch', { name: /^banners$/i }, SLOW));
    fireEvent.click(await screen.findByRole('button', { name: /editar el contenido de banners/i }));
    fireEvent.click(screen.getByRole('button', { name: /^agregar banner$/i }));

    const input = await waitFor(() => {
      const field = container.querySelector<HTMLInputElement>('input[type="file"][accept*="image"]');
      if (!field) throw new Error('Sin selector de archivos');
      return field;
    });
    fireEvent.change(input, { target: { files: [new File(['x'], 'oferta.webp', { type: 'image/webp' })] } });
    fireEvent.click(await screen.findByRole('button', { name: 'Usar imagen' }));

    const alt = await screen.findByLabelText(/texto alternativo del banner 1/i);
    fireEvent.change(screen.getByLabelText(/titular del banner 1/i), { target: { value: 'Nueva colección' } });

    fireEvent.click(screen.getByRole('button', { name: /^guardar$/i }));
    expect(await screen.findByText(/escribe el texto alternativo de la imagen/i, undefined, SLOW)).toBeInTheDocument();
    expect(db.storeSettings.appearance.banners).toEqual([]);

    fireEvent.change(alt, { target: { value: 'Estantería con juguetes de madera' } });
    fireEvent.click(screen.getByRole('button', { name: /^guardar$/i }));
    await waitFor(() => expect(db.storeSettings.appearance.banners).toHaveLength(1), SLOW);
    expect(db.storeSettings.appearance.banners[0]).toMatchObject({
      style: 'image_text',
      title: 'Nueva colección',
      image: { url: 'https://cdn.ejemplo.co/tienda/banner/oferta.webp', alt: 'Estantería con juguetes de madera' },
    });
    expect(db.storeSettings.publishedAppearance.banners).toEqual([]);
  }, 60000);

  it('un titular con precio se rechaza con una explicación y no se guarda', async () => {
    renderEditor();
    fireEvent.click(await screen.findByRole('switch', { name: /^banners$/i }, SLOW));
    fireEvent.click(await screen.findByRole('button', { name: /editar el contenido de banners/i }));
    fireEvent.click(screen.getByRole('button', { name: /^agregar banner$/i }));
    fireEvent.click(within(screen.getByRole('radiogroup', { name: /estilo del banner 1/i })).getByRole('radio', { name: /solo texto/i }));
    fireEvent.change(screen.getByLabelText(/titular del banner 1/i), { target: { value: 'Todo a $ 9.900' } });

    fireEvent.click(screen.getByRole('button', { name: /^guardar$/i }));
    expect(await screen.findByText(/no escribas precios, descuentos ni urgencia/i, undefined, SLOW)).toBeInTheDocument();
    expect(db.storeSettings.appearance.banners).toEqual([]);
  }, 40000);
});
