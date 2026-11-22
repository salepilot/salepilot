import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppearanceEditorPage } from '@/features/store-settings';
import { AppearancePreview } from '@/features/store-settings/components/appearance/AppearancePreview';
import { useAppearanceValue, type AppearanceFormValues } from '@/features/store-settings/hooks/useAppearanceValue';
import { db } from '@/mocks/db';
import { toStoreSettings } from '@/mocks/storeSettingsHandlers';
import {
  STORE_PREVIEW_READY,
  STORE_PREVIEW_UPDATE,
  createAppearanceForTemplate,
  createProductTemplate,
  fromLegacyAppearance,
  type AppearanceDocument,
  type StoreAppearance,
} from '@/shared/storefront-theme';
import { TestDataRouter } from './TestDataRouter';
import { expectDefined } from './expectDefined';

vi.mock('@/shared/session', () => ({
  useSession: () => ({
    user: { id: 'usr_1', email: 'a@b.co', fullName: 'Ana', role: 'owner', tenantId: 'tenant_1' },
    isAuthenticated: true,
  }),
}));

const SLOW = { timeout: 15000 };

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
};

const renderEditor = () => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <TestDataRouter initialEntries={['/store-settings/apariencia']}>
        <AppearanceEditorPage />
      </TestDataRouter>
    </QueryClientProvider>,
  );
};

const openTask = async (name: RegExp) => {
  const done = screen.queryByRole('button', { name: /^listo$/i });
  if (done) fireEvent.click(done);
  fireEvent.click(await screen.findByRole('button', { name }, SLOW));
};

const productSectionId = (appearance: StoreAppearance, type: string): string => {
  const template = appearance.document?.templates.product;
  const id = template?.order.find((sectionId) => template.sections[sectionId]?.type === type);
  if (!id) throw new Error(`La plantilla no tiene la sección ${type}`);
  return id;
};

const appearanceWithProduct = (product = createProductTemplate()): StoreAppearance => {
  const base = createAppearanceForTemplate('essential');
  const legacyDocument = fromLegacyAppearance(base);
  const document: AppearanceDocument = {
    ...legacyDocument,
    templates: { ...legacyDocument.templates, product },
  };
  return { ...base, document };
};

const PreviewHarness: React.FC<{ appearance: StoreAppearance }> = ({ appearance }) => {
  const form = useForm<AppearanceFormValues>({ defaultValues: { appearance } });
  const { appearance: current } = useAppearanceValue(form);
  const template = current.document?.templates.product;
  const descriptionId = template?.order.find((sectionId) => template.sections[sectionId]?.type === 'product_description') ?? '';
  return (
    <>
      <AppearancePreview form={form} settings={{ ...toStoreSettings(), publicUrl: '', slug: '' }} />
      <p data-testid="preview-product-title">{String(template?.sections[descriptionId]?.settings.heading ?? '')}</p>
    </>
  );
};

describe('Integración OS 2.0: ficha de producto en el editor', () => {
  beforeEach(() => {
    db.reset();
    db.appearanceTourCompleted = true;
    stubDesktop();
    URL.createObjectURL = vi.fn(() => 'blob:vista-previa');
    URL.revokeObjectURL = vi.fn();
  });
  afterEach(() => vi.restoreAllMocks());

  it('edita la ficha en el borrador sin publicarla y la promueve al publicar', async () => {
    const appearance = appearanceWithProduct();
    db.storeSettings = {
      ...db.storeSettings,
      appearance: structuredClone(appearance),
      publishedAppearance: structuredClone(appearance),
    };
    const publishedBefore = JSON.stringify(db.storeSettings.publishedAppearance);
    renderEditor();

    await openTask(/^ficha de producto/i);
    fireEvent.click(await screen.findByRole('button', { name: 'Editar Descripción del producto' }, SLOW));

    const heading = await screen.findByLabelText(/^título de la sección$/i);
    fireEvent.change(heading, { target: { value: 'Descripción editada en la ficha' } });

    fireEvent.click(screen.getByRole('button', { name: /^guardar$/i }));
    await waitFor(
      () =>
        expect(
          db.storeSettings.appearance.document?.templates.product?.sections[
            productSectionId(db.storeSettings.appearance, 'product_description')
          ]?.settings.heading,
        ).toBe('Descripción editada en la ficha'),
      SLOW,
    );
    expect(JSON.stringify(db.storeSettings.publishedAppearance)).toBe(publishedBefore);
    await screen.findByText(/tienes cambios guardados sin publicar/i, undefined, SLOW);

    fireEvent.click(screen.getByRole('button', { name: /^publicar$/i }));
    await waitFor(
      () =>
        expect(
          db.storeSettings.publishedAppearance.document?.templates.product?.sections[
            productSectionId(db.storeSettings.publishedAppearance, 'product_description')
          ]?.settings.heading,
        ).toBe('Descripción editada en la ficha'),
      SLOW,
    );
    expect(db.storeAppearanceVersions[0]?.appearance.document?.templates.product).toBeDefined();
  }, 40000);

  it('crea templates.product desde el preset sin tocar la plantilla del inicio', async () => {
    const homeBefore = JSON.stringify(db.storeSettings.appearance.document?.templates.home);
    renderEditor();

    await openTask(/^ficha de producto/i);
    fireEvent.click(await screen.findByRole('button', { name: /^crear ficha de producto$/i }, SLOW));
    await screen.findByRole('button', { name: 'Editar Información y compra' }, SLOW);

    fireEvent.click(screen.getByRole('button', { name: /^guardar$/i }));
    await waitFor(() => expect(db.storeSettings.appearance.document?.templates.product).toBeDefined(), SLOW);
    expect(JSON.stringify(db.storeSettings.appearance.document?.templates.home)).toBe(homeBefore);
    expect(db.storeSettings.publishedAppearance.document?.templates.product).toBeUndefined();
  }, 40000);

  it('la vista previa recibe la plantilla de producto del formulario', async () => {
    const template = createProductTemplate();
    const descriptionId = template.order.find((id) => template.sections[id]?.type === 'product_description') ?? '';
    template.sections[descriptionId] = {
      ...expectDefined(template.sections[descriptionId]),
      settings: { heading: 'Título de la ficha en la vista previa', showSpecifications: true },
    };

    const { container } = render(<PreviewHarness appearance={appearanceWithProduct(template)} />);
    expect(screen.getByTestId('preview-product-title')).toHaveTextContent('Título de la ficha en la vista previa');

    const frame = container.querySelector('iframe');
    if (!frame?.contentWindow) throw new Error('La vista previa no montó el iframe');
    const postMessage = vi.fn();
    frame.contentWindow.postMessage = postMessage;

    act(() => {
      window.dispatchEvent(
        new MessageEvent('message', {
          data: { type: STORE_PREVIEW_READY },
          origin: window.location.origin,
          source: frame.contentWindow,
        }),
      );
    });

    await waitFor(() => expect(postMessage).toHaveBeenCalled(), SLOW);
    expect(postMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        type: STORE_PREVIEW_UPDATE,
        config: expect.objectContaining({
          appearance: expect.objectContaining({
            document: expect.objectContaining({
              templates: expect.objectContaining({
                product: expect.objectContaining({
                  sections: expect.objectContaining({
                    [descriptionId]: expect.objectContaining({
                      settings: expect.objectContaining({ heading: 'Título de la ficha en la vista previa' }),
                    }),
                  }),
                }),
              }),
            }),
          }),
        }),
      }),
      window.location.origin,
    );
  });
});
