// @vitest-environment jsdom
/* eslint-disable @typescript-eslint/no-explicit-any */
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as matchers from '@testing-library/jest-dom/matchers';
expect.extend(matchers);

import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { axe } from 'jest-axe';
import { server } from '@/mocks/server';
import {
  StoreSettingsPage,
  storeSettingsHandlers,
  initialMockStoreSettings,
  resetMockStoreSettings,
} from '@/features/store-settings';
import * as authModule from '@/features/auth';
import { analytics } from '@/shared/analytics';
import { calculateContrastRatio } from '@/features/store-settings/model/contrast';

// Mock Auth hook
vi.mock('@/features/auth', async () => {
  const actual = await vi.importActual<typeof authModule>('@/features/auth');
  return {
    ...actual,
    useAuth: vi.fn(),
  };
});

// Spy analytics
vi.spyOn(analytics, 'track');

const createTestQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });

import { ToastProvider } from '@/shared/ui';

function renderWithProviders(ui: React.ReactElement) {
  const queryClient = createTestQueryClient();
  return {
    ...render(
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <MemoryRouter>
            {ui}
          </MemoryRouter>
        </ToastProvider>
      </QueryClientProvider>
    ),
    queryClient,
  };
}

describe('Sesión 11B: Configuración y Publicación de la Tienda (Panel)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetMockStoreSettings();
    server.use(...storeSettingsHandlers);

    // Default authenticated user as owner
    vi.mocked(authModule.useAuth).mockReturnValue({
      user: {
        id: 'usr_owner_1',
        email: 'owner@salepilot.co',
        fullName: 'Dueño de Tienda',
        role: 'owner',
        tenantId: 'deportes',
      },
      isAuthenticated: true,
      isLoadingSession: false,
      inactivityWarning: false,
      login: vi.fn(),
      logout: vi.fn(),
      can: () => true,
      dismissInactivityWarning: vi.fn(),
    } as unknown as ReturnType<typeof authModule.useAuth>);
  });

  describe('1. Carga inicial, StoreStatusCard y Estado de Publicación', () => {
    it('muestra StoreStatusCard con estado Borrador, URL pública y botón Ver mi tienda', async () => {
      renderWithProviders(<StoreSettingsPage />);

      // Wait for content to load
      await waitFor(() => {
        expect(screen.getByText('Configuración de la Tienda')).toBeInTheDocument();
      });

      // Status card elements
      expect(screen.getByText(/Borrador/i)).toBeInTheDocument();
      expect(screen.getByText(/Publicar Tienda/i)).toBeInTheDocument();

      // "Ver mi tienda" button with rel and target
      const previewLink = screen.getByRole('link', { name: /Ver mi tienda/i });
      expect(previewLink).toBeInTheDocument();
      expect(previewLink).toHaveAttribute('target', '_blank');
      expect(previewLink).toHaveAttribute('rel', 'noopener noreferrer');
    });

    it('permite copiar la URL de la tienda al portapapeles', async () => {
      const writeTextMock = vi.fn().mockResolvedValue(undefined);
      Object.assign(navigator, {
        clipboard: {
          writeText: writeTextMock,
        },
      });

      renderWithProviders(<StoreSettingsPage />);

      await waitFor(() => {
        expect(screen.getByText('Configuración de la Tienda')).toBeInTheDocument();
      });

      const copyBtn = screen.getByRole('button', { name: /Copiar URL/i });
      fireEvent.click(copyBtn);

      await waitFor(() => {
        expect(writeTextMock).toHaveBeenCalled();
      });
    });
  });

  describe('2. ReadinessChecklist (Lista para publicar)', () => {
    it('muestra el progreso de requisitos con el formato "X de Y listos"', async () => {
      renderWithProviders(<StoreSettingsPage />);

      await waitFor(() => {
        expect(screen.getByText(/Lista para publicar/i)).toBeInTheDocument();
      });

      // Initially mock has all 5 completed
      expect(screen.getByText(/5 de 5 requisitos completados/i)).toBeInTheDocument();
      expect(screen.getByText(/¡Tu tienda está 100% lista para ser publicada!/i)).toBeInTheDocument();
    });

    it('permite navegar directamente a una sección al hacer clic en el requisito', async () => {
      renderWithProviders(<StoreSettingsPage />);

      await waitFor(() => {
        expect(screen.getByText(/Lista para publicar/i)).toBeInTheDocument();
      });

      // Click on "Políticas Comerciales" checklist item
      const policiesReq = screen.getByRole('button', { name: /Ir a Políticas Comerciales/i });
      fireEvent.click(policiesReq);

      // Tab should switch to Políticas Comerciales
      await waitFor(() => {
        expect(screen.getByRole('tab', { name: /Políticas Comerciales/i })).toHaveAttribute('aria-selected', 'true');
      });
    });
  });

  describe('3. Flujo de Publicar y Despublicar tienda', () => {
    it('abre el diálogo de publicación, confirma y actualiza el estado a "Publicada"', async () => {
      renderWithProviders(<StoreSettingsPage />);

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /Publicar Tienda/i })).toBeInTheDocument();
      });

      const publishBtn = screen.getByRole('button', { name: /Publicar Tienda/i });
      fireEvent.click(publishBtn);

      // Modal appears
      await waitFor(() => {
        expect(screen.getByText(/Confirmar Publicación de la Tienda/i)).toBeInTheDocument();
      });

      // Confirm publish
      const confirmBtn = screen.getByRole('button', { name: /Sí, Publicar Tienda/i });
      fireEvent.click(confirmBtn);

      // Should now show Publicada status and Despublicar button
      await waitFor(() => {
        expect(screen.getByText(/Publicada/i)).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /Despublicar Tienda/i })).toBeInTheDocument();
      });

      // Analytics event triggered
      expect(analytics.track).toHaveBeenCalledWith('store_published', expect.anything());
    });

    it('abre el diálogo de despublicación y devuelve la tienda a estado Borrador', async () => {
      resetMockStoreSettings({ status: 'published' });
      renderWithProviders(<StoreSettingsPage />);

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /Despublicar Tienda/i })).toBeInTheDocument();
      });

      const unpublishBtn = screen.getByRole('button', { name: /Despublicar Tienda/i });
      fireEvent.click(unpublishBtn);

      await waitFor(() => {
        expect(screen.getByText(/¿Despublicar tu tienda virtual\?/i)).toBeInTheDocument();
      });

      const confirmUnpublish = screen.getByRole('button', { name: /Sí, Despublicar/i });
      fireEvent.click(confirmUnpublish);

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /Publicar Tienda/i })).toBeInTheDocument();
      });

      expect(analytics.track).toHaveBeenCalledWith('store_unpublished', expect.anything());
    });
  });

  describe('4. Guardado por sección y Conflicto de Versión (409)', () => {
    it('guarda una sección modificada con PATCH y version', async () => {
      renderWithProviders(<StoreSettingsPage />);

      await waitFor(() => {
        expect(screen.getByLabelText(/Nombre Comercial/i)).toBeInTheDocument();
      });

      const nameInput = screen.getByLabelText(/Nombre Comercial/i);
      fireEvent.change(nameInput, { target: { value: 'SalePilot Pro Shop' } });

      const saveBtn = screen.getByRole('button', { name: /Guardar Perfil/i });
      fireEvent.click(saveBtn);

      await waitFor(() => {
        expect(analytics.track).toHaveBeenCalledWith('store_settings_saved', expect.objectContaining({ section: 'profile' }));
      });
    });

    it('maneja conflicto 409 ofreciendo recargar la versión del servidor', async () => {
      // Intentionally simulate a version conflict by modifying the current mock version in background
      renderWithProviders(<StoreSettingsPage />);

      await waitFor(() => {
        expect(screen.getByLabelText(/Nombre Comercial/i)).toBeInTheDocument();
      });

      // Update mock behind the scenes to trigger version mismatch
      initialMockStoreSettings.version = 999;
      resetMockStoreSettings({ version: 999 });

      const nameInput = screen.getByLabelText(/Nombre Comercial/i);
      fireEvent.change(nameInput, { target: { value: 'Nuevo nombre con conflicto' } });

      const saveBtn = screen.getByRole('button', { name: /Guardar Perfil/i });
      fireEvent.click(saveBtn);

      await waitFor(() => {
        expect(screen.getByText(/Conflicto de Edición/i)).toBeInTheDocument();
      });

      expect(screen.getByText(/La configuración fue modificada en otra sesión/i)).toBeInTheDocument();
    });
  });

  describe('5. Tema: Vista previa y Verificación de Contraste WCAG 2.2 AA', () => {
    it('calcula ratio de contraste relativo y detecta colores que no cumplen AA (< 4.5:1)', () => {
      // #ffffff on #ffffff -> 1:1 (fail)
      const ratioLow = calculateContrastRatio('#ffffff', '#ffffff');
      expect(ratioLow).toBeLessThan(4.5);

      // #000000 on #ffffff -> 21:1 (pass)
      const ratioHigh = calculateContrastRatio('#000000', '#ffffff');
      expect(ratioHigh).toBeGreaterThanOrEqual(4.5);
    });

    it('bloquea el botón de guardar si el contraste primario no cumple con AA', async () => {
      renderWithProviders(<StoreSettingsPage />);

      await waitFor(() => {
        expect(screen.getByRole('tab', { name: /Tema y Marca|Tema/i })).toBeInTheDocument();
      });

      fireEvent.click(screen.getByRole('tab', { name: /Tema y Marca|Tema/i }));

      await waitFor(() => {
        expect(screen.getByLabelText(/Color Primario/i)).toBeInTheDocument();
      });

      // Set a very light primary color against white text (e.g. #ffffff or #ffff00)
      const colorInput = screen.getByLabelText(/Color Primario/i);
      fireEvent.change(colorInput, { target: { value: '#ffff00' } });

      await waitFor(() => {
        expect(screen.getByText(/Contraste insuficiente/i)).toBeInTheDocument();
      });

      // Save button should be disabled due to contrast error
      const saveThemeBtn = screen.getByRole('button', { name: /Guardar Tema/i });
      expect(saveThemeBtn).toBeDisabled();
    });
  });

  describe('6. Roles y Permisos (owner/admin vs viewer vs agent)', () => {
    it('modo viewer muestra toda la configuración en solo lectura y oculta publicar/despublicar', async () => {
      vi.mocked(authModule.useAuth).mockReturnValue({
        user: {
          id: 'usr_viewer_1',
          email: 'viewer@salepilot.co',
          fullName: 'Observador',
          role: 'viewer',
          tenantId: 'deportes',
        },
        isAuthenticated: true,
        isLoadingSession: false,
        inactivityWarning: false,
        login: vi.fn(),
        logout: vi.fn(),
        can: () => false,
        dismissInactivityWarning: vi.fn(),
      } as unknown as ReturnType<typeof authModule.useAuth>);

      renderWithProviders(<StoreSettingsPage />);

      await waitFor(() => {
        expect(screen.getByText(/Modo solo lectura/i)).toBeInTheDocument();
      });

      // Publish/unpublish buttons should not be present
      expect(screen.queryByRole('button', { name: /Publicar Tienda/i })).toBeNull();
      expect(screen.queryByRole('button', { name: /Despublicar Tienda/i })).toBeNull();

      // Form inputs should be disabled
      const nameInput = screen.getByLabelText(/Nombre Comercial/i);
      expect(nameInput).toBeDisabled();
    });

    it('rol agent recibe pantalla de Acceso no autorizado (403)', async () => {
      vi.mocked(authModule.useAuth).mockReturnValue({
        user: {
          id: 'usr_agent_1',
          email: 'agent@salepilot.co',
          fullName: 'Agente de Soporte',
          role: 'agent',
          tenantId: 'deportes',
        },
        isAuthenticated: true,
        isLoadingSession: false,
        inactivityWarning: false,
        login: vi.fn(),
        logout: vi.fn(),
        can: () => false,
        dismissInactivityWarning: vi.fn(),
      } as unknown as ReturnType<typeof authModule.useAuth>);

      renderWithProviders(<StoreSettingsPage />);

      await waitFor(() => {
        expect(screen.getByText(/Acceso no autorizado \(403\)/i)).toBeInTheDocument();
      });
      expect(screen.getByText(/Tu rol de Agente.*no tiene permisos/i)).toBeInTheDocument();
    });
  });

  describe('7. Entrega: Códigos DIVIPOLA y Tarifas COP', () => {
    it('permite abrir el modal de cobertura con departamentos y municipios DIVIPOLA', async () => {
      renderWithProviders(<StoreSettingsPage />);

      await waitFor(() => {
        expect(screen.getByRole('tab', { name: /Métodos de Entrega|Entrega/i })).toBeInTheDocument();
      });

      fireEvent.click(screen.getByRole('tab', { name: /Métodos de Entrega|Entrega/i }));

      await waitFor(() => {
        expect(screen.getByText(/Envío Nacional/i)).toBeInTheDocument();
      });

      // Click "Editar cobertura"
      const covBtn = screen.getAllByRole('button', { name: /Editar cobertura/i })[0];
      fireEvent.click(covBtn);

      await waitFor(() => {
        expect(screen.getByText(/Cobertura de Entrega/i)).toBeInTheDocument();
      });

      // Filter by Antioquia or Bogotá
      expect(screen.getAllByText(/Bogotá/i)[0]).toBeInTheDocument();
      expect(screen.getByText(/Antioquia/i)).toBeInTheDocument();
    });
  });

  describe('8. Dominio y Registros DNS', () => {
    it('muestra la tabla de registros DNS para dominio propio', async () => {
      renderWithProviders(<StoreSettingsPage />);

      await waitFor(() => {
        expect(screen.getByRole('tab', { name: /Dominios? y DNS/i })).toBeInTheDocument();
      });

      fireEvent.click(screen.getByRole('tab', { name: /Dominios? y DNS/i }));

      await waitFor(() => {
        expect(screen.getByText(/Registros DNS requeridos/i)).toBeInTheDocument();
      });

      expect(screen.getByText('CNAME')).toBeInTheDocument();
      expect(screen.getByText('shops.salepilot.ai')).toBeInTheDocument();
    });
  });

  describe('9. Accesibilidad', () => {
    it('no presenta violaciones críticas en la vista principal', async () => {
      const { container } = renderWithProviders(<StoreSettingsPage />);

      await waitFor(() => {
        expect(screen.getByText('Configuración y Publicación de la Tienda')).toBeInTheDocument();
      });

      const results = await axe(container);
      expect(results).toHaveNoViolations();
    });
  });
});
