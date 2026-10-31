import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { axe } from 'jest-axe';
import { QueryClient, QueryClientProvider, useMutation } from '@tanstack/react-query';
import { db } from '@/mocks/db';
import { StoreSettingsPage } from '@/features/store-settings';
import { DEFAULT_APPEARANCE } from '@/shared/storefront-theme';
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
}));

vi.mock('@/shared/session', () => ({
  useSession: () => ({
    user: { id: 'usr_1', email: 'a@b.co', fullName: 'Ana', role: currentRole, tenantId: 'tenant_1' },
    isAuthenticated: true,
  }),
}));

const renderPage = () => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <TestDataRouter initialEntries={['/?tab=appearance']}>
        <StoreSettingsPage />
      </TestDataRouter>
    </QueryClientProvider>,
  );
};

/** Deja el formulario legal completo para que «Guardar» no salte a otra pestaña. */
const withValidLegalData = () => {
  db.storeSettings = {
    ...db.storeSettings,
    legalData: { ...db.storeSettings.legalData, rutFileName: 'rut.pdf', rutFileUrl: 'https://cdn.ejemplo.co/rut/rut.pdf' },
  };
};

/** Guardar y publicar pasan por el servidor simulado con la pantalla completa montada: jsdom tarda más que el margen por defecto. */
const SLOW = { timeout: 12000 };
const save = () => screen.getByRole('button', { name: /guardar cambios/i });
const pickTemplate = async (name: RegExp) => fireEvent.click(await screen.findByRole('radio', { name }));

describe('Mi tienda → Apariencia', () => {
  beforeEach(() => {
    currentRole = 'owner';
    withValidLegalData();
    URL.createObjectURL = vi.fn(() => 'blob:vista-previa');
    URL.revokeObjectURL = vi.fn();
  });
  afterEach(() => vi.restoreAllMocks());

  it('muestra las tres plantillas, la actual marcada, y una vista previa que no es interactiva y es clara', async () => {
    const { container } = renderPage();
    expect(await screen.findByRole('heading', { level: 2, name: /apariencia de la tienda/i })).toBeInTheDocument();
    expect(screen.getAllByRole('radio', { name: /^(esencial|vitrina|servicios)/i })).toHaveLength(3);
    expect(screen.getByRole('radio', { name: /^esencial/i })).toBeChecked();

    const preview = container.querySelector('.force-light-theme');
    expect(preview).toHaveAttribute('aria-hidden', 'true');
    expect(preview).toHaveAttribute('inert');
    expect(preview).toHaveAttribute('data-store-template', 'essential');
  });

  it('cambiar de plantilla se guarda como borrador y la apariencia publicada no se toca hasta publicar', async () => {
    renderPage();
    await screen.findByRole('radio', { name: /^servicios/i });
    expect(screen.getByRole('button', { name: /publicar apariencia/i })).toBeDisabled();

    await pickTemplate(/^servicios/i);
    expect(await screen.findByText(/guarda los cambios antes de publicar/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /publicar apariencia/i })).toBeDisabled();

    fireEvent.click(save());
    await screen.findByText(/cambios guardados/i, undefined, SLOW);
    expect(db.storeSettings.appearance.templateId).toBe('services');
    expect(db.storeSettings.publishedAppearance.templateId).toBe('essential');
    expect(screen.getByText(/tienes cambios guardados sin publicar/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /publicar apariencia/i }));
    expect(await screen.findByText(/apariencia publicada\. tu tienda ya la usa/i, undefined, SLOW)).toBeInTheDocument();
    expect(db.storeSettings.publishedAppearance.templateId).toBe('services');
    expect(screen.getByText(/esta apariencia ya está publicada/i)).toBeInTheDocument();
  });

  it('un color sin contraste muestra el aviso en español y ofrece una variante accesible', async () => {
    renderPage();
    const primary = await screen.findByLabelText(/^color principal/i);
    fireEvent.change(primary, { target: { value: '#ffeb3b' } });

    expect(await screen.findByText(/no tiene suficiente contraste/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^usar #/i }));
    await waitFor(() => expect(screen.queryByText(/no tiene suficiente contraste/i)).not.toBeInTheDocument());
  });

  it('no deja guardar un color ilegible y lo lleva a corregirlo', async () => {
    renderPage();
    fireEvent.change(await screen.findByLabelText(/^color principal/i), { target: { value: '#ffeb3b' } });
    fireEvent.click(save());
    expect(await screen.findByText(/no tiene suficiente contraste/i)).toBeInTheDocument();
    expect(db.storeSettings.appearance.colors.primary).toBe(DEFAULT_APPEARANCE.colors.primary);
  });

  it('las secciones obligatorias no se apagan y las demás sí', async () => {
    renderPage();
    await pickTemplate(/^servicios/i);
    const contact = await screen.findByRole('switch', { name: /contacto/i });
    expect(contact).toBeChecked();
    expect(contact).toBeDisabled();

    const how = screen.getByRole('switch', { name: /cómo funciona/i });
    expect(how).toBeEnabled();
    fireEvent.click(how);
    expect(how).not.toBeChecked();
  });

  it('los pasos de «Cómo funciona» se escriben, se quitan y piden título y descripción', async () => {
    renderPage();
    await pickTemplate(/^servicios/i);
    fireEvent.click(await screen.findByRole('button', { name: /añadir paso/i }));
    expect(screen.getByLabelText(/título del paso 1/i)).toBeInTheDocument();

    fireEvent.click(save());
    expect(await screen.findByText(/completa el título y la descripción del paso/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /quitar paso 1/i }));
    expect(screen.queryByLabelText(/título del paso 1/i)).not.toBeInTheDocument();
  });

  it('una imagen exige texto alternativo, se sube al guardar y queda con la URL del servidor', async () => {
    renderPage();
    const input = await screen.findByLabelText(/^imagen de portada$/i);
    fireEvent.change(input, { target: { files: [new File(['x'], 'portada.png', { type: 'image/png' })] } });
    expect(await screen.findByText(/se subirá al guardar/i)).toBeInTheDocument();

    fireEvent.click(save());
    expect(await screen.findByText(/escribe el texto alternativo de la imagen/i)).toBeInTheDocument();
    expect(db.storeSettings.appearance.hero).toBeNull();

    fireEvent.change(screen.getByLabelText(/texto alternativo de imagen de portada/i), { target: { value: 'Vitrina del local' } });
    fireEvent.click(save());
    await screen.findByText(/cambios guardados/i);
    expect(db.storeSettings.appearance.hero).toMatchObject({
      url: 'https://cdn.ejemplo.co/tienda/hero/portada.png',
      alt: 'Vitrina del local',
      width: 1200,
      height: 800,
    });
  });

  it('rechaza una imagen de tipo o peso no admitidos', async () => {
    renderPage();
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
    fireEvent.change(await screen.findByLabelText(/^color principal/i), { target: { value: '#1d4ed8' } });

    fireEvent.click(screen.getByRole('button', { name: /restablecer plantilla/i }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: /^restablecer$/i }));

    await waitFor(() => expect(screen.getByLabelText(/^color principal/i)).toHaveValue(DEFAULT_APPEARANCE.colors.primary));
    expect(screen.getByRole('radio', { name: /^vitrina/i })).toBeChecked();
  });

  it('la pestaña no tiene violaciones de accesibilidad detectables', async () => {
    const { container } = renderPage();
    await screen.findByRole('heading', { level: 2, name: /apariencia de la tienda/i });
    const results = await axe(container);
    expect(results.violations).toEqual([]);
  });

  it('con un rol de solo lectura nada se puede cambiar, guardar ni publicar', async () => {
    currentRole = 'viewer';
    renderPage();
    expect(await screen.findByRole('radio', { name: /^servicios/i })).toBeDisabled();
    expect(screen.getByLabelText(/^color principal/i)).toBeDisabled();
    expect(screen.getByRole('button', { name: /publicar apariencia/i })).toBeDisabled();
    expect(screen.queryByRole('button', { name: /guardar cambios/i })).not.toBeInTheDocument();
  });
});
