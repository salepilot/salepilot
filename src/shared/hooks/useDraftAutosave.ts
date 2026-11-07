import { useEffect, useRef } from 'react';

/** Pausa tras el último cambio antes de guardar el borrador (PROPUESTA ajustable, docs/decisiones.md). */
export const AUTOSAVE_DELAY_MS = 2000;

interface DraftAutosaveOptions {
  /** Valor vigente del borrador: cada cambio reinicia la pausa. */
  value: unknown;
  isDirty: boolean;
  isSaving: boolean;
  canEdit: boolean;
  /** Algo impide guardar solo (una imagen pendiente, un conflicto de versión): la persona decide. */
  isBlocked?: boolean;
  save: () => Promise<void>;
}

/**
 * Patrón P11: autoguardado del borrador con pausa. Usa el mismo guardado que el botón «Guardar borrador» y no
 * publica nunca: publicar sigue siendo una acción explícita.
 */
export const useDraftAutosave = ({ value, isDirty, isSaving, canEdit, isBlocked = false, save }: DraftAutosaveOptions): void => {
  // El guardado cambia de identidad en cada render: se lee desde una referencia para no reiniciar la pausa.
  const saveRef = useRef(save);
  useEffect(() => {
    saveRef.current = save;
  });
  const shouldSave = canEdit && isDirty && !isSaving && !isBlocked;

  useEffect(() => {
    if (!shouldSave) return undefined;
    const timer = window.setTimeout(() => void saveRef.current(), AUTOSAVE_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [value, shouldSave]);
};
