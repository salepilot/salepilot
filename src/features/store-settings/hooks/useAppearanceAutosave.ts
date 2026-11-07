import { useDraftAutosave } from '@/shared/hooks';
import type { AppearanceFormValue } from '../model/appearanceForm';

export { AUTOSAVE_DELAY_MS } from '@/shared/hooks';

interface AutosaveOptions {
  /** Valor vigente del formulario: cada cambio reinicia la pausa. */
  appearance: AppearanceFormValue;
  isDirty: boolean;
  isSaving: boolean;
  canEdit: boolean;
  /** Una imagen nueva espera en memoria: se sube solo con el guardado explícito. */
  hasPendingImages: boolean;
  /** Tras un conflicto de versión no se vuelve a guardar solo: la persona decide si recarga. */
  isConflict: boolean;
  save: () => Promise<void>;
}

/** Autoguardado del borrador de la apariencia: delega en el patrón P11 compartido. */
export const useAppearanceAutosave = ({ appearance, hasPendingImages, isConflict, ...rest }: AutosaveOptions): void =>
  useDraftAutosave({ value: appearance, isBlocked: hasPendingImages || isConflict, ...rest });
