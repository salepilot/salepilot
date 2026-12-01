import { consentStore } from '@/shared/consent';
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider, useMutation } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { MemoryRouter } from 'react-router-dom';
import { createSampleStoreExtensions, db } from '@/mocks/db';
import { server } from '@/mocks/server';
import { AppearanceEditorPage, StoreSettingsPage } from '@/features/store-settings';
import { ExtensionSlot, EXTENSION_MAX_HEIGHT, EXTENSION_MIN_HEIGHT, isSafeExtensionSource } from '@/features/storefront/components/ExtensionSlot';
import { applyStyle, describeStyleChanges } from '@/features/store-settings/model/appearanceStyle';
import { PartnersBlock } from '@/shared/ui/commerce/organisms/PartnersBlock';
import { StoreHomeLayout } from '@/shared/ui/commerce/templates/StoreHomeLayout';
import {
  CONTENT_LIMITS,
  STORE_TEMPLATES,
  createAppearanceForLayout,
  createAppearanceForTemplate,
  isAccessibleAccent,
  isAccessiblePrimary,
  resolveAppearance,
  type StoreAppearance,
} from '@/shared/storefront-theme';
import { TestDataRouter } from './TestDataRouter';

// jsdom no decodifica imágenes ni dibuja en canvas: el editor se sustituye por uno que aplica el archivo tal cual.
// El barril público es el que consume el editor, así que el sustituto se aplica sobre él.
vi.mock('@/shared/ui', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/shared/ui')>();
  return {
    ...actual,
    ImageEditorDialog: ({ isOpen, source, onApply }: { isOpen: boolean; source: File | string | null; onApply: (file: File) => void }) =>
      isOpen && source instanceof File ? <button type="button" onClick={() => onApply(source)}>Usar imagen</button> : null,
  };
});

type Role = 'owner' | 'admin';
let currentRole: Role = 'owner';

vi.mock('@/shared/session', () => ({
  useSession: () => ({
    user: { id: 'usr_1', email: 'a@b.co', fullName: 'Ana', role: currentRole, tenantId: 'tenant_1' },
    isAuthenticated: true,
  }),
}));

// jsdom y el fetch de Node no comparten FormData: la subida se simula en el hook y el endpoint se prueba aparte.
vi.mock('@/features/store-settings/api/useAppearanceImage', () => ({
  useUploadAppearanceImage: () =>
    useMutation({
      mutationFn: async ({ file, kind }: { file: File; kind: string }) => ({
        url: `https://cdn.ejemplo.co/tienda/${kind}/${file.name}`,
        width: 400,
        height: 160,
      }),
    }),
  useAppearanceMediaLibrary: () => ({ data: [], isLoading: false, error: null, refetch: () => undefined }),
}));

const SLOW = { timeout: 12000 };
const newClient = () => new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } } });

const stubDesktop = () => {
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
};

const renderEditor = (panel: 'content' | 'design' = 'content') =>
  render(
    <QueryClientProvider client={newClient()}>
      <TestDataRouter initialEntries={[panel === 'content' ? '/store-settings/apariencia?task=sections' : '/store-settings/apariencia']}>
        <AppearanceEditorPage />
      </TestDataRouter>
    </QueryClientProvider>,
  );

const PARTNERS = [
  { name: 'Wompi', url: 'https://cdn.ejemplo.co/tienda/partner/wompi.webp', width: 300, height: 100 },
  { name: 'Servientrega', url: 'https://cdn.ejemplo.co/tienda/partner/servientrega.webp', width: 240, height: 80 },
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

describe('Marcas y aliados', () => {
  beforeEach(() => {
    db.reset();
    // El editor parte de una estructura que admite la sección (el catálogo en rejilla no la incluye).
    const appearance = createAppearanceForLayout('editorial_magazine');
    db.storeSettings = { ...db.storeSettings, appearance, publishedAppearance: appearance };
    stubDesktop();
  });
  afterEach(() => cleanup());

  it('las tres plantillas la admiten como opcional y apagada, y una apariencia antigua conserva su diseño', () => {
    Object.values(STORE_TEMPLATES).forEach((template) => {
      expect(template.sections.find((item) => item.key === 'partners')).toEqual({ key: 'partners', required: false, enabledByDefault: false });
    });
    const current = createAppearanceForTemplate('showcase');
    const resolved = resolveAppearance({
      ...current,
      colors: { primary: '#1d4ed8', accent: null },
      partners: undefined,
      sections: current.sections.filter((item) => item.key !== 'partners'),
    });
    expect(resolved.colors.primary).toBe('#1d4ed8');
    expect(resolved.partners).toEqual([]);
    expect(resolved.sections.find((item) => item.key === 'partners')).toEqual({ key: 'partners', enabled: false });
  });

  it('el bloque usa el nombre como texto alternativo, las medidas reales y no pinta nada sin logos', () => {
    const empty = render(<PartnersBlock title="Marcas" items={[]} />);
    expect(empty.container).toBeEmptyDOMElement();
    empty.unmount();

    render(<PartnersBlock title="Marcas" items={PARTNERS} />);
    expect(screen.getByRole('heading', { level: 2, name: 'Marcas' })).toBeInTheDocument();
    const logo = screen.getByRole('img', { name: 'Wompi' });
    expect(logo).toHaveAttribute('width', '300');
    expect(logo).toHaveAttribute('height', '100');
    expect(logo).toHaveAttribute('loading', 'lazy');
    expect(screen.getAllByRole('listitem')).toHaveLength(PARTNERS.length);
  });

  it('la tienda muestra la sección solo cuando está activa', () => {
    const base = createAppearanceForTemplate('essential');
    const enabled: StoreAppearance = {
      ...base,
      partners: PARTNERS,
      sections: base.sections.map((item) => (item.key === 'partners' ? { ...item, enabled: true } : item)),
    };
    const on = render(<StoreHomeLayout appearance={enabled} {...homeProps} />);
    expect(screen.getByRole('heading', { name: /marcas y aliados/i })).toBeInTheDocument();
    on.unmount();

    render(<StoreHomeLayout appearance={{ ...enabled, sections: base.sections }} {...homeProps} />);
    expect(screen.queryByRole('heading', { name: /marcas y aliados/i })).not.toBeInTheDocument();
  });

  it('en el editor se sube un logo, se nombra, se guarda y no toca la tienda pública', async () => {
    const { container } = renderEditor();
    fireEvent.click(await screen.findByRole('switch', { name: /^marcas y aliados$/i }, SLOW));
    fireEvent.click(await screen.findByRole('button', { name: /editar el contenido de marcas y aliados/i }));

    const input = await waitFor(() => {
      const field = container.querySelector<HTMLInputElement>('input[type="file"]');
      if (!field) throw new Error('Sin selector de archivos');
      return field;
    });
    fireEvent.change(input, { target: { files: [new File(['x'], 'wompi.webp', { type: 'image/webp' })] } });
    fireEvent.click(await screen.findByRole('button', { name: 'Usar imagen' }));
    const name = await screen.findByLabelText(/^nombre del logo 1$/i);
    expect(name).toHaveValue('wompi');
    fireEvent.change(name, { target: { value: 'Wompi' } });

    fireEvent.click(screen.getByRole('button', { name: /^guardar$/i }));
    await waitFor(() => expect(db.storeSettings.appearance.partners).toEqual([{ name: 'Wompi', url: 'https://cdn.ejemplo.co/tienda/partner/wompi.webp', width: 400, height: 160 }]), SLOW);
    expect(db.storeSettings.publishedAppearance.partners ?? []).toEqual([]);
  }, 40000);

  it('rechaza un archivo que no es imagen y pide el nombre de cada logo', async () => {
    const { container } = renderEditor();
    fireEvent.click(await screen.findByRole('switch', { name: /^marcas y aliados$/i }, SLOW));
    fireEvent.click(await screen.findByRole('button', { name: /editar el contenido de marcas y aliados/i }));
    const input = await waitFor(() => {
      const field = container.querySelector<HTMLInputElement>('input[type="file"]');
      if (!field) throw new Error('Sin selector de archivos');
      return field;
    });
    fireEvent.change(input, { target: { files: [new File(['x'], 'logo.svg', { type: 'image/svg+xml' })] } });
    expect(await screen.findByText(/no pudimos subir el logo/i)).toBeInTheDocument();

    fireEvent.change(input, { target: { files: [new File(['x'], 'marca.png', { type: 'image/png' })] } });
    fireEvent.click(await screen.findByRole('button', { name: 'Usar imagen' }));
    const name = await screen.findByLabelText(/^nombre del logo 1$/i);
    fireEvent.change(name, { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: /^guardar$/i }));
    expect(await screen.findByText(/escribe el nombre de la marca/i)).toBeInTheDocument();
  }, 30000);

  it('se reordena con botones, se quita, y con 6 logos ya no se ofrece subir otro', async () => {
    db.storeSettings = {
      ...db.storeSettings,
      appearance: {
        ...db.storeSettings.appearance,
        partners: Array.from({ length: CONTENT_LIMITS.partnerItems }, (_, index) => ({
          name: `Marca ${index + 1}`,
          url: `https://cdn.ejemplo.co/tienda/partner/${index + 1}.webp`,
          width: 200,
          height: 80,
        })),
        sections: db.storeSettings.appearance.sections.map((item) => (item.key === 'partners' ? { ...item, enabled: true } : item)),
      },
    };
    renderEditor();
    fireEvent.click(await screen.findByRole('button', { name: /editar el contenido de marcas y aliados/i }, SLOW));
    expect(screen.queryByRole('button', { name: /subir un logo/i })).not.toBeInTheDocument();

    expect(screen.getByRole('button', { name: /subir el logo 1/i })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: /subir el logo 2/i }));
    expect(screen.getByLabelText(/^nombre del logo 1$/i)).toHaveValue('Marca 2');

    fireEvent.click(screen.getByRole('button', { name: /quitar el logo 1/i }));
    expect(screen.getAllByLabelText(/^nombre del logo \d$/i)).toHaveLength(CONTENT_LIMITS.partnerItems - 1);
    expect(screen.getByRole('button', { name: /subir un logo/i })).toBeInTheDocument();
  }, 30000);
});

describe('Sugerencias de estilo con IA', () => {
  beforeEach(() => {
    db.reset();
    stubDesktop();
  });
  afterEach(() => cleanup());

  const call = async (prompt: unknown) => {
    const response = await fetch('/api/v1/store-settings/appearance/suggestions', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ prompt }),
    });
    return { status: response.status, body: (await response.json()) as { items?: { id: string; style: Parameters<typeof applyStyle>[1] }[] } };
  };

  const elegant = async () => {
    const result = await call('quiero algo elegante');
    const style = result.body.items?.[0]?.style;
    if (!style) throw new Error('El servidor simulado no devolvió una propuesta');
    return style;
  };

  it('el servidor propone hasta 3 estilos con colores que cumplen el contraste AA', async () => {
    for (const prompt of ['elegante', 'moderno', 'alegre', 'servicios', 'algo distinto']) {
      const result = await call(prompt);
      expect(result.status).toBe(200);
      expect((result.body.items ?? []).length).toBeGreaterThan(0);
      expect((result.body.items ?? []).length).toBeLessThanOrEqual(3);
      for (const item of result.body.items ?? []) {
        expect(isAccessiblePrimary(item.style.colors.primary)).toBe(true);
        expect(item.style.colors.accent === null || isAccessibleAccent(item.style.colors.accent)).toBe(true);
      }
    }
  });

  it('rechaza una descripción vacía o de más de 300 caracteres', async () => {
    expect((await call('   ')).status).toBe(422);
    expect((await call('a'.repeat(301))).status).toBe(422);
  });

  it('aplicar una propuesta solo toca valores curados: textos e imágenes quedan intactos', async () => {
    const base = createAppearanceForTemplate('essential');
    const current = {
      ...base,
      content: { ...base.content, heroTitle: 'Mi titular', faq: [{ question: '¿Hacen envíos?', answer: 'Sí.' }] },
      logo: { url: 'https://cdn.ejemplo.co/logo.png', alt: 'Logo', width: 200, height: 80, focalX: 0.5, focalY: 0.5 },
      partners: PARTNERS,
    };
    const next = applyStyle(current, await elegant());
    expect(next.fontPairId).toBe('editorial');
    expect(next.templateId).toBe('showcase');
    expect(next.layoutId).toBe('editorial_magazine');
    expect(next.content).toEqual(current.content);
    expect(next.logo).toEqual(current.logo);
    expect(next.partners).toEqual(PARTNERS);
    expect(next.sections.filter((item) => STORE_TEMPLATES.showcase.sections.some((allowed) => allowed.key === item.key && allowed.required)).every((item) => item.enabled)).toBe(true);
  });

  it('un color sin contraste suficiente no se aplica y lo que no cambia no se lista', async () => {
    const current = createAppearanceForTemplate('essential');
    const style = await elegant();
    const unsafe = { ...style, colors: { primary: '#ffeb3b', accent: null } };
    expect(applyStyle(current, unsafe).colors).toEqual(current.colors);

    const same = applyStyle(current, style);
    expect(describeStyleChanges(same, style)).toEqual([]);
    expect(describeStyleChanges(current, style).map((change) => change.key)).toEqual(expect.arrayContaining(['layout', 'font', 'radius']));
  });

  it('en el editor se pide, se revisa lo que cambiaría y recién al aplicarlo entra al borrador', async () => {
    renderEditor('design');
    fireEvent.click(await screen.findByRole('button', { name: /sugerencias de estilo con ia/i }, SLOW));
    const sheet = await screen.findByRole('dialog', { name: /sugerencias de estilo con ia/i });
    fireEvent.change(within(sheet).getByLabelText(/describe el estilo de tu tienda/i), { target: { value: 'elegante y sobrio para joyería' } });
    fireEvent.click(within(sheet).getByRole('button', { name: /pedir sugerencias/i }));

    expect(await within(sheet).findByRole('heading', { name: /elegante y sobrio/i }, SLOW)).toBeInTheDocument();
    expect(within(sheet).getByText(/tipografía: editorial/i)).toBeInTheDocument();
    expect(db.storeSettings.appearance.fontPairId).not.toBe('editorial');

    fireEvent.click(within(sheet).getByRole('button', { name: /aplicar al borrador/i }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: /sugerencias de estilo con ia/i })).not.toBeInTheDocument());
    expect(await screen.findByText(/tus cambios aún no se han guardado/i)).toBeInTheDocument();
    expect(db.storeSettings.appearance.fontPairId).not.toBe('editorial');
    expect(db.storeSettings.publishedAppearance.fontPairId).not.toBe('editorial');

    fireEvent.click(screen.getByRole('button', { name: /^deshacer/i }));
    await waitFor(() => expect(screen.queryByText(/tus cambios aún no se han guardado/i)).not.toBeInTheDocument());
  }, 40000);

  it('una propuesta puede descartarse, y si el plan no incluye la IA lo explica', async () => {
    renderEditor('design');
    fireEvent.click(await screen.findByRole('button', { name: /sugerencias de estilo con ia/i }, SLOW));
    const sheet = await screen.findByRole('dialog', { name: /sugerencias de estilo con ia/i });
    fireEvent.change(within(sheet).getByLabelText(/describe el estilo de tu tienda/i), { target: { value: 'alegre' } });
    fireEvent.click(within(sheet).getByRole('button', { name: /pedir sugerencias/i }));
    await within(sheet).findByRole('heading', { name: /alegre y colorido/i }, SLOW);
    fireEvent.click(within(sheet).getByRole('button', { name: /descartar/i }));
    expect(within(sheet).queryByRole('heading', { name: /alegre y colorido/i })).not.toBeInTheDocument();
    expect(await within(sheet).findByText(/no encontramos una propuesta/i)).toBeInTheDocument();

    server.use(
      http.post('/api/v1/store-settings/appearance/suggestions', () =>
        HttpResponse.json({ code: 'feature_not_in_plan', message: 'Tu plan no incluye esta función', requestId: 'req_402' }, { status: 402 }),
      ),
    );
    fireEvent.click(within(sheet).getByRole('button', { name: /pedir sugerencias/i }));
    expect(await within(sheet).findByText(/tu plan no incluye las sugerencias con ia/i, undefined, SLOW)).toBeInTheDocument();
  }, 40000);
});

describe('Extensiones', () => {
  beforeEach(() => {
    db.reset();
    db.storeExtensions = createSampleStoreExtensions();
    currentRole = 'owner';
    consentStore.save({ preferences: false, analytics: false, marketing: true });
  });
  afterEach(() => cleanup());

  const renderSlot = (slot: 'home_end' | 'product_end' | 'cart_end') =>
    render(
      <QueryClientProvider client={newClient()}>
        <MemoryRouter>
          <ExtensionSlot slot={slot} />
        </MemoryRouter>
      </QueryClientProvider>,
    );

  const serve = (items: unknown[]) => server.use(http.get('/api/v1/store/extensions', () => HttpResponse.json({ items })));

  it('solo se aceptan fuentes https', () => {
    expect(isSafeExtensionSource('https://apps.ejemplo.co/widget')).toBe(true);
    expect(isSafeExtensionSource('http://apps.ejemplo.co/widget')).toBe(false);
    expect(isSafeExtensionSource('javascript:alert(1)')).toBe(false);
    expect(isSafeExtensionSource('data:text/html,<p>x</p>')).toBe(false);
    expect(isSafeExtensionSource('no es una url')).toBe(false);
  });

  it('cada extensión activa se pinta aislada: solo scripts propios, sin referente y de altura acotada', async () => {
    serve([
      { id: 'ext_a', slot: 'cart_end', name: 'Programa de puntos', src: 'https://apps.ejemplo.co/loyalty', height: 5000 },
      { id: 'ext_b', slot: 'cart_end', name: 'Muy baja', src: 'https://apps.ejemplo.co/low', height: 10 },
    ]);
    renderSlot('cart_end');
    const frame = await screen.findByTitle('Programa de puntos', undefined, SLOW);
    expect(frame.tagName).toBe('IFRAME');
    expect(frame).toHaveAttribute('sandbox', 'allow-scripts');
    expect(frame.getAttribute('sandbox')).not.toContain('allow-same-origin');
    expect(frame.getAttribute('sandbox')).not.toContain('allow-top-navigation');
    expect(frame).toHaveAttribute('referrerpolicy', 'no-referrer');
    expect(frame).toHaveAttribute('loading', 'lazy');
    expect(frame).toHaveAttribute('height', String(EXTENSION_MAX_HEIGHT));
    expect(screen.getByTitle('Muy baja')).toHaveAttribute('height', String(EXTENSION_MIN_HEIGHT));
    expect(screen.getByRole('region', { name: /contenido de una app de la tienda/i })).toBeInTheDocument();
  });

  it('no pinta extensiones de otro espacio ni con una fuente insegura, ni si la consulta falla', async () => {
    serve([
      { id: 'ext_a', slot: 'home_end', name: 'Otro espacio', src: 'https://apps.ejemplo.co/a', height: 100 },
      { id: 'ext_b', slot: 'cart_end', name: 'Sin https', src: 'http://apps.ejemplo.co/b', height: 100 },
    ]);
    const first = renderSlot('cart_end');
    await waitFor(() => expect(first.container.querySelector('iframe')).toBeNull(), SLOW);
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(first.container).toBeEmptyDOMElement();
    first.unmount();

    server.use(http.get('/api/v1/store/extensions', () => HttpResponse.json({ code: 'internal_error', message: 'x', requestId: 'r' }, { status: 500 })));
    const failed = renderSlot('cart_end');
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(failed.container).toBeEmptyDOMElement();
  });

  it('el servidor simulado solo publica las extensiones que el propietario activó', async () => {
    const list = async () => ((await (await fetch('/api/v1/store/extensions')).json()) as { items: { id: string }[] }).items.map((item) => item.id);
    expect(await list()).toEqual([]);
    const updated = await fetch('/api/v1/store-settings/extensions/ext_loyalty', {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ enabled: true }),
    });
    expect(updated.status).toBe(200);
    expect(await list()).toEqual(['ext_loyalty']);
    expect((await fetch('/api/v1/store-settings/extensions/ext_inexistente', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ enabled: true }) })).status).toBe(404);
    expect((await fetch('/api/v1/store-settings/extensions/ext_loyalty', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ enabled: 'si' }) })).status).toBe(422);
  });

  const renderTab = () =>
    render(
      <QueryClientProvider client={newClient()}>
        <TestDataRouter initialEntries={['/?tab=extensions']}>
          <StoreSettingsPage />
        </TestDataRouter>
      </QueryClientProvider>,
    );

  it('el propietario ve las instaladas, activa una y la tienda pública la recibe', async () => {
    renderTab();
    const toggle = await screen.findByRole('switch', { name: /mostrar programa de puntos en tu tienda/i }, SLOW);
    expect(toggle).not.toBeChecked();
    expect(screen.getByText(/cada extensión se muestra aislada/i)).toBeInTheDocument();
    expect(screen.getByText(/al final del carrito/i)).toBeInTheDocument();

    fireEvent.click(toggle);
    await waitFor(() => expect(db.storeExtensions.find((item) => item.id === 'ext_loyalty')?.enabled).toBe(true), SLOW);
    expect(await screen.findByRole('switch', { name: /mostrar programa de puntos en tu tienda/i })).toBeChecked();
  }, 30000);

  it('un administrador las ve pero no puede activarlas', async () => {
    currentRole = 'admin';
    renderTab();
    const toggle = await screen.findByRole('switch', { name: /mostrar programa de puntos en tu tienda/i }, SLOW);
    expect(toggle).toBeDisabled();
    expect(screen.getByText(/solo el propietario de la tienda puede activar o apagar extensiones/i)).toBeInTheDocument();
  });

  it('sin extensiones instaladas muestra el estado vacío y un error de carga ofrece reintento', async () => {
    db.storeExtensions = [];
    const first = renderTab();
    expect(await screen.findByText(/aún no hay extensiones instaladas/i, undefined, SLOW)).toBeInTheDocument();
    first.unmount();

    server.use(http.get('/api/v1/store-settings/extensions', () => HttpResponse.json({ code: 'internal_error', message: 'x', requestId: 'req_ext' }, { status: 500 })));
    renderTab();
    expect(await screen.findByText(/no pudimos cargar las extensiones/i, undefined, SLOW)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /reintentar/i })).toBeInTheDocument();
  });
});
