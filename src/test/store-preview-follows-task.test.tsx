import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppearancePreviewPage, StoreAppearancePreviewShell } from '@/app/pages';
import { DEFAULT_PREVIEW_STORE_CONFIG } from '@/app/pages/appearancePreview.constants';
import { AppearanceEditorPage } from '@/features/store-settings';
import { AppearancePreview } from '@/features/store-settings/components/appearance/AppearancePreview';
import { type AppearanceFormValues } from '@/features/store-settings/hooks/useAppearanceValue';
import { db } from '@/mocks/db';
import { toStoreSettings } from '@/mocks/storeSettingsHandlers';
import type { StoreConfig } from '@/shared/api';
import {
  PREVIEW_NOT_FOUND_PATH,
  STORE_PREVIEW_NAVIGATE,
  STORE_PREVIEW_READY,
  STORE_PREVIEW_UPDATE,
  createAppearanceForTemplate,
  type StoreAppearance,
} from '@/shared/storefront-theme';
import { TestDataRouter } from './TestDataRouter';

vi.mock('@/shared/session', () => ({
  useSession: () => ({
    user: { id: 'usr_1', email: 'a@b.co', fullName: 'Ana', role: 'owner', tenantId: 'tenant_1' },
    isAuthenticated: true,
  }),
}));

const SLOW = { timeout: 15000 };
const ORIGIN = window.location.origin;
const PANEL_ORIGIN = 'http://localhost:3000';

const previewConfig: StoreConfig = {
  ...DEFAULT_PREVIEW_STORE_CONFIG,
  businessName: 'Mi Tienda',
  appearance: createAppearanceForTemplate('showcase'),
};

const post = (data: unknown, origin = ORIGIN, source: MessageEventSource | null = window) => {
  act(() => {
    window.dispatchEvent(new MessageEvent('message', { data, origin, source }));
  });
};
const sendConfig = (origin = ORIGIN) => post({ type: STORE_PREVIEW_UPDATE, config: previewConfig }, origin);
const sendNavigate = (path: string, origin = ORIGIN, source: MessageEventSource | null = window) =>
  post({ type: STORE_PREVIEW_NAVIGATE, path }, origin, source);

describe('La vista previa abre la página que pide el editor', () => {
  describe('rutas de la vista previa', () => {
    it('navega al recibir el mensaje del panel, también con la tienda ya montada', async () => {
      render(<AppearancePreviewPage />);
      sendConfig();
      expect((await screen.findAllByText('Mi Tienda')).length).toBeGreaterThan(0);

      sendNavigate('/c/preview-cat-1');
      expect(await screen.findByRole('heading', { level: 1, name: 'Categoría 1' })).toBeInTheDocument();

      sendNavigate('/cart');
      expect(await screen.findByRole('heading', { level: 1, name: 'Tu carrito está vacío' })).toBeInTheDocument();
    });

    it('ignora el mensaje de otro origen, de otra ventana o con una ruta no permitida', async () => {
      render(<AppearancePreviewPage />);
      sendConfig();
      expect((await screen.findAllByText('Mi Tienda')).length).toBeGreaterThan(0);

      sendNavigate('/c/preview-cat-1', 'http://otro-sitio.test');
      sendNavigate('/c/preview-cat-1', ORIGIN, null);
      sendNavigate('//otro-sitio.test/c/preview-cat-1');
      sendNavigate('https://otro-sitio.test');

      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 150));
      });
      expect(screen.getAllByText('Mi Tienda').length).toBeGreaterThan(0);
      expect(screen.queryByRole('heading', { level: 1, name: 'Categoría 1' })).not.toBeInTheDocument();
    });

    it('muestra el 404 de la tienda en una ruta inexistente, con salidas a la tienda', async () => {
      render(<AppearancePreviewPage />);
      sendConfig();
      expect((await screen.findAllByText('Mi Tienda')).length).toBeGreaterThan(0);

      sendNavigate(PREVIEW_NOT_FOUND_PATH);
      expect(await screen.findByRole('heading', { level: 1, name: 'No encontramos esta página' })).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Ir al inicio' })).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Buscar productos' })).toBeInTheDocument();
    });

    it('la tienda real arranca en la ruta pedida antes de montar sus rutas', async () => {
      render(
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
          <StoreAppearancePreviewShell panelOrigin={PANEL_ORIGIN} />
        </QueryClientProvider>,
      );

      // Primero llega la ruta (la tienda aún no tiene configuración) y después la configuración.
      sendNavigate('/c/preview-cat-1', PANEL_ORIGIN);
      sendConfig(PANEL_ORIGIN);

      expect(await screen.findByRole('heading', { level: 1, name: 'Categoría 1' })).toBeInTheDocument();
    });
  });

  describe('vista previa del editor', () => {
    const Harness: React.FC<{ path?: string }> = ({ path }) => {
      const appearance: StoreAppearance = createAppearanceForTemplate('essential');
      const form = useForm<AppearanceFormValues>({ defaultValues: { appearance } });
      return (
        <AppearancePreview
          form={form}
          settings={{ ...toStoreSettings(), publicUrl: '', slug: '' }}
          {...(path !== undefined ? { path } : {})}
        />
      );
    };

    const mountFrame = (container: HTMLElement) => {
      const frame = container.querySelector('iframe');
      if (!frame?.contentWindow) throw new Error('La vista previa no montó el iframe');
      const postMessage = vi.fn();
      frame.contentWindow.postMessage = postMessage;
      return { frame, postMessage };
    };

    /** Avisa que el documento de la vista previa ya escucha; el origen es el del iframe (el panel o la tienda real). */
    const markReady = (frame: HTMLIFrameElement) => {
      act(() => {
        window.dispatchEvent(
          new MessageEvent('message', {
            data: { type: STORE_PREVIEW_READY },
            origin: new URL(frame.src, window.location.href).origin,
            source: frame.contentWindow,
          }),
        );
      });
    };

    const navigations = (postMessage: ReturnType<typeof vi.fn>): string[] =>
      postMessage.mock.calls
        .map(([data]) => data)
        .filter((data): data is { type: string; path: string } => data?.type === STORE_PREVIEW_NAVIGATE)
        .map((data) => data.path);

    beforeEach(() => {
      URL.createObjectURL = vi.fn(() => 'blob:vista-previa');
      URL.revokeObjectURL = vi.fn();
    });

    it('envía la ruta al estar lista y cada vez que cambia', async () => {
      const { container, rerender } = render(<Harness path="/cart" />);
      const { frame, postMessage } = mountFrame(container);

      markReady(frame);
      await waitFor(() => expect(navigations(postMessage)).toEqual(['/cart']), SLOW);

      rerender(<Harness path="/c/preview-cat-1" />);
      await waitFor(() => expect(navigations(postMessage)).toEqual(['/cart', '/c/preview-cat-1']), SLOW);
      expect(postMessage).toHaveBeenCalledWith(expect.objectContaining({ type: STORE_PREVIEW_NAVIGATE }), new URL(frame.src, window.location.href).origin);
    });

    it('sin ruta no envía ninguna navegación', async () => {
      const { container } = render(<Harness />);
      const { frame, postMessage } = mountFrame(container);

      markReady(frame);
      await waitFor(() => expect(postMessage).toHaveBeenCalled(), SLOW);
      expect(navigations(postMessage)).toEqual([]);
    });

    it('al cambiar de tarea en el editor pide la página de esa tarea y las tareas globales no mueven nada', async () => {
      db.reset();
      db.appearanceTourCompleted = true;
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
      const { container } = render(
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
          <TestDataRouter initialEntries={['/store-settings/apariencia']}>
            <AppearanceEditorPage />
          </TestDataRouter>
        </QueryClientProvider>,
      );
      await screen.findByRole('button', { name: /^categoría/i }, SLOW);
      const { frame, postMessage } = mountFrame(container);
      markReady(frame);

      fireEvent.click(screen.getByRole('button', { name: /^categoría/i }));
      await waitFor(() => expect(navigations(postMessage)).toContain('/c/preview-cat-1'), SLOW);

      const before = navigations(postMessage).length;
      fireEvent.click(await screen.findByRole('button', { name: /^listo$/i }));
      fireEvent.click(await screen.findByRole('button', { name: /^colores/i }));
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 200));
      });
      expect(navigations(postMessage).length).toBe(before);

      fireEvent.click(await screen.findByRole('button', { name: /^listo$/i }));
      fireEvent.click(await screen.findByRole('button', { name: /^página no encontrada/i }));
      await waitFor(() => expect(navigations(postMessage)).toContain(PREVIEW_NOT_FOUND_PATH), SLOW);
    }, 40000);
  });

  afterEach(() => vi.restoreAllMocks());
});
