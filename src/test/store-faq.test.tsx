import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { MemoryRouter } from 'react-router-dom';
import { db } from '@/mocks/db';
import { server } from '@/mocks/server';
import { AppearanceEditorPage } from '@/features/store-settings';
import { StorefrontRoot } from '@/features/storefront/components/StorefrontRoot';
import { StorefrontHome } from '@/features/storefront/pages/StorefrontHome';
import { Accordion } from '@/shared/ui/organisms/Accordion';
import { FaqBlock } from '@/shared/ui/commerce/organisms/FaqBlock';
import { CONTENT_LIMITS, DEFAULT_APPEARANCE, STORE_TEMPLATES, createAppearanceForTemplate, resolveAppearance, type StoreAppearance } from '@/shared/storefront-theme';
import { TestDataRouter } from './TestDataRouter';

vi.mock('@/shared/session', () => ({
  useSession: () => ({
    user: { id: 'usr_1', email: 'a@b.co', fullName: 'Ana', role: 'owner', tenantId: 'tenant_1' },
    isAuthenticated: true,
  }),
}));

const SLOW = { timeout: 12000 };
const ITEMS = [
  { question: '¿Cuánto tarda mi pedido?', answer: 'De 3 a 5 días hábiles.' },
  { question: '¿Puedo cambiar un producto?', answer: 'Sí, dentro de 30 días.' },
];

describe('Accordion', () => {
  afterEach(() => cleanup());

  const renderAccordion = (defaultOpenId?: string | null) =>
    render(
      <Accordion
        headingLevel="h3"
        {...(defaultOpenId !== undefined ? { defaultOpenId } : {})}
        items={[
          { id: 'a', title: 'Primera', content: <p>Texto A</p> },
          { id: 'b', title: 'Segunda', content: <p>Texto B</p> },
        ]}
      />,
    );

  it('cada título es un botón dentro de un encabezado, enlazado a su panel', () => {
    renderAccordion(null);
    const first = screen.getByRole('button', { name: 'Primera' });
    expect(first.closest('h3')).not.toBeNull();
    expect(first).toHaveAttribute('aria-expanded', 'false');
    expect(first.getAttribute('aria-controls')).toBeTruthy();
    expect(screen.queryByText('Texto A')).not.toBeVisible();
  });

  it('abre un solo panel a la vez y lo etiqueta con su título', () => {
    renderAccordion(null);
    fireEvent.click(screen.getByRole('button', { name: 'Primera' }));
    expect(screen.getByRole('region', { name: 'Primera' })).toBeVisible();
    expect(screen.getByText('Texto A')).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: 'Segunda' }));
    expect(screen.getByRole('button', { name: 'Primera' })).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByRole('button', { name: 'Segunda' })).toHaveAttribute('aria-expanded', 'true');

    fireEvent.click(screen.getByRole('button', { name: 'Segunda' }));
    expect(screen.getByRole('button', { name: 'Segunda' })).toHaveAttribute('aria-expanded', 'false');
  });

  it('puede empezar con un panel abierto', () => {
    renderAccordion('b');
    expect(screen.getByRole('button', { name: 'Segunda' })).toHaveAttribute('aria-expanded', 'true');
  });
});

describe('FaqBlock', () => {
  afterEach(() => cleanup());

  it('sin preguntas no pinta nada', () => {
    const { container } = render(<FaqBlock title="Preguntas frecuentes" items={[]} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('muestra un h2 y una pregunta por fila con su respuesta oculta hasta abrirla', () => {
    render(<FaqBlock title="Preguntas frecuentes" items={ITEMS} />);
    expect(screen.getByRole('heading', { level: 2, name: 'Preguntas frecuentes' })).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(ITEMS.length);
    expect(screen.getByText(ITEMS[0]?.answer ?? '')).not.toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: ITEMS[0]?.question ?? '' }));
    expect(screen.getByText(ITEMS[0]?.answer ?? '')).toBeVisible();
  });
});

describe('Plantillas y apariencias antiguas', () => {
  it('las tres plantillas admiten la sección, apagada por defecto y opcional', () => {
    Object.values(STORE_TEMPLATES).forEach((template) => {
      const faq = template.sections.find((item) => item.key === 'faq');
      expect(faq).toEqual({ key: 'faq', required: false, enabledByDefault: false });
    });
    expect(createAppearanceForTemplate('essential').sections.find((item) => item.key === 'faq')?.enabled).toBe(false);
  });

  it('una apariencia guardada antes de la sección sigue siendo válida, conserva su diseño y no muestra la sección', () => {
    const current = createAppearanceForTemplate('showcase');
    const legacy = {
      ...current,
      colors: { primary: '#1d4ed8', accent: null },
      sections: current.sections.filter((item) => item.key !== 'faq'),
      content: { ...current.content, faq: undefined },
    };
    const resolved = resolveAppearance(legacy);
    expect(resolved.colors.primary).toBe('#1d4ed8');
    expect(resolved.templateId).toBe('showcase');
    expect(resolved.content.faq).toEqual([]);
    expect(resolved.sections.find((item) => item.key === 'faq')).toEqual({ key: 'faq', enabled: false });
    expect(resolved.sections).toHaveLength(STORE_TEMPLATES.showcase.sections.length);
  });
});

describe('Tienda: sección de preguntas frecuentes', () => {
  beforeEach(() => db.reset());
  afterEach(() => cleanup());

  const publish = (appearance: StoreAppearance) => {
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
          appearance,
        }),
      ),
      http.get('/api/v1/store/categories', () => HttpResponse.json({ items: [], nextCursor: null })),
      http.get('/api/v1/store/products', () => HttpResponse.json({ items: [], nextCursor: null, facets: [], priceRange: { minCop: 0, maxCop: 0 } })),
    );
  };

  const withFaq = (enabled: boolean, faq = ITEMS): StoreAppearance => {
    const base = createAppearanceForTemplate('essential');
    return {
      ...base,
      sections: base.sections.map((item) => (item.key === 'faq' ? { ...item, enabled } : item)),
      content: { ...base.content, faq },
    };
  };

  const renderStore = () =>
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } })}>
        <MemoryRouter>
          <StorefrontRoot>
            <StorefrontHome />
          </StorefrontRoot>
        </MemoryRouter>
      </QueryClientProvider>,
    );

  it('con la sección activa muestra las preguntas del negocio', async () => {
    publish(withFaq(true));
    renderStore();
    expect(await screen.findByRole('heading', { level: 2, name: 'Preguntas frecuentes' }, SLOW)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: ITEMS[1]?.question ?? '' })).toBeInTheDocument();
  });

  it('apagada, o activa sin preguntas, no deja nada', async () => {
    publish(withFaq(false));
    const first = renderStore();
    await screen.findByRole('heading', { level: 1 }, SLOW);
    expect(screen.queryByRole('heading', { name: 'Preguntas frecuentes' })).not.toBeInTheDocument();
    first.unmount();

    publish(withFaq(true, []));
    renderStore();
    await screen.findByRole('heading', { level: 1 }, SLOW);
    expect(screen.queryByRole('heading', { name: 'Preguntas frecuentes' })).not.toBeInTheDocument();
  });

  it('la apariencia por defecto no cambia: la sección no aparece', async () => {
    publish(DEFAULT_APPEARANCE);
    renderStore();
    await screen.findByRole('heading', { level: 1 }, SLOW);
    expect(screen.queryByRole('heading', { name: 'Preguntas frecuentes' })).not.toBeInTheDocument();
  });
});

describe('Editor: preguntas frecuentes', () => {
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

  const renderEditor = () =>
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <TestDataRouter initialEntries={['/store-settings/apariencia?task=sections']}>
          <AppearanceEditorPage />
        </TestDataRouter>
      </QueryClientProvider>,
    );

  const openFaq = async () => {
    const toggle = await screen.findByRole('switch', { name: /preguntas frecuentes/i }, SLOW);
    expect(toggle).not.toBeChecked();
    fireEvent.click(toggle);
    fireEvent.click(await screen.findByRole('button', { name: /editar el contenido de preguntas frecuentes/i }));
  };

  it('se activa, se escribe una pregunta con su respuesta y se guarda como borrador', async () => {
    renderEditor();
    await openFaq();
    fireEvent.click(await screen.findByRole('button', { name: /agregar pregunta/i }));
    fireEvent.change(screen.getByLabelText(/^pregunta 1$/i), { target: { value: '¿Hacen envíos?' } });
    fireEvent.change(screen.getByLabelText(/^respuesta 1$/i), { target: { value: 'A todo el país.' } });
    fireEvent.click(screen.getByRole('button', { name: /^guardar$/i }));

    await waitFor(() => expect(db.storeSettings.appearance.content.faq).toEqual([{ question: '¿Hacen envíos?', answer: 'A todo el país.' }]), SLOW);
    expect(db.storeSettings.appearance.sections.find((item) => item.key === 'faq')?.enabled).toBe(true);
    expect(db.storeSettings.publishedAppearance.content.faq ?? []).toEqual([]);
  }, 30000);

  it('pide pregunta y respuesta, y no deja guardar una fila vacía', async () => {
    renderEditor();
    await openFaq();
    fireEvent.click(await screen.findByRole('button', { name: /agregar pregunta/i }));
    fireEvent.click(screen.getByRole('button', { name: /^guardar$/i }));
    expect(await screen.findByText(/escribe la pregunta y su respuesta/i)).toBeInTheDocument();
    expect(db.storeSettings.appearance.content.faq ?? []).toEqual([]);
  });

  it('reordena con botones, quita filas y respeta el tope de preguntas y de caracteres', async () => {
    renderEditor();
    await openFaq();
    const add = () => screen.getByRole('button', { name: /agregar pregunta/i });
    fireEvent.click(await screen.findByRole('button', { name: /agregar pregunta/i }));
    fireEvent.change(screen.getByLabelText(/^pregunta 1$/i), { target: { value: 'Uno' } });
    fireEvent.click(add());
    fireEvent.change(screen.getByLabelText(/^pregunta 2$/i), { target: { value: 'Dos' } });

    expect(screen.getByLabelText(/^pregunta 1$/i)).toHaveAttribute('maxlength', String(CONTENT_LIMITS.faqQuestion));
    expect(screen.getByLabelText(/^respuesta 1$/i)).toHaveAttribute('maxlength', String(CONTENT_LIMITS.faqAnswer));
    expect(screen.getByRole('button', { name: /subir la pregunta 1/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /bajar la pregunta 2/i })).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: /subir la pregunta 2/i }));
    expect(screen.getByLabelText(/^pregunta 1$/i)).toHaveValue('Dos');
    expect(screen.getByLabelText(/^pregunta 2$/i)).toHaveValue('Uno');

    for (let index = 2; index < CONTENT_LIMITS.faqItems; index += 1) fireEvent.click(add());
    expect(screen.getAllByLabelText(/^pregunta \d$/i)).toHaveLength(CONTENT_LIMITS.faqItems);
    expect(screen.queryByRole('button', { name: /agregar pregunta/i })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /quitar la pregunta 1/i }));
    expect(screen.getAllByLabelText(/^pregunta \d$/i)).toHaveLength(CONTENT_LIMITS.faqItems - 1);
    expect(screen.getByRole('button', { name: /agregar pregunta/i })).toBeInTheDocument();
  });

  it('la vista previa se carga en su propio documento con la ruta real de la tienda', async () => {
    const { container } = renderEditor();
    await openFaq();
    fireEvent.click(await screen.findByRole('button', { name: /agregar pregunta/i }));
    fireEvent.change(screen.getByLabelText(/^pregunta 1$/i), { target: { value: '¿Hacen envíos?' } });
    fireEvent.change(screen.getByLabelText(/^respuesta 1$/i), { target: { value: 'A todo el país.' } });

    const preview = container.querySelector('iframe');
    expect(preview).not.toBeNull();
    expect(preview?.getAttribute('src')).toContain('la-jugueteria.localhost');
    expect(preview?.getAttribute('src')).toContain('preview=appearance');
    expect(preview?.getAttribute('srcdoc')).toBeNull();
  }, 30000);
});
