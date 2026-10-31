import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useForm, useWatch, type FieldErrors } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslation } from '@/shared/i18n';
import type { StoreTab } from '../api/storeSettings.constants';
import { useSaveStoreSettings, useUploadStoreRut, type StoreSettings } from '../api/useStoreSettings';
import {
  FIELD_TAB,
  createStoreSettingsSchema,
  toFormValues,
  toUpdate,
  type StoreSettingsFormValues,
} from '../model/storeSettingsForm';
import { validateRutFile } from '../model/rutFile';
import { useAppearanceImages } from './useAppearanceImages';

/**
 * Estado único del formulario de «Mi tienda». Vive por encima de las pestañas para que cambiar de
 * pestaña no pierda lo escrito, y un solo «Guardar» cubre datos legales y políticas.
 */
export const useStoreSettingsForm = (settings: StoreSettings, onInvalidTab: (tab: StoreTab) => void) => {
  const { t } = useTranslation();
  const save = useSaveStoreSettings();
  const uploadRut = useUploadStoreRut();
  const [saved, setSaved] = useState(false);
  // El archivo elegido espera en memoria: solo se sube al guardar.
  const [rutFile, setRutFile] = useState<File | null>(null);
  const [rutInvalid, setRutInvalid] = useState<string | null>(null);
  const [rutStatus, setRutStatus] = useState('');
  const rutInputRef = useRef<HTMLInputElement>(null);

  const schema = useMemo(() => createStoreSettingsSchema(t), [t]);
  const form = useForm<StoreSettingsFormValues>({ resolver: zodResolver(schema), defaultValues: toFormValues(settings) });
  const { reset, setValue, control, handleSubmit } = form;
  const images = useAppearanceImages(form);
  const resetImages = images.reset;

  // Tras guardar (o recargar) el formulario parte de lo que dice el servidor.
  useEffect(() => {
    reset(toFormValues(settings));
  }, [settings, reset]);

  const currentRutFileName = useWatch({ control, name: 'rutFileName' });

  const attachRut = (file: File) => {
    setRutStatus('');
    const invalid = validateRutFile(file, t('storeSettings.form.errRutInvalid'));
    if (invalid) {
      setRutInvalid(invalid);
      return;
    }
    setRutInvalid(null);
    setRutFile(file);
    setValue('rutFileName', file.name, { shouldDirty: true, shouldValidate: true });
    setRutStatus(t('storeSettings.form.rutUploadedStatus'));
  };

  const removeRut = () => {
    uploadRut.reset();
    setRutInvalid(null);
    setRutFile(null);
    setValue('rutFileName', '', { shouldDirty: true, shouldValidate: true });
    setValue('rutFileUrl', '', { shouldDirty: true });
    setRutStatus(t('storeSettings.form.rutRemovedStatus'));
  };

  const onSubmit = async (values: StoreSettingsFormValues) => {
    setSaved(false);
    try {
      const rut = rutFile ? await uploadRut.mutateAsync(rutFile) : null;
      const withRut = rut ? { ...values, rutFileName: rut.rutFileName, rutFileUrl: rut.rutFileUrl } : values;
      const current = await images.uploadAll(withRut);
      await save.mutateAsync(toUpdate(current, settings.version));
      setRutFile(null);
      resetImages();
      setSaved(true);
    } catch {
      // El error se muestra desde save.error o uploadRut.error.
    }
  };

  /** Lleva a la pestaña del primer campo con error para que la persona lo vea. */
  const onInvalid = (errors: FieldErrors<StoreSettingsFormValues>) => {
    const firstInvalid = Object.keys(errors).find((name) => FIELD_TAB[name] !== undefined);
    const tab = firstInvalid ? FIELD_TAB[firstInvalid] : undefined;
    if (tab) onInvalidTab(tab);
  };

  const submit = handleSubmit(onSubmit, onInvalid);

  const discard = useCallback(() => {
    reset(toFormValues(settings));
    setRutFile(null);
    setRutInvalid(null);
    setRutStatus('');
    setSaved(false);
    resetImages();
  }, [reset, settings, resetImages]);

  return {
    form,
    submit,
    discard,
    isDirty: form.formState.isDirty,
    isSaving: save.isPending || uploadRut.isPending || images.isUploading,
    saved,
    rutInputRef,
    saveError: save.error,
    images,
    rut: {
      fileName: currentRutFileName,
      invalid: rutInvalid,
      status: rutStatus,
      uploadError: uploadRut.error,
      isUploading: uploadRut.isPending,
      attach: attachRut,
      remove: removeRut,
    },
  };
};

export type StoreSettingsFormState = ReturnType<typeof useStoreSettingsForm>;
