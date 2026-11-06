import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { axe } from 'jest-axe';
import { QueryClient, QueryClientProvider, useMutation } from '@tanstack/react-query';
import { db } from '@/mocks/db';
import { AppearanceEditorPage } from '@/features/store-settings';
import { createAppearanceForTemplate, DEFAULT_APPEARANCE } from '@/shared/storefront-theme';
import { TestDataRouter } from './TestDataRouter';

let currentRole: 'owner' | 'viewer' = 'owner';

// jsdom y el fetch de Node no comparten FormData: la subida se simula en el hook y el endpoint se prueba aparte.
vi.mock('@/features/store-settings/api/useAppearanceImage', () => ({
  useUploadAppearanceImage: () =>
    useMutation({
      mutationFn: async ({ file, kind }: { file: File; kind: string }) => ({
        url: `https://cdn.ejemplo.co/tienda/${kind}/${file.name}`,
        width: 1200,
        height: 800,
      }),
    }),
  useAppearanceMediaLibrary: () => ({
    data: [
      {
        id: 'media_jugueteria_portada',
        url: 'https://placehold.co/1600x900/e0e7ff/1e3a8a?text=Portada',
        fileName: 'portada-jugueteria.webp',
        width: 1600,
        height: 900,
        createdAt: '2026-10-28T14:10:00.000Z',
      },
    ],
    isLoading: false,
    error: null,
    refetch: () => undefined,
  }),
}));

vi.mock('@/shared/session', () => ({
  useSession: () => ({
    user: { id: 'usr_1', email: 'a@b.co', fullName: 'Ana', role: currentRole, tenantId: 'tenant_1' },
    isAuthenticated: true,
  }),
}));

/** El editor se prueba en escritorio: lateral y vista previa a la vez (en móvil la vista previa va en una hoja). */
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

const renderPage = (entry = '/store-settings/apariencia') => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <TestDataRouter initialEntries={[entry]}>
        <AppearanceEditorPage />
      </TestDataRouter>
    </QueryClientProvider>,
  );
};

/** Guardar y publicar pasan por el servidor simulado con la pantalla completa montada: jsdom tarda más que el margen por defecto. */
const SLOW = { timeout: 12000 };
const save = () => screen.getByRole('button', { name: /^guardar$/i });
const publish = () => screen.getByRole('button', { name: /publicar apariencia/i });

/** Abre una fila plegable de «Diseño» (Plantilla, Colores, Tipografía, Forma y densidad, Logo). */
const openRow = async (name: RegExp) => {
  const row = await screen.findByRole('button', { name });
  if (row.getAttribute('aria-expanded') !== 'true') fireEvent.click(row);
};
const goToContent = async () => fireEvent.click(await screen.findByRole('tab', { name: /contenido/i }));
/** En «Contenido», despliega los textos e imágenes de una sección. */
const openSection = async (name: RegExp) => fireEvent.click(await screen.findByRole('button', { name }));
const pickTemplate = async (name: RegExp) => {
  await openRow(/^plantilla/i);
  fireEvent.click(await screen.findByRole('radio', { name }));
};
const primaryColor = async () => {
  await openRow(/^colores/i);
  return screen.findByLabelText<HTMLInputElement>(/^color principal/i);
};

describe('Editor de apariencia (/store-settings/apariencia)', () => {
  beforeEach(() => {
    db.reset();
    // El mock de demostración arranca con una tienda publicada y muy personalizada; el editor se prueba
    // sobre la plantilla base (sin estructura) para que cada caso controle su propio punto de partida.
    const base = createAppearanceForTemplate('essential');
    db.storeSettings = { ...db.storeSettings, appearance: base, publishedAppearance: base };
    currentRole = 'owner';
    stubDesktop();
    URL.createObjectURL = vi.fn(() => 'blob:vista-previa');
    URL.revokeObjectURL = vi.fn();
  });
  afterEach(() => vi.restoreAllMocks());

  it('muestra los grupos Diseño y Contenido, las filas con su valor actual y una vista previa aislada con selector de dispositivo', async () => {
    const { container } = renderPage();
    // El título también existe en el esqueleto de carga: se espera al editor ya montado.
    expect(await screen.findByRole('tab', { name: /diseño/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: /apariencia de la tienda/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /contenido/i })).toBeInTheDocument();

    // Cada fila cerrada ya enseña su valor, sin abrirla.
    expect(screen.getByRole('button', { name: /^plantilla.*esencial/i })).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByRole('button', { name: /^tipografía.*del sistema/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^logo.*sin logo/i })).toBeInTheDocument();

    await openRow(/^plantilla/i);
    expect(screen.getAllByRole('radio', { name: /^(esencial|vitrina|servicios)/i })).toHaveLength(3);
    expect(screen.getByRole('radio', { name: /^esencial/i })).toBeChecked();

    const preview = container.querySelector('iframe');
    expect(preview?.getAttribute('title')).toMatch(/vista previa/i);
    expect(preview).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByText(/los productos son de ejemplo/i)).toBeInTheDocument();
    const device = within(screen.getByRole('radiogroup', { name: /ancho de la vista previa/i }));
    expect(device.getByRole('radio', { name: /^escritorio · 1280 px$/i })).toBeChecked();
    expect(device.getByRole('radio', { name: /^tablet · 768 px$/i })).not.toBeChecked();
    expect(device.getByRole('radio', { name: /^móvil · 375 px$/i })).not.toBeChecked();

    // La tienda real vive en su propio host y documento, no en un portal dentro del panel.
    expect(preview?.getAttribute('src')).toContain('la-jugueteria.localhost');
    expect(preview?.getAttribute('src')).toContain('preview=appearance');
    expect(preview?.getAttribute('srcdoc')).toBeNull();
  });

  it('solo hay una fila de Diseño abierta a la vez', async () => {
    renderPage();
    await openRow(/^plantilla/i);
    expect(screen.getByRole('button', { name: /^plantilla/i })).toHaveAttribute('aria-expanded', 'true');

    fireEvent.click(await screen.findByRole('button', { name: /^colores/i }));
    expect(screen.getByRole('button', { name: /^colores/i })).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('button', { name: /^plantilla/i })).toHaveAttribute('aria-expanded', 'false');
  });

  it('el grupo activo viaja en la URL (?panel=) y sobrevive a la recarga', async () => {
    renderPage('/store-settings/apariencia?panel=content');
    expect(await screen.findByRole('tab', { name: /contenido/i })).toHaveAttribute('aria-selected', 'true');
    expect(await screen.findByRole('heading', { name: /secciones del inicio/i })).toBeInTheDocument();
  });

  it('cambiar de plantilla se guarda como borrador y la apariencia publicada no se toca hasta publicar', async () => {
    renderPage();
    await screen.findByRole('button', { name: /^plantilla/i });
    expect(publish()).toBeDisabled();

    await pickTemplate(/^servicios/i);
    // Un solo mensaje de estado: la cabecera. «Publicar» deshabilitado se explica con aria-describedby.
    const status = await screen.findByText(/tus cambios aún no se han guardado/i);
    expect(publish()).toBeDisabled();
    expect(publish().getAttribute('aria-describedby')).toBe(status.id);

    fireEvent.click(save());
    expect(await screen.findByText(/tienes cambios guardados sin publicar/i, undefined, SLOW)).toBeInTheDocument();
    expect(db.storeSettings.appearance.templateId).toBe('services');
    expect(db.storeSettings.publishedAppearance.templateId).toBe('essential');

    fireEvent.click(publish());
    expect(await screen.findByText(/apariencia publicada\. tu tienda ya la usa/i, undefined, SLOW)).toBeInTheDocument();
    expect(db.storeSettings.publishedAppearance.templateId).toBe('services');
    expect(screen.getByText(/^apariencia publicada$/i)).toBeInTheDocument();
  });

  it('guardar solo envía la apariencia: un dato legal faltante o inválido no bloquea el diseño (PATCH parcial)', async () => {
    db.storeSettings = {
      ...db.storeSettings,
      legalData: { ...db.storeSettings.legalData, companyName: '', rutFileName: '', rutFileUrl: '' },
    };
    const versionBefore = db.storeSettings.version;
    renderPage();
    await pickTemplate(/^vitrina/i);

    fireEvent.click(save());
    expect(await screen.findByText(/tienes cambios guardados sin publicar/i, undefined, SLOW)).toBeInTheDocument();
    expect(screen.queryByText(/no pudimos guardar/i)).not.toBeInTheDocument();
    expect(db.storeSettings.appearance.templateId).toBe('showcase');
    expect(db.storeSettings.legalData.companyName).toBe('');
    expect(db.storeSettings.version).toBe(versionBefore + 1);
  });

  it('un color sin contraste muestra el aviso en español y ofrece una variante accesible', async () => {
    renderPage();
    fireEvent.change(await primaryColor(), { target: { value: '#ffeb3b' } });

    expect(await screen.findByText(/no tiene suficiente contraste/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^usar #/i }));
    await waitFor(() => expect(screen.queryByText(/no tiene suficiente contraste/i)).not.toBeInTheDocument());
  });

  it('no deja guardar un color ilegible, abre la fila con el error y lo lleva a corregirlo', async () => {
    renderPage();
    fireEvent.change(await primaryColor(), { target: { value: '#ffeb3b' } });
    // Al cerrar la fila, el error la mantiene abierta y la marca.
    await screen.findByText(/no tiene suficiente contraste/i);
    fireEvent.click(screen.getByRole('button', { name: /^colores/i }));
    expect(screen.getByRole('button', { name: /^colores/i })).toHaveAttribute('aria-expanded', 'true');

    fireEvent.click(save());
    expect(await screen.findByText(/no tiene suficiente contraste/i)).toBeInTheDocument();
    expect(db.storeSettings.appearance.colors.primary).toBe(DEFAULT_APPEARANCE.colors.primary);
  });

  it('las secciones obligatorias no se apagan y las demás sí', async () => {
    renderPage();
    await pickTemplate(/^servicios/i);
    await goToContent();
    const contact = await screen.findByRole('switch', { name: /contacto/i });
    expect(contact).toBeChecked();
    expect(contact).toBeDisabled();

    const how = screen.getByRole('switch', { name: /cómo funciona/i });
    expect(how).toBeEnabled();
    fireEvent.click(how);
    expect(how).not.toBeChecked();
    // Una sección apagada ya no ofrece editar su contenido.
    expect(screen.queryByRole('button', { name: /editar el contenido de cómo funciona/i })).not.toBeInTheDocument();
  });

  it('reordena las secciones del inicio y guarda el orden en el borrador', async () => {
    const publishedBefore = JSON.stringify(db.storeSettings.publishedAppearance);
    renderPage();
    await pickTemplate(/^servicios/i);
    await goToContent();

    fireEvent.click(await screen.findByRole('button', { name: /mover cómo funciona hacia arriba/i }));
    expect(await screen.findByText(/ahora está en la posición 2 de/i)).toBeInTheDocument();

    fireEvent.click(save());
    await screen.findByText(/tienes cambios guardados sin publicar/i, undefined, SLOW);
    expect(db.storeSettings.appearance.sections.map((section) => section.key)).toEqual([
      'hero',
      'how_it_works',
      'featured',
      'story',
      'testimonials',
      'partners',
      'faq',
      'contact',
      'policies',
    ]);
    expect(JSON.stringify(db.storeSettings.publishedAppearance)).toBe(publishedBefore);
  });

  it('deshace y rehace los cambios de apariencia sin guardar', async () => {
    renderPage();
    const primary = await primaryColor();
    const initial = primary.value;
    const next = initial === '#1d4ed8' ? '#0f766e' : '#1d4ed8';

    fireEvent.change(primary, { target: { value: next } });
    expect(primary).toHaveValue(next);

    fireEvent.click(screen.getByRole('button', { name: /^deshacer/i }));
    await waitFor(() => expect(screen.getByLabelText(/^color principal/i)).toHaveValue(initial));

    fireEvent.click(screen.getByRole('button', { name: /^rehacer/i }));
    await waitFor(() => expect(screen.getByLabelText(/^color principal/i)).toHaveValue(next));
  });

  it('elige una imagen de la biblioteca (un solo acceso) y ajusta su encuadre', async () => {
    renderPage();
    await goToContent();
    await openSection(/editar el contenido de portada/i);
    const heroGroup = await screen.findByRole('group', { name: /imagen de portada/i });
    // Un solo botón de imagen: la biblioteca ofrece además subir una nueva.
    expect(within(heroGroup).queryByRole('button', { name: /^biblioteca$/i })).not.toBeInTheDocument();
    fireEvent.click(within(heroGroup).getByRole('button', { name: /elegir imagen/i }));

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('button', { name: /subir una imagen nueva/i })).toBeInTheDocument();
    fireEvent.click(await within(dialog).findByRole('button', { name: /portada-jugueteria\.webp/i }));
    fireEvent.change(within(dialog).getByLabelText(/encuadre horizontal/i), { target: { value: '25' } });
    fireEvent.click(within(dialog).getByRole('button', { name: /usar esta imagen/i }));

    fireEvent.change(await screen.findByLabelText(/texto alternativo de imagen de portada/i), { target: { value: 'Fachada de la juguetería' } });
    fireEvent.click(save());
    await screen.findByText(/tienes cambios guardados sin publicar/i, undefined, SLOW);
    expect(db.storeSettings.appearance.hero).toMatchObject({
      url: 'https://placehold.co/1600x900/e0e7ff/1e3a8a?text=Portada',
      alt: 'Fachada de la juguetería',
      width: 1600,
      height: 900,
      focalX: 0.25,
    });
  });

  it('los pasos de «Cómo funciona» se escriben, se quitan y piden título y descripción', async () => {
    renderPage();
    await pickTemplate(/^servicios/i);
    await goToContent();
    await openSection(/editar el contenido de cómo funciona/i);
    fireEvent.click(await screen.findByRole('button', { name: /añadir paso/i }));
    expect(screen.getByLabelText(/título del paso 1/i)).toBeInTheDocument();

    fireEvent.click(save());
    expect(await screen.findByText(/completa el título y la descripción del paso/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /quitar paso 1/i }));
    expect(screen.queryByLabelText(/título del paso 1/i)).not.toBeInTheDocument();
  });

  it('una imagen exige texto alternativo, se sube al guardar y queda con la URL del servidor', async () => {
    renderPage();
    await goToContent();
    await openSection(/editar el contenido de portada/i);
    const input = await screen.findByLabelText(/^imagen de portada$/i);
    fireEvent.change(input, { target: { files: [new File(['x'], 'portada.png', { type: 'image/png' })] } });
    expect(await screen.findByText(/se subirá al guardar/i)).toBeInTheDocument();

    fireEvent.click(save());
    expect(await screen.findByText(/escribe el texto alternativo de la imagen/i)).toBeInTheDocument();
    expect(db.storeSettings.appearance.hero).toBeNull();

    fireEvent.change(screen.getByLabelText(/texto alternativo de imagen de portada/i), { target: { value: 'Vitrina del local' } });
    fireEvent.click(save());
    await screen.findByText(/tienes cambios guardados sin publicar/i, undefined, SLOW);
    expect(db.storeSettings.appearance.hero).toMatchObject({
      url: 'https://cdn.ejemplo.co/tienda/hero/portada.png',
      alt: 'Vitrina del local',
      width: 1200,
      height: 800,
    });
  });

  it('rechaza una imagen de tipo o peso no admitidos', async () => {
    renderPage();
    await openRow(/^logo/i);
    const input = await screen.findByLabelText(/^logo$/i);
    fireEvent.change(input, { target: { files: [new File(['x'], 'logo.gif', { type: 'image/gif' })] } });
    expect(await screen.findByText(/jpg, png o webp\./i)).toBeInTheDocument();

    const big = new File([new Uint8Array(2 * 1024 * 1024 + 1)], 'logo.png', { type: 'image/png' });
    fireEvent.change(input, { target: { files: [big] } });
    expect(await screen.findByText(/pesa más de 2 mb/i)).toBeInTheDocument();
  });

  it('restablecer la plantilla pide confirmación y devuelve los valores iniciales', async () => {
    renderPage();
    await pickTemplate(/^vitrina/i);
    fireEvent.change(await primaryColor(), { target: { value: '#1d4ed8' } });

    fireEvent.click(screen.getByRole('button', { name: /restablecer plantilla/i }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: /^restablecer$/i }));

    await waitFor(() => expect(screen.getByLabelText(/^color principal/i)).toHaveValue(DEFAULT_APPEARANCE.colors.primary));
    await openRow(/^plantilla/i);
    expect(screen.getByRole('radio', { name: /^vitrina/i })).toBeChecked();
  });

  it('«Volver a lo publicado» solo se ofrece si hay diferencias y pide confirmación', async () => {
    renderPage();
    const back = await screen.findByRole('button', { name: /volver a lo publicado/i });
    expect(back).toBeDisabled();

    const primary = await primaryColor();
    const published = db.storeSettings.publishedAppearance.colors.primary;
    fireEvent.change(primary, { target: { value: published === '#1d4ed8' ? '#0f766e' : '#1d4ed8' } });
    await waitFor(() => expect(screen.getByRole('button', { name: /volver a lo publicado/i })).toBeEnabled());

    fireEvent.click(screen.getByRole('button', { name: /volver a lo publicado/i }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/¿volver a la versión publicada\?/i)).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: /volver a lo publicado/i }));

    await waitFor(() => expect(screen.getByLabelText(/^color principal/i)).toHaveValue(published));
    // Sigue siendo un borrador local: no se envió nada al servidor.
    expect(db.storeSettings.appearance.colors.primary).toBe(published);
  });

  it('la pantalla no tiene violaciones de accesibilidad detectables', async () => {
    const { container } = renderPage();
    await screen.findByRole('tab', { name: /diseño/i });
    const results = await axe(container);
    expect(results.violations).toEqual([]);
  });

  it('con un rol de solo lectura nada se puede cambiar, guardar ni publicar', async () => {
    currentRole = 'viewer';
    renderPage();
    await openRow(/^plantilla/i);
    expect(await screen.findByRole('radio', { name: /^servicios/i })).toBeDisabled();
    expect(await primaryColor()).toBeDisabled();
    expect(publish()).toBeDisabled();
    expect(save()).toBeDisabled();
    expect(screen.getByText(/puede ver el editor, pero no modificarlo/i)).toBeInTheDocument();
  });
  describe('aviso de portada sin imagen', () => {
    const HERO = { url: 'https://placehold.co/1600x900', alt: 'Fachada', width: 1600, height: 900, focalX: 0.5, focalY: 0.5 };
    const IMAGE_NOTICE = /mientras tanto se verá el banner con tu color/i;
    const SPLIT_NOTICE = /la portada dividida se verá solo con texto/i;
    const setAppearance = (patch: Partial<typeof db.storeSettings.appearance>) => {
      db.storeSettings = { ...db.storeSettings, appearance: { ...db.storeSettings.appearance, ...patch } };
    };
    const openHero = async () => {
      renderPage();
      await goToContent();
      await openSection(/editar el contenido de portada/i);
      await screen.findByRole('radiogroup', { name: /estilo de la portada/i });
    };

    it('aparece al elegir «Con imagen» sin imagen y desaparece con otro estilo', async () => {
      setAppearance({ templateId: 'essential', heroVariant: 'compact', hero: null });
      await openHero();
      expect(screen.queryByText(IMAGE_NOTICE)).not.toBeInTheDocument();

      fireEvent.click(screen.getByRole('radio', { name: /^con imagen$/i }));
      // Se anuncia a lectores de pantalla como estado, sin quitar el foco.
      expect(screen.getByText(IMAGE_NOTICE).closest('[role="status"]')).not.toBeNull();

      fireEvent.click(screen.getByRole('radio', { name: /^banner$/i }));
      expect(screen.queryByText(IMAGE_NOTICE)).not.toBeInTheDocument();
    });

    it('con «Dividida» avisa que la portada será solo texto', async () => {
      setAppearance({ templateId: 'essential', heroVariant: 'compact', hero: null });
      await openHero();
      fireEvent.click(screen.getByRole('radio', { name: /^dividida$/i }));
      expect(screen.getByText(SPLIT_NOTICE)).toBeInTheDocument();
      expect(screen.queryByText(IMAGE_NOTICE)).not.toBeInTheDocument();
    });

    it('«Según la plantilla» avisa solo cuando la plantilla pide imagen', async () => {
      setAppearance({ templateId: 'showcase', heroVariant: 'template', hero: null });
      await openHero();
      expect(screen.getByText(IMAGE_NOTICE)).toBeInTheDocument();
      cleanup();

      setAppearance({ templateId: 'essential', heroVariant: 'template', hero: null });
      await openHero();
      expect(screen.queryByText(IMAGE_NOTICE)).not.toBeInTheDocument();
      expect(screen.queryByText(SPLIT_NOTICE)).not.toBeInTheDocument();
    });

    it('no aparece cuando ya hay imagen de portada', async () => {
      setAppearance({ templateId: 'essential', heroVariant: 'image', hero: HERO });
      await openHero();
      expect(screen.queryByText(IMAGE_NOTICE)).not.toBeInTheDocument();
      expect(screen.queryByText(SPLIT_NOTICE)).not.toBeInTheDocument();
    });
  });
});
