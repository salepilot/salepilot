import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { useTranslation } from '@/shared/i18n';
import {
  hasTemplateErrors,
  previewAppearanceDocumentSchema,
  validateAppearanceDocumentTemplates,
} from '@/shared/storefront-theme';
import { useSaveAppearance, type StoreSettings } from '../api/useStoreSettings';
import { createAppearanceFormSchema, isSameAppearance, type AppearanceFormValue } from '../model/appearanceForm';
import { useAppearanceImages } from './useAppearanceImages';
import { validateAppearanceFields, type AppearanceFormValues } from './useAppearanceValue';

const createAppearanceEditorSchema = (t: Parameters<typeof createAppearanceFormSchema>[0]) =>
  z.object({ appearance: createAppearanceFormSchema(t) });

/**
 * Formulario aislado del editor visual. Valida y guarda solo el bloque `appearance` con PATCH parcial:
 * no envía datos legales, políticas ni RUT, así que un requisito
 * pendiente de «Mi tienda» no bloquea el diseño de la tienda.
 */
export const useAppearanceEditorForm = (settings: StoreSettings) => {
  const { t } = useTranslation();
  const save = useSaveAppearance();
  const [saved, setSaved] = useState(false);
  /** El último guardado manual no llegó al servidor porque el borrador no era válido. */
  const [saveBlocked, setSaveBlocked] = useState(false);
  const schema = useMemo(() => createAppearanceEditorSchema(t), [t]);
  const form = useForm<AppearanceFormValues>({
    resolver: zodResolver(schema),
    defaultValues: { appearance: settings.appearance },
  });
  const images = useAppearanceImages(form);
  const { reset } = form;
  const resetImages = images.reset;

  /** Lo que se envió al guardar: permite saber si la persona siguió editando mientras el servidor respondía. */
  const sentRef = useRef<AppearanceFormValue | null>(null);
  /** Cambia cuando el historial deja de ser válido (cambio externo o imágenes recién subidas). */
  const [historyEpoch, setHistoryEpoch] = useState(0);

  // Guardar entrega una versión nueva. Si la persona siguió editando mientras tanto (autoguardado), se conserva
  // lo que escribió y solo cambia la base de comparación; si no, el editor parte de lo que dice el servidor.
  useEffect(() => {
    const sent = sentRef.current;
    sentRef.current = null;
    const current = form.getValues('appearance');
    if (sent && !isSameAppearance(current, sent)) {
      reset({ appearance: settings.appearance }, { keepValues: true });
      return;
    }
    reset({ appearance: settings.appearance });
    if (!sent) setHistoryEpoch((epoch) => epoch + 1);
  }, [settings.version, settings.appearance, reset, form]);

  const saveDraft = useCallback(async (options?: { notify?: boolean }): Promise<'saved' | 'invalid' | 'error'> => {
    setSaved(false);
    if (options?.notify) setSaveBlocked(false);
    const isValid = await validateAppearanceFields(form);
    if (!isValid) {
      if (options?.notify) setSaveBlocked(true);
      return 'invalid';
    }

    const values = form.getValues();
    const document = values.appearance.document;
    if (document) {
      const parsed = previewAppearanceDocumentSchema.safeParse(document);
      if (!parsed.success) {
        if (options?.notify) setSaveBlocked(true);
        return 'invalid';
      }
      const issues = validateAppearanceDocumentTemplates(parsed.data, {
        allowLocalImages: true,
        allowBlobImages: false,
        requireAlt: true,
      });
      if (hasTemplateErrors(issues)) {
        if (options?.notify) setSaveBlocked(true);
        return 'invalid';
      }
    }

    const hadPendingImages = Object.values(images.pending).some(Boolean);
    try {
      sentRef.current = values.appearance;
      const uploaded = await images.uploadAll(values);
      await save.mutateAsync({ version: settings.version, appearance: uploaded.appearance });
      resetImages();
      // Las URL temporales ya no existen en el servidor: deshacer no puede volver a ellas.
      if (hadPendingImages) setHistoryEpoch((epoch) => epoch + 1);
      setSaved(true);
      setSaveBlocked(false);
      return 'saved';
    } catch {
      sentRef.current = null;
      // El error queda en save.error o images.uploadError y se muestra en el editor.
      return 'error';
    }
  }, [form, images, resetImages, save, settings]);

  const discard = useCallback(() => {
    reset({ appearance: settings.appearance });
    resetImages();
    setSaved(false);
    setSaveBlocked(false);
  }, [reset, resetImages, settings.appearance]);

  return {
    form,
    images,
    saveDraft,
    discard,
    isDirty: form.formState.isDirty,
    saveBlocked,
    hasPendingImages: Object.values(images.pending).some(Boolean),
    historyEpoch,
    isSaving: save.isPending || images.isUploading,
    saveError: save.error,
    saved,
  };
};

export type AppearanceEditorFormState = ReturnType<typeof useAppearanceEditorForm>;
