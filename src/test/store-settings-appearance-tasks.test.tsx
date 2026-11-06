import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { db } from '@/mocks/db';
import { AppearanceEditorPage } from '@/features/store-settings';
import { createAppearanceForTemplate } from '@/shared/storefront-theme';
import { TestDataRouter } from './TestDataRouter';

let currentRole: 'owner' | 'viewer' = 'owner';

vi.mock('@/shared/session', () => ({
  useSession: () => ({
    user: { id: 'usr_1', email: 'a@b.co', fullName: 'Ana', role: currentRole, tenantId: 'tenant_1' },
    isAuthenticated: true,
  }),
}));

/** Escritorio: panel y vista previa a la vez. Móvil: la vista previa va en una hoja y el panel ofrece su botón. */
const stubViewport = (isDesktop: boolean) => {
  window.matchMedia = vi.fn((query: string) => ({
    matches: isDesktop,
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

const SLOW = { timeout: 12000 };
const TOUR_TITLES = ['Empieza con una idea', 'Cómo se ve', 'Qué dice', 'Cómo se compra', 'Vista previa en vivo', 'Guardar el borrador', 'Publicar'];

const toolbar = () => within(screen.getByRole('toolbar'));
const tour = () => screen.findByRole('dialog', { name: /./ }, SLOW);
const tourNamed = (name: RegExp) => screen.findByRole('dialog', { name }, SLOW);
const help = () => screen.findByRole('button', { name: /ayuda: recorrido del editor/i }, SLOW);
const openTask = async (name: RegExp) => {
  const done = screen.queryByRole('button', { name: /^listo$/i });
  if (done) fireEvent.click(done);
  fireEvent.click(await screen.findByRole('button', { name }));
};

describe('Editor de apariencia: recorrido de ayuda, ideas con IA y publicación', () => {
  beforeEach(() => {
    db.reset();
    const base = createAppearanceForTemplate('essential');
    db.storeSettings = { ...db.storeSettings, appearance: base, publishedAppearance: base };
    currentRole = 'owner';
    stubViewport(true);
    URL.createObjectURL = vi.fn(() => 'blob:vista-previa');
    URL.revokeObjectURL = vi.fn();
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  describe('recorrido de ayuda', () => {
    it('se abre solo la primera vez y sigue la lista: idea, cómo se ve, qué dice, cómo se compra, vista previa, guardar y publicar', async () => {
      db.appearanceTourCompleted = false;
      renderPage();

      for (const [index, title] of TOUR_TITLES.entries()) {
        const dialog = await tourNamed(new RegExp(`^${title}$`, 'i'));
        expect(within(dialog).getByText(`Paso ${index + 1} de ${TOUR_TITLES.length}`)).toBeInTheDocument();
        if (index < TOUR_TITLES.length - 1) fireEvent.click(within(dialog).getByRole('button', { name: /^siguiente$/i }));
      }
    });

    it('guardar y publicar son pasos separados y el de publicar dice que el borrador se hace visible', async () => {
      db.appearanceTourCompleted = false;
      renderPage();
      for (let step = 0; step < 5; step += 1) {
        const dialog = await tour();
        fireEvent.click(within(dialog).getByRole('button', { name: /^siguiente$/i }));
      }
      const save = await tourNamed(/^guardar el borrador$/i);
      expect(within(save).getByText(/todavía no es público/i)).toBeInTheDocument();
      fireEvent.click(within(save).getByRole('button', { name: /^siguiente$/i }));
      const publish = await tourNamed(/^publicar$/i);
      expect(within(publish).getByText(/es otro paso/i)).toBeInTheDocument();
    });

    it('«Entendido» lo cierra y queda guardado en el servidor para no repetirlo', async () => {
      db.appearanceTourCompleted = false;
      renderPage();
      for (let step = 0; step < TOUR_TITLES.length - 1; step += 1) {
        fireEvent.click(within(await tour()).getByRole('button', { name: /^siguiente$/i }));
      }
      fireEvent.click(within(await tour()).getByRole('button', { name: /^entendido$/i }));

      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      await waitFor(() => expect(db.appearanceTourCompleted).toBe(true), SLOW);
    });

    it('«Omitir» y Esc también lo cierran y lo dan por visto', async () => {
      db.appearanceTourCompleted = false;
      renderPage();
      fireEvent.click(within(await tour()).getByRole('button', { name: /^omitir$/i }));
      await waitFor(() => expect(db.appearanceTourCompleted).toBe(true), SLOW);
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

      db.appearanceTourCompleted = false;
      cleanup();
      renderPage();
      await tour();
      fireEvent.keyDown(document, { key: 'Escape' });
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      await waitFor(() => expect(db.appearanceTourCompleted).toBe(true), SLOW);
    });

    it('si ya se vio no se abre solo, y «Ayuda» lo relanza sin cambiar lo guardado', async () => {
      db.appearanceTourCompleted = true;
      renderPage();
      fireEvent.click(await help());
      const dialog = await tourNamed(/^empieza con una idea$/i);
      fireEvent.click(within(dialog).getByRole('button', { name: /^omitir$/i }));
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      expect(db.appearanceTourCompleted).toBe(true);
    });

    it('no se ofrece solo a quien no puede editar, pero «Ayuda» sigue disponible', async () => {
      db.appearanceTourCompleted = false;
      currentRole = 'viewer';
      renderPage();
      fireEvent.click(await help());
      expect(await screen.findByRole('dialog')).toBeInTheDocument();
    });

    it('omite el paso de la banda de ideas cuando ya no está y ajusta el contador', async () => {
      db.appearanceTourCompleted = true;
      renderPage();
      fireEvent.click(await screen.findByRole('button', { name: /ocultar las ideas de arranque/i }, SLOW));
      fireEvent.click(await help());

      const dialog = await tourNamed(/^cómo se ve$/i);
      expect(within(dialog).getByText(`Paso 1 de ${TOUR_TITLES.length - 1}`)).toBeInTheDocument();
    });

    it('«Ayuda» cierra la tarea abierta para que los pasos tengan la lista como destino', async () => {
      db.appearanceTourCompleted = true;
      renderPage('/store-settings/apariencia?task=colors');
      expect(await screen.findByRole('button', { name: /volver a las tareas/i }, SLOW)).toBeInTheDocument();

      fireEvent.click(await help());
      await tour();
      expect(screen.queryByRole('button', { name: /volver a las tareas/i })).not.toBeInTheDocument();
      expect(screen.getByRole('heading', { name: /^cómo se ve$/i, level: 3 })).toBeInTheDocument();
    });
  });

  describe('ideas con IA', () => {
    beforeEach(() => {
      db.appearanceTourCompleted = true;
    });

    it('ofrece tres ideas de un clic y «Escribir la mía»', async () => {
      renderPage();
      const band = await screen.findByRole('region', { name: /^empieza con una idea$/i }, SLOW);
      expect(within(band).getAllByRole('button', { name: /elegante y sobrio|alegre y colorido|limpio y minimalista/i })).toHaveLength(3);
      expect(within(band).getByRole('button', { name: /escribir la mía/i })).toBeInTheDocument();
    });

    it('una idea pide las sugerencias de inmediato y aplicar la deja como borrador sin guardar ni publicar', async () => {
      renderPage();
      fireEvent.click(await screen.findByRole('button', { name: /^elegante y sobrio$/i }, SLOW));

      const sheet = await screen.findByRole('dialog', { name: /sugerencias de estilo con ia/i });
      expect(within(sheet).getByRole('textbox')).toHaveValue('Quiero un estilo elegante y sobrio para mi tienda');
      const apply = (await within(sheet).findAllByRole('button', { name: /aplicar al borrador/i }, SLOW))[0];
      expect(apply).toBeDefined();
      fireEvent.click(apply as HTMLElement);

      await waitFor(() => expect(toolbar().getByRole('button', { name: /^guardar$/i })).toBeEnabled());
      expect(db.storeSettings.appearance).toEqual(db.storeSettings.publishedAppearance);
    });

    it('«Escribir la mía» abre las sugerencias sin pedir nada todavía', async () => {
      renderPage();
      fireEvent.click(await screen.findByRole('button', { name: /escribir la mía/i }, SLOW));
      const sheet = await screen.findByRole('dialog', { name: /sugerencias de estilo con ia/i });
      expect(within(sheet).getByRole('textbox')).toHaveValue('');
      expect(within(sheet).queryByRole('list', { name: /propuestas de estilo/i })).not.toBeInTheDocument();
    });

    it('la banda se oculta al descartarla o al primer cambio del borrador', async () => {
      renderPage();
      fireEvent.click(await screen.findByRole('button', { name: /ocultar las ideas de arranque/i }, SLOW));
      expect(screen.queryByRole('region', { name: /^empieza con una idea$/i })).not.toBeInTheDocument();

      cleanup();
      renderPage();
      await screen.findByRole('region', { name: /^empieza con una idea$/i }, SLOW);
      await openTask(/^colores/i);
      fireEvent.change(await screen.findByLabelText<HTMLInputElement>(/^color principal/i), { target: { value: '#1d4ed8' } });
      fireEvent.click(screen.getByRole('button', { name: /^listo$/i }));
      await screen.findByRole('button', { name: /^colores/i });
      expect(screen.queryByRole('region', { name: /^empieza con una idea$/i })).not.toBeInTheDocument();
    });

    it('«Portada y banners» y «Secciones del inicio» ofrecen pedir ideas a la IA con su propio texto', async () => {
      db.appearanceTourCompleted = true;
      renderPage();
      await openTask(/^portada y banners/i);
      fireEvent.click(await screen.findByRole('button', { name: /pedir ideas a la ia/i }));
      const sheet = await screen.findByRole('dialog', { name: /sugerencias de estilo con ia/i });
      expect(within(sheet).getByRole('textbox')).toHaveValue('Quiero una portada llamativa y clara para mi tienda');
    });

    it('sin permiso para editar no se ofrece la banda ni las ideas', async () => {
      currentRole = 'viewer';
      renderPage();
      await screen.findByRole('heading', { name: /^cómo se ve$/i }, SLOW);
      expect(screen.queryByRole('region', { name: /^empieza con una idea$/i })).not.toBeInTheDocument();
    });
  });

  describe('publicación y restaurar', () => {
    beforeEach(() => {
      db.appearanceTourCompleted = true;
    });

    const publication = () => within(screen.getByRole('region', { name: /^publicación$/i }));

    it('la lista explica que guardar y publicar son dos pasos distintos y refleja el estado', async () => {
      renderPage();
      await screen.findByRole('region', { name: /^publicación$/i }, SLOW);
      expect(publication().getByText(/1\. guardar el borrador\./i)).toBeInTheDocument();
      expect(publication().getByText(/2\. publicar\./i)).toBeInTheDocument();
      expect(publication().getByText(/tu tienda ya muestra esta versión/i)).toBeInTheDocument();
      expect(publication().getByRole('button', { name: /^guardar$/i })).toBeDisabled();
      expect(publication().getByRole('button', { name: /publicar apariencia/i })).toBeDisabled();
    });

    it('con cambios sin guardar solo se puede guardar; guardado, solo publicar; publicar no ocurre al guardar', async () => {
      renderPage();
      await openTask(/^colores/i);
      const primary = await screen.findByLabelText<HTMLInputElement>(/^color principal/i);
      fireEvent.change(primary, { target: { value: primary.value === '#1d4ed8' ? '#0f766e' : '#1d4ed8' } });
      fireEvent.click(screen.getByRole('button', { name: /^listo$/i }));

      await screen.findByText(/tienes cambios sin guardar/i);
      expect(publication().getByRole('button', { name: /^guardar$/i })).toBeEnabled();
      expect(publication().getByRole('button', { name: /publicar apariencia/i })).toBeDisabled();

      fireEvent.click(publication().getByRole('button', { name: /^guardar$/i }));
      await screen.findByText(/tu borrador está guardado, pero aún no está publicado/i, undefined, SLOW);
      expect(db.storeSettings.publishedAppearance).not.toEqual(db.storeSettings.appearance);
      expect(publication().getByRole('button', { name: /publicar apariencia/i })).toBeEnabled();

      fireEvent.click(publication().getByRole('button', { name: /publicar apariencia/i }));
      await screen.findByText(/tu tienda ya muestra esta versión/i, undefined, SLOW);
      expect(db.storeSettings.publishedAppearance).toEqual(db.storeSettings.appearance);
    }, 30000);

    it('volver a lo publicado y restablecer son solo icono en la barra, junto al historial', async () => {
      renderPage();
      await screen.findByRole('region', { name: /^publicación$/i }, SLOW);
      const back = toolbar().getByRole('button', { name: /volver a lo publicado/i });
      const reset = toolbar().getByRole('button', { name: /restablecer plantilla/i });
      // Solo icono: el nombre accesible no está como texto visible dentro del botón.
      expect(back.textContent?.trim()).toBe('');
      expect(reset.textContent?.trim()).toBe('');
      // Ya no están al pie de la lista de tareas.
      expect(within(screen.getByRole('main')).queryByRole('button', { name: /restablecer plantilla/i })).not.toBeInTheDocument();
    });

    it('sin permiso para editar no se ofrecen las acciones de restaurar', async () => {
      currentRole = 'viewer';
      renderPage();
      await screen.findByRole('heading', { name: /^cómo se ve$/i }, SLOW);
      expect(screen.queryByRole('button', { name: /volver a lo publicado/i })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /restablecer plantilla/i })).not.toBeInTheDocument();
    });
  });

  describe('panel de tarea', () => {
    beforeEach(() => {
      db.appearanceTourCompleted = true;
    });

    it('en escritorio la vista previa ya está al lado y el panel no repite el botón', async () => {
      renderPage('/store-settings/apariencia?task=colors');
      const panel = (await screen.findByRole('button', { name: /volver a las tareas/i }, SLOW)).closest('section');
      expect(panel).not.toBeNull();
      expect(within(panel as HTMLElement).queryByRole('button', { name: /^vista previa$/i })).not.toBeInTheDocument();
    });

    it('en pantallas pequeñas el panel ofrece «Vista previa» junto a «Listo»', async () => {
      stubViewport(false);
      renderPage('/store-settings/apariencia?task=colors');
      const panel = (await screen.findByRole('button', { name: /volver a las tareas/i }, SLOW)).closest('section');
      expect(panel).not.toBeNull();
      fireEvent.click(within(panel as HTMLElement).getByRole('button', { name: /^vista previa$/i }));
      expect(await screen.findByRole('dialog', { name: /vista previa de tu tienda/i })).toBeInTheDocument();
    });

    it('«Quitar acento» es un botón con icono y texto que elimina el color de acento', async () => {
      renderPage('/store-settings/apariencia?task=colors');
      // La plantilla base no trae acento: se agrega y luego se quita.
      fireEvent.click(await screen.findByRole('button', { name: /^color de acento/i }, SLOW));
      const remove = await screen.findByRole('button', { name: /^quitar acento$/i });
      expect(remove.textContent).toMatch(/quitar acento/i);
      fireEvent.click(remove);
      expect(await screen.findByRole('button', { name: /^color de acento/i })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /^quitar acento$/i })).not.toBeInTheDocument();
    });
  });
});
