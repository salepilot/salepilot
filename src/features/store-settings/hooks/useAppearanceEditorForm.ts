import { useCallback, useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { useTranslation } from '@/shared/i18n';
import { useSaveStoreSettings, type StoreSettings } from '../api/useStoreSettings';
import { createAppearanceFormSchema } from '../model/appearanceForm';
import { toFormValues, toUpdate } from '../model/storeSettingsForm';
import { useAppearanceImages } from './useAppearanceImages';
import { validateAppearanceFields, type AppearanceFormValues } from './useAppearanceValue';

const createAppearanceEditorSchema = (t: Parameters<typeof createAppearanceFormSchema>[0]) =>
  z.object({ appearance: createAppearanceFormSchema(t) });

/**
 * Formulario aislado del editor visual. Solo valida y guarda el bloque `appearance`: los datos legales,
 * las políticas y la copia del RUT viajan tal como los entregó el servidor, así que un requisito
 * pendiente de «Mi tienda» no bloquea el diseño de la tienda.
 */
export const useAppearanceEditorForm = (settings: StoreSettings) => {
  const { t } = useTranslation();
  const save = useSaveStoreSettings();
  const [saved, setSaved] = useState(false);
  const schema = useMemo(() => createAppearanceEditorSchema(t), [t]);
  const form = useForm<AppearanceFormValues>({
    resolver: zodResolver(schema),
    defaultValues: { appearance: settings.appearance },
  });
  const images = useAppearanceImages(form);
  const { reset } = form;
  const resetImages = images.reset;

  // Guardar o publicar entrega una versión nueva: el editor parte otra vez de lo que dice el servidor.
  useEffect(() => {
    reset({ appearance: settings.appearance });
  }, [settings.version, settings.appearance, reset]);

  const saveDraft = useCallback(async () => {
    setSaved(false);
    const isValid = await validateAppearanceFields(form);
    if (!isValid) return;

    try {
      const uploaded = await images.uploadAll(form.getValues());
      const base = toFormValues(settings);
      await save.mutateAsync(toUpdate({ ...base, appearance: uploaded.appearance }, settings.version));
      resetImages();
      setSaved(true);
    } catch {
      // El error queda en save.error o images.uploadError y se muestra en el editor.
    }
  }, [form, images, resetImages, save, settings]);

  const discard = useCallback(() => {
    reset({ appearance: settings.appearance });
    resetImages();
    setSaved(false);
  }, [reset, resetImages, settings.appearance]);

  return {
    form,
    images,
    saveDraft,
    discard,
    isDirty: form.formState.isDirty,
    isSaving: save.isPending || images.isUploading,
    saveError: save.error,
    saved,
  };
};

export type AppearanceEditorFormState = ReturnType<typeof useAppearanceEditorForm>;
