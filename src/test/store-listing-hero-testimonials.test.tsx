import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { MemoryRouter } from 'react-router-dom';
import { db } from '@/mocks/db';
import { server } from '@/mocks/server';
import { AppearanceEditorPage } from '@/features/store-settings';
import { useListingSearchParams } from '@/features/storefront/hooks/useListingSearchParams';
import { TestimonialsBlock } from '@/shared/ui/commerce/organisms/TestimonialsBlock';
import { StoreHomeLayout } from '@/shared/ui/commerce/templates/StoreHomeLayout';
import {
  CONTENT_LIMITS,
  DEFAULT_APPEARANCE,
  STORE_TEMPLATES,
  createAppearanceForTemplate,
  resolveAppearance,
  validateAppearance,
  type StoreAppearance,
} from '@/shared/storefront-theme';
import { TestDataRouter } from './TestDataRouter';

vi.mock('@/shared/session', () => ({
  useSession: () => ({
    user: { id: 'usr_1', email: 'a@b.co', fullName: 'Ana', role: 'owner', tenantId: 'tenant_1' },
    isAuthenticated: true,
  }),
}));

const SLOW = { timeout: 12000 };
const OPINIONS = [
  { quote: 'Llegó rápido y tal cual la foto.', author: 'Marcela R.' },
  { quote: 'Me cambiaron la talla sin problema.', author: 'Andrés P.' },
];

const homeProps = {
  businessName: 'Tienda Demo',
  categories: [],
  contact: null,
  renderFeatured: () => null,
  policies: null,
  onExplore: () => undefined,
  onCategory: () => undefined,
};

const withContent = (patch: Partial<StoreAppearance['content']>, extra: Partial<StoreAppearance> = {}): StoreAppearance => {
  const base = createAppearanceForTemplate('essential');
  return {
    ...base,
    ...extra,
    sections: base.sections.map((item) => (item.key === 'testimonials' ? { ...item, enabled: true } : item)),
    content: { ...base.content, ...patch },
  };
};

describe('Opiniones: reglas', () => {
  it('las tres plantillas la admiten como opcional y apagada por defecto', () => {
    Object.values(STORE_TEMPLATES).forEach((template) => {
      expect(template.sections.find((item) => item.key === 'testimonials')).toEqual({ key: 'testimonials', required: false, enabledByDefault: false });
    });
  });

  it('con opiniones sin confirmar la apariencia no es válida; confirmada sí', () => {
    const unconfirmed = withContent({ testimonials: OPINIONS, testimonialsConfirmed: false });
    expect(validateAppearance(unconfirmed).map((issue) => issue.code)).toContain('testimonials_unconfirmed');
    expect(validateAppearance({ ...unconfirmed, content: { ...unconfirmed.content, testimonialsConfirmed: true } })).toEqual([]);
    expect(validateAppearance(withContent({ testimonials: [], testimonialsConfirmed: false }))).toEqual([]);
  });

  it('el servidor rechaza guardar opiniones sin confirmar y las acepta confirmadas', async () => {
    const send = async (appearance: StoreAppearance) => {
      const current = await (await fetch('/api/v1/store-settings')).json();
      return fetch('/api/v1/store-settings/appearance', {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ version: current.version, appearance }),
      });
    };
    db.reset();
    const unconfirmed = await send(withContent({ testimonials: OPINIONS, testimonialsConfirmed: false }));
    expect(unconfirmed.status).toBe(422);
    expect(JSON.stringify(await unconfirmed.json())).toContain('appearance.content.testimonialsConfirmed');

    expect((await send(withContent({ testimonials: OPINIONS, testimonialsConfirmed: true }))).status).toBe(200);
  });

  it('una apariencia anterior a estas funciones conserva su diseño y toma los valores por defecto', () => {
    const current = createAppearanceForTemplate('showcase');
    const legacy = {
      ...current,
      colors: { primary: '#1d4ed8', accent: null },
      heroVariant: undefined,
      listing: undefined,
      sections: current.sections.filter((item) => item.key !== 'testimonials'),
      content: { ...current.content, testimonials: undefined, testimonialsConfirmed: undefined },
    };
    const resolved = resolveAppearance(legacy);
    expect(resolved.colors.primary).toBe('#1d4ed8');
    expect(resolved.heroVariant).toBe('template');
    expect(resolved.listing.defaultSort).toBe('popular');
    expect(resolved.content.testimonials).toEqual([]);
    expect(resolved.content.testimonialsConfirmed).toBe(false);
    expect(resolved.sections.find((item) => item.key === 'testimonials')).toEqual({ key: 'testimonials', enabled: false });
  });
});

describe('Opiniones: bloque y portada', () => {
  afterEach(() => cleanup());

  it('el bloque no pinta nada sin opiniones y muestra figuras con su autor, sin calificaciones', () => {
    const empty = render(<TestimonialsBlock title="Opiniones" items={[]} />);
    expect(empty.container).toBeEmptyDOMElement();
    empty.unmount();

    render(<TestimonialsBlock title="Opiniones" items={OPINIONS} />);
    expect(screen.getByRole('heading', { level: 2, name: 'Opiniones' })).toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(OPINIONS.length);
    expect(screen.getByText('Marcela R.')).toBeInTheDocument();
    expect(screen.queryByText(/★|estrellas/i)).not.toBeInTheDocument();
  });

  it('la tienda solo publica las opiniones si el propietario las confirmó', () => {
    const confirmed = render(<StoreHomeLayout appearance={withContent({ testimonials: OPINIONS, testimonialsConfirmed: true })} {...homeProps} />);
    expect(screen.getByRole('heading', { name: /lo que dicen nuestros clientes/i })).toBeInTheDocument();
    confirmed.unmount();

    render(<StoreHomeLayout appearance={withContent({ testimonials: OPINIONS, testimonialsConfirmed: false })} {...homeProps} />);
    expect(screen.queryByRole('heading', { name: /lo que dicen nuestros clientes/i })).not.toBeInTheDocument();
  });

  it('el estilo de la portada manda sobre la plantilla y «Según la plantilla» la respeta', () => {
    const heading = () => screen.getByRole('heading', { level: 1 });
    const template = render(<StoreHomeLayout appearance={withContent({}, { heroVariant: 'template' })} {...homeProps} />);
    expect(heading()).toHaveClass('md:text-4xl');
    template.unmount();

    const banner = render(<StoreHomeLayout appearance={withContent({}, { heroVariant: 'banner' })} {...homeProps} />);
    expect(heading()).toHaveClass('md:text-5xl');
    banner.unmount();

    render(<StoreHomeLayout appearance={withContent({}, { heroVariant: 'compact' })} {...homeProps} />);
    expect(heading()).toHaveClass('md:text-4xl');
  });
});

describe('Catálogo: orden inicial', () => {
  beforeEach(() => db.reset());
  afterEach(() => cleanup());

  const Probe: React.FC = () => {
    const { sort, filters } = useListingSearchParams();
    return (
      <>
        <output data-testid="sort">{sort}</output>
        <output data-testid="filters">{JSON.stringify(filters)}</output>
      </>
    );
  };

  const publish = (defaultSort: StoreAppearance['listing']['defaultSort']) => {
    server.use(
      http.get('/api/v1/store/config', () =>
        HttpResponse.json({
          businessName: 'Tienda Demo',
          currency: 'COP',
          policies: { shipping: 'Envíos en 2 a 5 días.', returns: 'Devoluciones en 30 días.', warranty: 'Garantía de 90 días.', rightOfWithdrawal: 'Retracto según la ley.' },
          policiesVersion: 1,
          policiesUpdatedAt: '2026-11-05T00:00:00.000Z',
          legalData: { companyName: 'Tienda Demo S.A.S.', nit: '900.123.456-7', address: 'Calle 100 # 15-20, Bogotá', phone: '+576013000000', supportEmail: 'soporte@tienda.co' },
          pqrChannelUrl: 'https://tienda.co/pqr',
          termsUrl: 'https://tienda.co/terminos',
          privacyUrl: 'https://tienda.co/privacidad',
          assistant: { enabled: false },
          appearance: { ...DEFAULT_APPEARANCE, listing: { defaultSort } },
        }),
      ),
    );
  };

  const renderProbe = (search = '') =>
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } })}>
        <MemoryRouter initialEntries={[`/search${search}`]}>
          <Probe />
        </MemoryRouter>
      </QueryClientProvider>,
    );

  it('sin ?sort= entra con el orden que eligió el negocio', async () => {
    publish('price_asc');
    renderProbe();
    await waitFor(() => expect(screen.getByTestId('sort')).toHaveTextContent('price_asc'), SLOW);
  });

  it('el ?sort= de la URL manda sobre el orden inicial y un valor inválido vuelve a él', async () => {
    publish('price_asc');
    const first = renderProbe('?sort=newest');
    await waitFor(() => expect(screen.getByTestId('sort')).toHaveTextContent('newest'), SLOW);
    first.unmount();

    renderProbe('?sort=desordenado');
    await waitFor(() => expect(screen.getByTestId('sort')).toHaveTextContent('price_asc'), SLOW);
  });

  it('sin configurar sigue siendo «popular»', async () => {
    publish('popular');
    renderProbe();
    await waitFor(() => expect(screen.getByTestId('sort')).toHaveTextContent('popular'), SLOW);
  });

  it('no interpreta la captura publicada del mock como filtro del catálogo', async () => {
    publish('popular');
    renderProbe('?mock=storevisible&mockstore=eyJwdWJsaXNoZWRBcHBlYXJhbmNlIjp7fX0&availability=in_stock');
    await waitFor(() => expect(screen.getByTestId('filters')).toHaveTextContent('{"availability":["in_stock"]}'), SLOW);
  });
});

describe('Editor: estilo de portada, opiniones y orden inicial', () => {
  beforeEach(() => {
    db.reset();
    // El editor parte de la plantilla base; el mock de demostración trae la tienda ya personalizada.
    const base = createAppearanceForTemplate('essential');
    db.storeSettings = { ...db.storeSettings, appearance: base, publishedAppearance: base };
    window.matchMedia = vi.fn((query: string) => ({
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
  });
  afterEach(() => cleanup());

  const renderEditor = (panel: 'content' | 'global') =>
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <TestDataRouter initialEntries={[`/store-settings/apariencia?panel=${panel}`]}>
          <AppearanceEditorPage />
        </TestDataRouter>
      </QueryClientProvider>,
    );

  it('el orden inicial del catálogo se elige, se guarda como borrador y no toca la tienda pública', async () => {
    renderEditor('global');
    const select = await screen.findByLabelText(/orden inicial del catálogo/i, undefined, SLOW);
    fireEvent.change(select, { target: { value: 'newest' } });
    fireEvent.click(screen.getByRole('button', { name: /^guardar$/i }));
    await waitFor(() => expect(db.storeSettings.appearance.listing.defaultSort).toBe('newest'), SLOW);
    expect(db.storeSettings.publishedAppearance.listing?.defaultSort ?? 'popular').toBe('popular');
  }, 30000);

  it('el estilo de la portada se elige entre valores curados y se guarda', async () => {
    renderEditor('content');
    fireEvent.click(await screen.findByRole('button', { name: /editar el contenido de portada/i }, SLOW));
    const group = await screen.findByRole('radiogroup', { name: /estilo de la portada/i });
    expect(group).toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: /^banner$/i }));
    fireEvent.click(screen.getByRole('button', { name: /^guardar$/i }));
    await waitFor(() => expect(db.storeSettings.appearance.heroVariant).toBe('banner'), SLOW);
  }, 30000);

  it('las opiniones exigen la confirmación del propietario y luego se guardan', async () => {
    renderEditor('content');
    const toggle = await screen.findByRole('switch', { name: /^opiniones$/i }, SLOW);
    expect(toggle).not.toBeChecked();
    fireEvent.click(toggle);
    fireEvent.click(await screen.findByRole('button', { name: /editar el contenido de opiniones/i }));
    fireEvent.click(await screen.findByRole('button', { name: /agregar opinión/i }));
    fireEvent.change(screen.getByLabelText(/^opinión 1$/i), { target: { value: OPINIONS[0]?.quote ?? '' } });
    fireEvent.change(screen.getByLabelText(/^nombre de quien la dijo 1$/i), { target: { value: OPINIONS[0]?.author ?? '' } });
    expect(screen.getByLabelText(/^opinión 1$/i)).toHaveAttribute('maxlength', String(CONTENT_LIMITS.testimonialQuote));

    fireEvent.click(screen.getByRole('button', { name: /^guardar$/i }));
    expect(await screen.findByText(/confirma que las opiniones son reales/i)).toBeInTheDocument();
    expect(db.storeSettings.appearance.content.testimonials ?? []).toEqual([]);

    fireEvent.click(screen.getByRole('switch', { name: /confirmo que estas opiniones son reales/i }));
    fireEvent.click(screen.getByRole('button', { name: /^guardar$/i }));
    await waitFor(() => expect(db.storeSettings.appearance.content.testimonials).toEqual([OPINIONS[0]]), SLOW);
    expect(db.storeSettings.appearance.content.testimonialsConfirmed).toBe(true);
  }, 40000);

  it('una opinión a medias no se puede guardar', async () => {
    renderEditor('content');
    fireEvent.click(await screen.findByRole('switch', { name: /^opiniones$/i }, SLOW));
    fireEvent.click(await screen.findByRole('button', { name: /editar el contenido de opiniones/i }));
    fireEvent.click(await screen.findByRole('button', { name: /agregar opinión/i }));
    fireEvent.click(screen.getByRole('button', { name: /^guardar$/i }));
    expect(await screen.findByText(/escribe la opinión y quién la dijo/i)).toBeInTheDocument();
  });
});
