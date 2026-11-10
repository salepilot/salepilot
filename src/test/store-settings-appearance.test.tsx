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

// Se intercepta el barril público: ImageFields consume `ImageEditorDialog` desde `@/shared/ui`,
// así que mockear la ruta interna no siempre alcanza al binding reexportado.
vi.mock('@/shared/ui', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/shared/ui')>();
  const react = await import('react');
  return {
    ...actual,
    ImageEditorDialog: ({
      isOpen,
      name,
      source,
      onCancel,
      onApply,
    }: {
      isOpen: boolean;
      name: string;
      source: File | string | null;
      onCancel: () => void;
      onApply: (file: File) => void;
    }) =>
      isOpen
        ? react.createElement(
            'div',
            { role: 'dialog', 'aria-label': `Editor de ${name}`, 'data-source': typeof source === 'string' ? source : (source?.name ?? '') },
            react.createElement('button', { type: 'button', onClick: () => onApply(new File(['x'], 'editada.webp', { type: 'image/webp' })) }, 'Usar imagen'),
            react.createElement(
              'button',
              { type: 'button', onClick: () => onApply(new File([new Uint8Array(2 * 1024 * 1024 + 1)], 'enorme.webp', { type: 'image/webp' })) },
              'Usar imagen enorme',
            ),
            react.createElement('button', { type: 'button', onClick: onCancel }, 'Cancelar'),
          )
        : null,
  };
});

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
const publish = () => within(screen.getByRole('toolbar')).getByRole('button', { name: /^publicar$/i });

/** «Listo» cierra la tarea abierta y vuelve a la lista. */
const closeTask = () => {
  const done = screen.queryByRole('button', { name: /^listo$/i });
  if (done) fireEvent.click(done);
};
/** Abre una tarea de la lista (cierra antes la que estuviera abierta). */
const openTask = async (name: RegExp) => {
  closeTask();
  fireEvent.click(await screen.findByRole('button', { name }));
};
/** Estructura con portada obligatoria, historia y preguntas frecuentes (plantilla heredada «showcase»). */
const LAYOUT_EDITORIAL = /^editorial/i;
const TASK_TEMPLATE = /^estructura de la tienda/i;
const TASK_COLORS = /^colores/i;
const TASK_LOGO = /^logo/i;
const TASK_HOME = /^portada y banners/i;
const TASK_SECTIONS = /^secciones del inicio/i;
/** Dentro de «Secciones del inicio», despliega los textos e imágenes de una sección. */
const openSection = async (name: RegExp) => fireEvent.click(await screen.findByRole('button', { name }));
const pickTemplate = async (name: RegExp) => {
  await openTask(TASK_TEMPLATE);
  fireEvent.click(await screen.findByRole('radio', { name }));
};
const primaryColor = async () => {
  await openTask(TASK_COLORS);
  return screen.findByLabelText<HTMLInputElement>(/^color principal/i);
};

describe('Editor de apariencia (/store-settings/apariencia)', () => {
  beforeEach(() => {
    db.reset();
    // El recorrido de ayuda se abre solo la primera vez; aquí se da por visto (se prueba en su propio archivo).
    db.appearanceTourCompleted = true;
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

  it('muestra las tareas por objetivo con su valor actual y una vista previa aislada con selector de dispositivo', async () => {
    const { container } = renderPage();
    // El título también existe en el esqueleto de carga: se espera al editor ya montado.
    expect(await screen.findByRole('heading', { name: /^cómo se ve$/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: /apariencia de la tienda/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /^qué dice$/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /^cómo se compra$/i })).toBeInTheDocument();

    // Cada tarea cerrada ya enseña su valor, sin abrirla.
    expect(screen.getByRole('button', { name: /^estructura de la tienda.*esencial/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^tipografía y forma.*del sistema/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^logo.*sin logo/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^anuncio superior.*sin anuncio/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^secciones del inicio.*secciones activas/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^ficha de producto/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^catálogo y carrito/i })).toBeInTheDocument();

    await openTask(TASK_TEMPLATE);
    expect(screen.getAllByRole('radio', { name: /^(catálogo grid|monoproducto|editorial|minimalista|promocional|visual)/i })).toHaveLength(6);

    const preview = container.querySelector('iframe');
    expect(preview?.getAttribute('title')).toMatch(/vista previa/i);
    expect(preview).not.toHaveAttribute('aria-hidden');
    expect(preview).not.toHaveAttribute('tabindex', '-1');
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

  it('una tarea se abre sola en un panel enfocado y «Listo» vuelve a la lista', async () => {
    renderPage();
    await openTask(TASK_TEMPLATE);
    expect(await screen.findByRole('heading', { name: /^estructura de la tienda$/i })).toBeInTheDocument();
    // En el panel ya no está la lista: solo esa tarea.
    expect(screen.queryByRole('button', { name: TASK_COLORS })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /volver a las tareas/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /^listo$/i }));
    expect(await screen.findByRole('button', { name: TASK_COLORS })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^listo$/i })).not.toBeInTheDocument();

    // La flecha del encabezado también regresa a la lista.
    await openTask(TASK_COLORS);
    fireEvent.click(screen.getByRole('button', { name: /volver a las tareas/i }));
    expect(await screen.findByRole('button', { name: TASK_TEMPLATE })).toBeInTheDocument();
  });

  it('la tarea abierta viaja en la URL (?task=) y las ya revisadas se marcan al volver a la lista', async () => {
    renderPage('/store-settings/apariencia?task=sections');
    expect(await screen.findByRole('button', { name: /volver a las tareas/i })).toBeInTheDocument();
    expect(await screen.findByRole('switch', { name: /portada/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /^listo$/i }));
    await screen.findByRole('button', { name: TASK_SECTIONS });
    // Una tarea abierta por la URL no cuenta como revisada hasta que se abre desde la lista.
    await openTask(TASK_COLORS);
    fireEvent.click(screen.getByRole('button', { name: /^listo$/i }));
    const row = await screen.findByRole('button', { name: TASK_COLORS });
    expect(within(row).getByText(/^revisada$/i)).toBeInTheDocument();
    expect(within(screen.getByRole('button', { name: TASK_LOGO })).queryByText(/^revisada$/i)).not.toBeInTheDocument();
  });

  it('cambiar de plantilla se guarda como borrador y la apariencia publicada no se toca hasta publicar', async () => {
    renderPage();
    await screen.findByRole('button', { name: TASK_TEMPLATE });
    expect(publish()).toBeDisabled();

    await pickTemplate(LAYOUT_EDITORIAL);
    // Un solo mensaje de estado: la cabecera. «Publicar» deshabilitado se explica con aria-describedby.
    const status = await screen.findByText(/tus cambios aún no se han guardado/i);
    expect(publish()).toBeDisabled();
    expect(publish().getAttribute('aria-describedby')).toBe(status.id);

    fireEvent.click(save());
    expect(await screen.findByText(/tienes cambios guardados sin publicar/i, undefined, SLOW)).toBeInTheDocument();
    expect(db.storeSettings.appearance.templateId).toBe('showcase');
    expect(db.storeSettings.publishedAppearance.templateId).toBe('essential');

    fireEvent.click(publish());
    expect(await screen.findByText(/apariencia publicada\. tu tienda ya la usa/i, undefined, SLOW)).toBeInTheDocument();
    expect(db.storeSettings.publishedAppearance.templateId).toBe('showcase');
    expect(screen.getByText(/^apariencia publicada$/i)).toBeInTheDocument();
  }, 30000);

  it('guardar solo envía la apariencia: un dato legal faltante o inválido no bloquea el diseño (PATCH parcial)', async () => {
    db.storeSettings = {
      ...db.storeSettings,
      legalData: { ...db.storeSettings.legalData, companyName: '', rutFileName: '', rutFileUrl: '' },
    };
    const versionBefore = db.storeSettings.version;
    renderPage();
    await pickTemplate(LAYOUT_EDITORIAL);

    fireEvent.click(save());
    expect(await screen.findByText(/tienes cambios guardados sin publicar/i, undefined, SLOW)).toBeInTheDocument();
    expect(screen.queryByText(/no pudimos guardar/i)).not.toBeInTheDocument();
    expect(db.storeSettings.appearance.templateId).toBe('showcase');
    expect(db.storeSettings.legalData.companyName).toBe('');
    expect(db.storeSettings.version).toBe(versionBefore + 1);
  }, 30000);

  it('un color sin contraste muestra el aviso en español y ofrece una variante accesible', async () => {
    renderPage();
    fireEvent.change(await primaryColor(), { target: { value: '#ffeb3b' } });

    expect(await screen.findByText(/no tiene suficiente contraste/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^usar #/i }));
    await waitFor(() => expect(screen.queryByText(/no tiene suficiente contraste/i)).not.toBeInTheDocument());
  });

  it('no deja guardar un color ilegible, marca la tarea «Por corregir» y lleva a corregirlo', async () => {
    renderPage();
    fireEvent.change(await primaryColor(), { target: { value: '#ffeb3b' } });
    await screen.findByText(/no tiene suficiente contraste/i);

    fireEvent.click(save());
    expect(await screen.findByText(/no tiene suficiente contraste/i)).toBeInTheDocument();
    expect(db.storeSettings.appearance.colors.primary).toBe(DEFAULT_APPEARANCE.colors.primary);

    // Al volver a la lista, la tarea con el error lo anuncia.
    fireEvent.click(screen.getByRole('button', { name: /^listo$/i }));
    const row = await screen.findByRole('button', { name: TASK_COLORS });
    expect(within(row).getByText(/^por corregir$/i)).toBeInTheDocument();
  });

  it('las secciones obligatorias no se apagan y las demás sí', async () => {
    renderPage();
    await pickTemplate(LAYOUT_EDITORIAL);
    await openTask(TASK_SECTIONS);
    const hero = await screen.findByRole('switch', { name: /portada/i });
    expect(hero).toBeChecked();
    expect(hero).toBeDisabled();

    const story = screen.getByRole('switch', { name: /nuestra historia/i });
    expect(story).toBeEnabled();
    expect(screen.getByRole('button', { name: /editar el contenido de nuestra historia/i })).toBeInTheDocument();
    fireEvent.click(story);
    expect(story).not.toBeChecked();
    // Una sección apagada ya no ofrece editar su contenido.
    expect(screen.queryByRole('button', { name: /editar el contenido de nuestra historia/i })).not.toBeInTheDocument();
  });

  it('reordena las secciones del inicio y guarda el orden en el borrador', async () => {
    const publishedBefore = JSON.stringify(db.storeSettings.publishedAppearance);
    renderPage();
    await pickTemplate(LAYOUT_EDITORIAL);
    await openTask(TASK_SECTIONS);

    fireEvent.click(await screen.findByRole('button', { name: /mover nuestra historia hacia arriba/i }));
    expect(await screen.findByText(/ahora está en la posición 2 de/i)).toBeInTheDocument();

    fireEvent.click(save());
    await screen.findByText(/tienes cambios guardados sin publicar/i, undefined, SLOW);
    expect(db.storeSettings.appearance.sections.map((section) => section.key)).toEqual([
      'hero',
      'story',
      'banners',
      'featured',
      'categories',
      'testimonials',
      'partners',
      'faq',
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

  it('elige una imagen de la biblioteca, la edita antes de usarla y exige texto alternativo para guardar', async () => {
    renderPage();
    await openTask(TASK_HOME);
    const heroGroup = await screen.findByRole('group', { name: /imagen de portada/i });
    // Un solo botón de imagen: la biblioteca ofrece además subir una nueva.
    expect(within(heroGroup).queryByRole('button', { name: /^biblioteca$/i })).not.toBeInTheDocument();
    fireEvent.click(within(heroGroup).getByRole('button', { name: /elegir imagen/i }));

    const library = await screen.findByRole('dialog');
    expect(within(library).getByRole('button', { name: /subir una imagen nueva/i })).toBeInTheDocument();
    fireEvent.click(await within(library).findByRole('button', { name: /portada-jugueteria\.webp/i }));
    fireEvent.click(within(library).getByRole('button', { name: /^editar y usar$/i }));

    // La foto elegida no se usa de inmediato: se abre el editor con ella.
    const editor = await screen.findByRole('dialog', { name: /editor de imagen de portada/i });
    expect(editor.getAttribute('data-source')).toBe('https://placehold.co/1600x900/e0e7ff/1e3a8a?text=Portada');
    fireEvent.click(within(editor).getByRole('button', { name: /^usar imagen$/i }));
    expect(await screen.findByText(/se subirá al guardar/i)).toBeInTheDocument();

    fireEvent.click(save());
    expect(await screen.findByText(/escribe el texto alternativo de la imagen/i)).toBeInTheDocument();
    expect(db.storeSettings.appearance.hero).toBeNull();

    fireEvent.change(screen.getByLabelText(/texto alternativo de imagen de portada/i), { target: { value: 'Fachada de la juguetería' } });
    fireEvent.click(save());
    await screen.findByText(/tienes cambios guardados sin publicar/i, undefined, SLOW);
    expect(db.storeSettings.appearance.hero).toMatchObject({
      url: 'https://cdn.ejemplo.co/tienda/hero/editada.webp',
      alt: 'Fachada de la juguetería',
    });
  });

  it('cancelar el editor no cambia la imagen', async () => {
    renderPage();
    await openTask(TASK_HOME);
    const heroGroup = await screen.findByRole('group', { name: /imagen de portada/i });
    fireEvent.click(within(heroGroup).getByRole('button', { name: /elegir imagen/i }));
    const library = await screen.findByRole('dialog');
    fireEvent.click(await within(library).findByRole('button', { name: /portada-jugueteria\.webp/i }));
    fireEvent.click(within(library).getByRole('button', { name: /^editar y usar$/i }));

    const editor = await screen.findByRole('dialog', { name: /editor de imagen de portada/i });
    fireEvent.click(within(editor).getByRole('button', { name: /^cancelar$/i }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.queryByText(/se subirá al guardar/i)).not.toBeInTheDocument();
    expect(save()).toBeDisabled();
  });

  it('las preguntas frecuentes se escriben, se quitan y piden pregunta y respuesta', async () => {
    renderPage();
    await pickTemplate(LAYOUT_EDITORIAL);
    await openTask(TASK_SECTIONS);
    fireEvent.click(await screen.findByRole('switch', { name: /preguntas frecuentes/i }));
    await openSection(/editar el contenido de preguntas frecuentes/i);
    fireEvent.click(await screen.findByRole('button', { name: /agregar pregunta/i }));
    expect(screen.getByLabelText(/^pregunta 1$/i)).toBeInTheDocument();

    fireEvent.click(save());
    expect(await screen.findByText(/escribe la pregunta y su respuesta/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /quitar la pregunta 1/i }));
    expect(screen.queryByLabelText(/^pregunta 1$/i)).not.toBeInTheDocument();
  });

  it('un archivo nuevo se edita antes de usarse y queda con la URL del servidor al guardar', async () => {
    renderPage();
    await openTask(TASK_HOME);
    const input = await screen.findByLabelText(/^imagen de portada$/i, { selector: 'input' });
    fireEvent.change(input, { target: { files: [new File(['x'], 'portada.png', { type: 'image/png' })] } });

    const editor = await screen.findByRole('dialog', { name: /editor de imagen de portada/i });
    expect(editor.getAttribute('data-source')).toBe('portada.png');
    fireEvent.click(within(editor).getByRole('button', { name: /^usar imagen$/i }));
    fireEvent.change(await screen.findByLabelText(/texto alternativo de imagen de portada/i), { target: { value: 'Vitrina del local' } });

    fireEvent.click(save());
    await screen.findByText(/tienes cambios guardados sin publicar/i, undefined, SLOW);
    expect(db.storeSettings.appearance.hero).toMatchObject({
      url: 'https://cdn.ejemplo.co/tienda/hero/editada.webp',
      alt: 'Vitrina del local',
      width: 1200,
      height: 800,
    });
  });

  it('rechaza un tipo no admitido antes de abrir el editor y un resultado de más de 2 MB después de editarlo', async () => {
    renderPage();
    await openTask(TASK_LOGO);
    const input = await screen.findByLabelText<HTMLInputElement>(/^logo$/i, { selector: 'input' });
    fireEvent.change(input, { target: { files: [new File(['x'], 'logo.gif', { type: 'image/gif' })] } });
    expect(await screen.findByText(/jpg, png o webp\./i)).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    fireEvent.change(input, { target: { files: [new File(['x'], 'logo.png', { type: 'image/png' })] } });
    const editor = await screen.findByRole('dialog', { name: /editor de logo/i });
    fireEvent.click(within(editor).getByRole('button', { name: /^usar imagen enorme$/i }));
    expect(await screen.findByText(/pesa más de 2 mb/i)).toBeInTheDocument();
  });

  it('restablecer la plantilla pide confirmación y devuelve los valores iniciales', async () => {
    renderPage();
    await pickTemplate(LAYOUT_EDITORIAL);
    fireEvent.change(await primaryColor(), { target: { value: '#1d4ed8' } });

    fireEvent.click(screen.getByRole('button', { name: /restablecer plantilla/i }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: /^restablecer$/i }));

    await waitFor(() => expect(screen.getByLabelText(/^color principal/i)).toHaveValue(DEFAULT_APPEARANCE.colors.primary));
    await openTask(TASK_TEMPLATE);
    expect(screen.getByRole('radio', { name: LAYOUT_EDITORIAL })).toBeChecked();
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
    await screen.findByRole('heading', { name: /^cómo se ve$/i });
    // La vista previa es un iframe de la tienda (otro origen en el navegador); axe no puede auditarlo
    // dentro de jsdom y su contenido tiene su propia cobertura de accesibilidad.
    const results = await axe(container, { iframes: false });
    expect(results.violations).toEqual([]);
  });

  it('con un rol de solo lectura nada se puede cambiar, guardar ni publicar', async () => {
    currentRole = 'viewer';
    renderPage();
    await openTask(TASK_TEMPLATE);
    expect(await screen.findByRole('radio', { name: LAYOUT_EDITORIAL })).toBeDisabled();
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
      await openTask(TASK_HOME);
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
