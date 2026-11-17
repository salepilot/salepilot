import React, { useState } from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { IMAGE_MAX_BYTES, type StoreAppearanceImage } from '@/shared/storefront-theme';
import { Os2ImagePicker } from '@/features/store-settings/components/appearance/os2/Os2ImagePicker';

const IMAGE: StoreAppearanceImage = { url: 'https://cdn.ejemplo.co/portada.webp', alt: 'Portada', width: 1600, height: 900, focalX: 0.5, focalY: 0.5 };
const LABEL = 'Imagen de portada';

/** Controla el valor como lo hace el editor y expone lo que quedaría en el documento. */
const Harness = ({ initial, disabled = false, sectionType = 'hero' }: { initial: StoreAppearanceImage | null; disabled?: boolean; sectionType?: string }) => {
  const [value, setValue] = useState<StoreAppearanceImage | null>(initial);
  return (
    <>
      <Os2ImagePicker id="portada" label={LABEL} value={value} onChange={setValue} disabled={disabled} sectionType={sectionType} />
      <output data-testid="value">{value ? value.url : 'sin-imagen'}</output>
    </>
  );
};

const renderPicker = (props: React.ComponentProps<typeof Harness>) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <Harness {...props} />
    </QueryClientProvider>,
  );

const send = (file: File) => fireEvent.change(screen.getByLabelText(LABEL, { selector: 'input[type="file"]' }), { target: { files: [file] } });

describe('Apariencia: selector de imagen del editor (Os2ImagePicker)', () => {
  it('shows "Sin imagen" and offers to choose one when there is none', () => {
    renderPicker({ initial: null });

    expect(screen.getByText('Sin imagen')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Elegir imagen' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: `Editar ${LABEL}` })).toBeNull();
    expect(screen.queryByRole('button', { name: `Quitar ${LABEL}` })).toBeNull();
  });

  it('shows the preview with edit and remove controls when there is an image', () => {
    renderPicker({ initial: IMAGE });

    expect(screen.getByRole('img', { name: `Vista previa de ${LABEL}` })).toHaveAttribute('src', IMAGE.url);
    expect(screen.getByRole('button', { name: 'Cambiar imagen' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: `Editar ${LABEL}` })).toBeInTheDocument();
  });

  it('removes the image and clears any file error', async () => {
    renderPicker({ initial: IMAGE });
    send(new File(['hola'], 'notas.txt', { type: 'text/plain' }));
    expect(await screen.findByRole('alert')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: `Quitar ${LABEL}` }));

    await waitFor(() => expect(screen.getByTestId('value')).toHaveTextContent('sin-imagen'));
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('opens the editor on the current image and can be cancelled', async () => {
    renderPicker({ initial: IMAGE });

    fireEvent.click(screen.getByRole('button', { name: `Editar ${LABEL}` }));

    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: /cancelar/i }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByTestId('value')).toHaveTextContent(IMAGE.url);
  });

  it('rejects a file that is not an image', async () => {
    renderPicker({ initial: null });

    send(new File(['hola'], 'notas.txt', { type: 'text/plain' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('La imagen debe ser JPG, PNG o WebP.');
  });

  it('rejects an empty file and one over the size limit', async () => {
    renderPicker({ initial: null });

    send(new File([], 'vacia.png', { type: 'image/png' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('La imagen pesa más de 2 MB.');

    send(new File([new Uint8Array(IMAGE_MAX_BYTES + 1)], 'enorme.png', { type: 'image/png' }));
    expect(screen.getByRole('alert')).toHaveTextContent('La imagen pesa más de 2 MB.');
  });

  it('opens the editor for a valid image and clears the previous error', async () => {
    renderPicker({ initial: null });
    send(new File(['hola'], 'notas.txt', { type: 'text/plain' }));
    await screen.findByRole('alert');

    send(new File(['png'], 'portada.png', { type: 'image/png' }));

    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it.each(['hero', 'image_banner', 'image_text', 'partners', 'seccion_desconocida'])('opens the media library for the section type %s', async (sectionType) => {
    renderPicker({ initial: null, sectionType });

    fireEvent.click(screen.getByRole('button', { name: 'Elegir imagen' }));

    expect(await screen.findByRole('dialog')).toBeInTheDocument();
  });

  it('disables every control while the editor is read-only', () => {
    renderPicker({ initial: IMAGE, disabled: true });

    expect(screen.getByRole('button', { name: 'Cambiar imagen' })).toBeDisabled();
    expect(screen.getByRole('button', { name: `Editar ${LABEL}` })).toBeDisabled();
    expect(screen.getByRole('button', { name: `Quitar ${LABEL}` })).toBeDisabled();
  });
});
