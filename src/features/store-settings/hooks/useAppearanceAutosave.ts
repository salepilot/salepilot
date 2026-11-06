import { useEffect, useRef } from 'react';
import type { AppearanceFormValue } from '../model/appearanceForm';

/** Pausa tras el último cambio antes de guardar el borrador (PROPUESTA ajustable, docs/decisiones.md). */
export const AUTOSAVE_DELAY_MS = 2000;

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

/**
 * Autoguardado del borrador con debounce. Usa el mismo guardado parcial que el botón «Guardar borrador»
 * (valida antes de enviar) y no publica nunca: publicar sigue siendo una acción explícita.
 */
export const useAppearanceAutosave = ({
  appearance,
  isDirty,
  isSaving,
  canEdit,
  hasPendingImages,
  isConflict,
  save,
}: AutosaveOptions): void => {
  // El guardado cambia de identidad en cada render: se lee desde una referencia para no reiniciar la pausa.
  const saveRef = useRef(save);
  useEffect(() => {
    saveRef.current = save;
  });
  const shouldSave = canEdit && isDirty && !isSaving && !hasPendingImages && !isConflict;

  useEffect(() => {
    if (!shouldSave) return undefined;
    const timer = window.setTimeout(() => void saveRef.current(), AUTOSAVE_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [appearance, shouldSave]);
};
