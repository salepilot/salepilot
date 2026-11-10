import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useForm, useWatch, type FieldErrors } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslation } from '@/shared/i18n';
import type { StoreTab } from '../api/storeSettings.constants';
import {
  useSavePolicy,
  useSavePolicyLinks,
  useSaveStoreSettings,
  useUploadStoreRut,
  type StorePolicyKey,
  type StoreSettings,
} from '../api/useStoreSettings';
import {
  FIELD_TAB,
  createStoreSettingsSchema,
  toFormValues,
  toUpdate,
  type StoreSettingsFormValues,
} from '../model/storeSettingsForm';
import { validateRutFile } from '../model/rutFile';

/**
 * Estado único del formulario de «Mi tienda». Vive por encima de las pestañas para que cambiar de
 * pestaña no pierda lo escrito. Los documentos de políticas y los enlaces externos se guardan por
 * separado; el resto de los ajustes comparte un solo «Guardar».
 */
export const useStoreSettingsForm = (settings: StoreSettings, onInvalidTab: (tab: StoreTab) => void) => {
  const { t } = useTranslation();
  const save = useSaveStoreSettings();
  const savePolicyMutation = useSavePolicy();
  const savePolicyLinksMutation = useSavePolicyLinks();
  const uploadRut = useUploadStoreRut();
  const [saved, setSaved] = useState(false);
  // El archivo elegido espera en memoria: solo se sube al guardar.
  const [rutFile, setRutFile] = useState<File | null>(null);
  const [rutInvalid, setRutInvalid] = useState<string | null>(null);
  const [rutStatus, setRutStatus] = useState('');
  const rutInputRef = useRef<HTMLInputElement>(null);

  const schema = useMemo(() => createStoreSettingsSchema(t), [t]);
  const form = useForm<StoreSettingsFormValues>({ resolver: zodResolver(schema), defaultValues: toFormValues(settings) });
  const { reset, resetField, setValue, getValues, control, handleSubmit } = form;
  const lastServerVersion = useRef(settings.version);

  // Tras guardar (o recargar) el formulario parte de lo que dice el servidor. Las políticas guardadas
  // por documento cambian `policiesVersion`, no `version`: ese guardado no debe borrar lo escrito aquí.
  useEffect(() => {
    if (lastServerVersion.current === settings.version) return;
    lastServerVersion.current = settings.version;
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

  /** Guarda un documento por separado y deja limpio solo ese campo del formulario. */
  const savePolicy = async (key: StorePolicyKey): Promise<void> => {
    if (!(await form.trigger(key))) return;
    const content = getValues(key);
    try {
      await savePolicyMutation.mutateAsync({ key, content, policiesVersion: settings.policiesVersion });
      resetField(key, { defaultValue: content });
      setSaved(false);
    } catch {
      // El error queda en savePolicyMutation.error y el editor del documento lo muestra.
    }
  };

  /** Guarda los tres enlaces externos; no publica una versión nueva de los documentos. */
  const savePolicyLinks = async (): Promise<void> => {
    if (!(await form.trigger(['pqrChannelUrl', 'termsUrl', 'privacyUrl']))) return;
    const values = getValues();
    try {
      await savePolicyLinksMutation.mutateAsync({
        policiesVersion: settings.policiesVersion,
        pqrChannelUrl: values.pqrChannelUrl,
        termsUrl: values.termsUrl,
        privacyUrl: values.privacyUrl,
      });
      resetField('pqrChannelUrl', { defaultValue: values.pqrChannelUrl });
      resetField('termsUrl', { defaultValue: values.termsUrl });
      resetField('privacyUrl', { defaultValue: values.privacyUrl });
      setSaved(false);
    } catch {
      // El error queda en savePolicyLinksMutation.error y el editor de enlaces lo muestra.
    }
  };

  const onSubmit = async (values: StoreSettingsFormValues) => {
    setSaved(false);
    try {
      const rut = rutFile ? await uploadRut.mutateAsync(rutFile) : null;
      const withRut = rut ? { ...values, rutFileName: rut.rutFileName, rutFileUrl: rut.rutFileUrl } : values;
      await save.mutateAsync(toUpdate(withRut, settings.version));
      setRutFile(null);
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
  }, [reset, settings]);

  return {
    form,
    submit,
    discard,
    isDirty: form.formState.isDirty,
    isSaving: save.isPending || uploadRut.isPending,
    saved,
    policy: {
      save: savePolicy,
      saveLinks: savePolicyLinks,
      isSaving: savePolicyMutation.isPending || savePolicyLinksMutation.isPending,
      isSavingKey: (key: StorePolicyKey) =>
        savePolicyMutation.isPending && savePolicyMutation.variables?.key === key,
      isSavingLinks: savePolicyLinksMutation.isPending,
      error: savePolicyMutation.error,
      errorKey: savePolicyMutation.error ? (savePolicyMutation.variables?.key ?? null) : null,
      savedKey: savePolicyMutation.isSuccess ? (savePolicyMutation.variables?.key ?? null) : null,
      linksError: savePolicyLinksMutation.error,
      linksSaved: savePolicyLinksMutation.isSuccess,
      resetFeedback: () => {
        savePolicyMutation.reset();
        savePolicyLinksMutation.reset();
      },
    },
    rutInputRef,
    saveError: save.error,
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
