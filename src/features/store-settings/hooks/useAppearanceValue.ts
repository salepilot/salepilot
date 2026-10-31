import { useCallback } from 'react';
import { useWatch, type Path, type UseFormReturn } from 'react-hook-form';
import type { AppearanceFormValue } from '../model/appearanceForm';
import type { StoreSettingsFormValues } from '../model/storeSettingsForm';

export type SettingsForm = UseFormReturn<StoreSettingsFormValues>;

/**
 * Rutas hoja donde la apariencia puede tener errores. React Hook Form solo guarda un error anidado si el campo
 * tiene hijos registrados; aquí la apariencia se edita con `setValue`, así que se valida por rutas hoja.
 */
const APPEARANCE_ERROR_PATHS: Path<StoreSettingsFormValues>[] = [
  'appearance.colors.primary',
  'appearance.colors.accent',
  'appearance.sections',
  'appearance.content.steps',
  'appearance.logo.alt',
  'appearance.hero.alt',
  'appearance.story.alt',
];

/** Vuelve a validar la apariencia y muestra los errores junto a cada control. */
export const validateAppearanceFields = (form: SettingsForm): void => {
  void form.trigger(APPEARANCE_ERROR_PATHS);
};

/** La apariencia del formulario: valor vigente, forma de cambiarla (marca el formulario como modificado) y errores. */
export const useAppearanceValue = (form: SettingsForm) => {
  const appearance = useWatch({ control: form.control, name: 'appearance' });
  const update = useCallback(
    (next: AppearanceFormValue) => {
      form.setValue('appearance', next, { shouldDirty: true });
      validateAppearanceFields(form);
    },
    [form],
  );
  return { appearance, update, errors: form.formState.errors.appearance };
};
