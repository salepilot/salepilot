import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useForm, useWatch } from 'react-hook-form';
import { DEFAULT_APPEARANCE, CONTENT_LIMITS } from '@/shared/storefront-theme';
import { BannerFields } from '@/features/store-settings/components/appearance/BannerFields';
import type { AppearanceFormValues } from '@/features/store-settings/hooks/useAppearanceValue';

/** Muestra el borrador de banners para comprobar lo que el editor deja en el formulario. */
const Harness = () => {
  const form = useForm<AppearanceFormValues>({ defaultValues: { appearance: DEFAULT_APPEARANCE } });
  const banners = useWatch({ control: form.control, name: 'appearance.banners' });
  return (
    <>
      <BannerFields form={form} />
      <output data-testid="draft">{JSON.stringify(banners)}</output>
      <output data-testid="dirty">{String(form.formState.isDirty)}</output>
    </>
  );
};

const draft = () => JSON.parse(screen.getByTestId('draft').textContent ?? '[]') as Array<Record<string, unknown>>;

const renderFields = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <Harness />
    </QueryClientProvider>,
  );

const addBanner = () => fireEvent.click(screen.getByRole('button', { name: /agregar banner/i }));

describe('Apariencia: banners de la tienda', () => {
  it('starts with no banners and adds one with the default style, marking the form as modified', async () => {
    renderFields();
    expect(draft()).toEqual([]);

    addBanner();

    await waitFor(() => expect(draft()).toHaveLength(1));
    expect(draft()[0]).toMatchObject({ style: 'image_text', title: null, text: null, ctaLabel: null, ctaTarget: null, image: null });
    expect(screen.getByTestId('dirty')).toHaveTextContent('true');
  });

  it('edits the title, text and button label, and stores empty text as null', async () => {
    renderFields();
    addBanner();

    fireEvent.change(await screen.findByLabelText('Titular del banner 1'), { target: { value: 'Colección nueva' } });
    fireEvent.change(screen.getByLabelText('Texto del banner 1'), { target: { value: 'Ya disponible' } });
    fireEvent.change(screen.getByLabelText('Texto del botón del banner 1'), { target: { value: 'Ver' } });
    await waitFor(() => expect(draft()[0]).toMatchObject({ title: 'Colección nueva', text: 'Ya disponible', ctaLabel: 'Ver' }));

    fireEvent.change(screen.getByLabelText('Titular del banner 1'), { target: { value: '   ' } });
    await waitFor(() => expect(draft()[0]?.['title']).toBeNull());
  });

  it('points the button to a store page and back to no button', async () => {
    renderFields();
    addBanner();

    fireEvent.change(await screen.findByLabelText('Destino del botón del banner 1'), { target: { value: 'shipping' } });
    await waitFor(() => expect(draft()[0]?.['ctaTarget']).toBe('shipping'));

    fireEvent.change(screen.getByLabelText('Destino del botón del banner 1'), { target: { value: '' } });
    await waitFor(() => expect(draft()[0]?.['ctaTarget']).toBeNull());
  });

  it('switches to a text-only banner and hides the photo controls', async () => {
    renderFields();
    addBanner();
    await screen.findByLabelText('Titular del banner 1');
    expect(screen.getByRole('button', { name: 'Elegir foto del banner 1' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('radio', { name: 'Solo texto' }));

    await waitFor(() => expect(draft()[0]?.['style']).toBe('text'));
    expect(screen.queryByRole('button', { name: 'Elegir foto del banner 1' })).toBeNull();
  });

  it('reorders banners and disables the arrows at the ends', async () => {
    renderFields();
    addBanner();
    fireEvent.change(await screen.findByLabelText('Titular del banner 1'), { target: { value: 'Primero' } });
    addBanner();
    fireEvent.change(await screen.findByLabelText('Titular del banner 2'), { target: { value: 'Segundo' } });
    await waitFor(() => expect(draft().map((banner) => banner['title'])).toEqual(['Primero', 'Segundo']));

    expect(screen.getByRole('button', { name: 'Subir el banner 1' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Bajar el banner 2' })).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: 'Subir el banner 2' }));
    await waitFor(() => expect(draft().map((banner) => banner['title'])).toEqual(['Segundo', 'Primero']));

    fireEvent.click(screen.getByRole('button', { name: 'Bajar el banner 1' }));
    await waitFor(() => expect(draft().map((banner) => banner['title'])).toEqual(['Primero', 'Segundo']));
  });

  it('removes a banner', async () => {
    renderFields();
    addBanner();
    addBanner();
    await waitFor(() => expect(draft()).toHaveLength(2));

    fireEvent.click(screen.getByRole('button', { name: 'Quitar el banner 1' }));

    await waitFor(() => expect(draft()).toHaveLength(1));
  });

  it('stops offering new banners at the limit', async () => {
    renderFields();
    for (let index = 0; index < CONTENT_LIMITS.bannerItems; index += 1) {
      addBanner();
      await waitFor(() => expect(draft()).toHaveLength(index + 1));
    }
    expect(screen.queryByRole('button', { name: /agregar banner/i })).toBeNull();
  });

  it('rejects a file that is not an image before opening the editor', async () => {
    const { container } = renderFields();
    addBanner();
    await screen.findByLabelText('Titular del banner 1');
    const input = container.querySelector<HTMLInputElement>('input[type="file"]');

    fireEvent.change(input!, { target: { files: [new File(['hola'], 'notas.txt', { type: 'text/plain' })] } });

    expect(await screen.findByText('No pudimos subir la foto')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
