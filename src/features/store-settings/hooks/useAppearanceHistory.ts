import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from '@/shared/i18n';
import type { AppearanceFormValue } from '../model/appearanceForm';
import { validateAppearanceFields, type SettingsForm } from './useAppearanceValue';

const HISTORY_LIMIT = 30;
/** Agrupa cambios rápidos (tipear un título, arrastrar un color) en un solo paso de historial. */
const COMMIT_DELAY_MS = 450;

interface AppearanceHistory {
  past: AppearanceFormValue[];
  future: AppearanceFormValue[];
  /** Último valor estable, ya convertido en paso del historial. */
  last: AppearanceFormValue;
}

const sameValue = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/** ¿El foco está en un campo donde Ctrl+Z debe deshacer texto y no la apariencia? */
const isTextEntry = (target: EventTarget | null): boolean => {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  if (target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) return true;
  if (!(target instanceof HTMLInputElement)) return false;
  return !['range', 'color', 'checkbox', 'radio', 'file', 'button', 'submit', 'reset'].includes(target.type);
};

/**
 * Historial del bloque `appearance`: deshacer y rehacer sin salir del editor ni guardar.
 * Sobrevive al guardado (también al autoguardado). Solo se reinicia cuando `resetKey` cambia: un cambio externo
 * (recarga, restaurar una versión) o imágenes recién subidas, para no volver a URL `blob:` que ya no existen.
 */
export const useAppearanceHistory = (
  form: SettingsForm,
  current: AppearanceFormValue,
  resetKey: number,
  resetValue: AppearanceFormValue,
  enabled: boolean,
) => {
  const { t } = useTranslation();
  const [history, setHistory] = useState<AppearanceHistory>(() => ({ past: [], future: [], last: current }));
  const [announcement, setAnnouncement] = useState('');
  const [historyKey, setHistoryKey] = useState(resetKey);

  // Un cambio externo o una imagen recién subida hacen inválido el historial anterior.
  // Se ajusta durante el render (patrón de React para estado derivado de props), no en un efecto.
  if (historyKey !== resetKey) {
    setHistoryKey(resetKey);
    setHistory({ past: [], future: [], last: resetValue });
  }

  // Agrupa los cambios seguidos y los convierte en un paso cuando la persona hace una pausa.
  useEffect(() => {
    if (sameValue(current, history.last)) return undefined;
    const timer = window.setTimeout(() => {
      setHistory((previous) =>
        sameValue(previous.last, current)
          ? previous
          : { past: [...previous.past, previous.last].slice(-HISTORY_LIMIT), future: [], last: current },
      );
    }, COMMIT_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [current, history.last]);

  const apply = useCallback(
    (value: AppearanceFormValue) => {
      form.setValue('appearance', value, { shouldDirty: true });
      void validateAppearanceFields(form);
    },
    [form],
  );

  const undo = useCallback(() => {
    if (!enabled) return;
    const effectivePast = sameValue(current, history.last)
      ? history.past
      : [...history.past, history.last].slice(-HISTORY_LIMIT);
    const previous = effectivePast[effectivePast.length - 1];
    if (!previous) return;
    setHistory({ past: effectivePast.slice(0, -1), future: [...history.future, current], last: previous });
    apply(previous);
    setAnnouncement(t('storeSettings.appearanceHistory.undoDone'));
  }, [apply, current, enabled, history, t]);

  const redo = useCallback(() => {
    if (!enabled) return;
    const next = history.future[history.future.length - 1];
    if (!next) return;
    setHistory({ past: [...history.past, current].slice(-HISTORY_LIMIT), future: history.future.slice(0, -1), last: next });
    apply(next);
    setAnnouncement(t('storeSettings.appearanceHistory.redoDone'));
  }, [apply, current, enabled, history, t]);

  useEffect(() => {
    if (!enabled) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey)) return;
      const key = event.key.toLowerCase();
      if (key !== 'z' && key !== 'y') return;
      if (isTextEntry(event.target)) return;
      event.preventDefault();
      if (key === 'y' || event.shiftKey) redo();
      else undo();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [enabled, redo, undo]);

  return {
    undo,
    redo,
    canUndo: history.past.length > 0 || !sameValue(current, history.last),
    canRedo: history.future.length > 0,
    announcement,
  };
};
