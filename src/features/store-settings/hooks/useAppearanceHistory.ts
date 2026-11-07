import { useCallback } from 'react';
import { useDraftHistory } from '@/shared/hooks';
import { useTranslation } from '@/shared/i18n';
import type { AppearanceFormValue } from '../model/appearanceForm';
import { validateAppearanceFields, type SettingsForm } from './useAppearanceValue';

/**
 * Historial del bloque `appearance`: deshacer y rehacer sin salir del editor ni guardar. Delega en el patrón P11
 * compartido. Solo se reinicia cuando `resetKey` cambia: un cambio externo (recarga, restaurar una versión) o imágenes
 * recién subidas, para no volver a URL `blob:` que ya no existen.
 */
export const useAppearanceHistory = (
  form: SettingsForm,
  current: AppearanceFormValue,
  resetKey: number,
  resetValue: AppearanceFormValue,
  enabled: boolean,
) => {
  const { t } = useTranslation();
  const apply = useCallback(
    (value: AppearanceFormValue) => {
      form.setValue('appearance', value, { shouldDirty: true });
      void validateAppearanceFields(form);
    },
    [form],
  );
  return useDraftHistory({
    current,
    resetKey,
    resetValue,
    enabled,
    apply,
    announceUndo: t('storeSettings.appearanceHistory.undoDone'),
    announceRedo: t('storeSettings.appearanceHistory.redoDone'),
  });
};
