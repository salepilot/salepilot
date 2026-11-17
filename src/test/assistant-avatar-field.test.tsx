import React from 'react';
import { describe, it, expect, beforeAll, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useForm, useWatch } from 'react-hook-form';
import { db } from '@/mocks/db';
import { createStoreSettingsFixture } from '@/mocks/fixtures/storeSettings';
import { apiClient } from '@/shared/api';
import { IMAGE_MAX_BYTES } from '@/shared/storefront-theme';
import type { StoreSettings } from '@/features/store-settings/api/useStoreSettings';
import { AssistantAvatarField } from '@/features/store-settings/components/AssistantAvatarField';
import { toFormValues, type StoreSettingsFormValues } from '@/features/store-settings/model/storeSettingsForm';

let settings: StoreSettings;
const AVATAR = 'https://cdn.ejemplo.co/asesor.png';

/** Monta el campo con el formulario real de «Mi tienda» y expone la URL que queda en el borrador. */
const Harness = ({ avatar, disabled = false, withError = false }: { avatar: string; disabled?: boolean; withError?: boolean }) => {
  const form = useForm<StoreSettingsFormValues>({ defaultValues: { ...toFormValues(settings), assistantAvatarUrl: avatar } });
  React.useEffect(() => {
    if (withError) form.setError('assistantAvatarUrl', { message: 'La dirección de la imagen no es válida.' });
  }, [form, withError]);
  const avatarUrl = useWatch({ control: form.control, name: 'assistantAvatarUrl' });
  return (
    <>
      <AssistantAvatarField form={form} disabled={disabled} />
      <output data-testid="url">{avatarUrl}</output>
      <output data-testid="dirty">{String(form.formState.isDirty)}</output>
    </>
  );
};

const renderField = (props: React.ComponentProps<typeof Harness>) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <Harness {...props} />
    </QueryClientProvider>,
  );

const fileInput = () => screen.getByLabelText('Imagen del asesor', { selector: 'input[type="file"]' });
const send = (file: File) => fireEvent.change(fileInput(), { target: { files: [file] } });

describe('Mi tienda: imagen del asesor', () => {
  beforeAll(async () => {
    db.storeSettings = createStoreSettingsFixture({ published: true });
    const response = await apiClient.GET('/store-settings');
    if (!response.data) throw new Error('Los ajustes de la tienda no están disponibles');
    settings = response.data;
  });
  beforeEach(() => {
    db.storeSettings = createStoreSettingsFixture({ published: true });
  });

  it('offers to choose an image when there is none, without edit or remove controls', () => {
    renderField({ avatar: '' });

    expect(screen.getByRole('button', { name: 'Elegir imagen' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Editar imagen del asesor' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Quitar imagen del asesor' })).toBeNull();
  });

  it('offers to replace, edit or remove the image when there is one, and removing marks the form as modified', async () => {
    renderField({ avatar: AVATAR });

    expect(screen.getByRole('button', { name: 'Cambiar imagen' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Editar imagen del asesor' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Quitar imagen del asesor' }));

    await waitFor(() => expect(screen.getByTestId('url')).toHaveTextContent(''));
    expect(screen.getByTestId('dirty')).toHaveTextContent('true');
    expect(screen.getByRole('button', { name: 'Elegir imagen' })).toBeInTheDocument();
  });

  it('opens the editor on the current image', async () => {
    renderField({ avatar: AVATAR });

    fireEvent.click(screen.getByRole('button', { name: 'Editar imagen del asesor' }));

    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: /cancelar/i }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('rejects a file that is not an image', async () => {
    renderField({ avatar: '' });

    send(new File(['hola'], 'notas.txt', { type: 'text/plain' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Usa una imagen JPG, PNG o WebP.');
  });

  it('rejects an empty file and a file over the size limit', async () => {
    renderField({ avatar: '' });

    send(new File([], 'vacia.png', { type: 'image/png' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('La imagen supera el tamaño máximo permitido.');

    send(new File([new Uint8Array(IMAGE_MAX_BYTES + 1)], 'enorme.png', { type: 'image/png' }));
    expect(screen.getByRole('alert')).toHaveTextContent('La imagen supera el tamaño máximo permitido.');
  });

  it('opens the editor for a valid image and clears a previous error', async () => {
    renderField({ avatar: '' });
    send(new File(['hola'], 'notas.txt', { type: 'text/plain' }));
    await screen.findByRole('alert');

    send(new File(['png'], 'asesor.png', { type: 'image/png' }));

    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('opens the media library from the choose button and can close it', async () => {
    renderField({ avatar: '' });

    fireEvent.click(screen.getByRole('button', { name: 'Elegir imagen' }));

    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getAllByRole('button').find((button) => /cerrar|cancelar/i.test(button.getAttribute('aria-label') ?? button.textContent ?? ''))!);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('shows the validation error that comes from the form', async () => {
    renderField({ avatar: AVATAR, withError: true });
    expect(await screen.findByRole('alert')).toHaveTextContent('La dirección de la imagen no es válida.');
  });

  it('disables every control while the form is read-only', () => {
    renderField({ avatar: AVATAR, disabled: true });

    expect(screen.getByRole('button', { name: 'Cambiar imagen' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Editar imagen del asesor' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Quitar imagen del asesor' })).toBeDisabled();
  });
});
