import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { Button } from '@/shared/ui';

interface UnsavedChangesGuardProps {
  isDirty: boolean;
  onDiscard: () => void;
  onSave?: () => void;
  isSaving?: boolean;
}

export const UnsavedChangesGuard: React.FC<UnsavedChangesGuardProps> = ({
  isDirty,
  onDiscard,
  onSave,
  isSaving = false,
}) => {
  if (!isDirty) return null;

  return (
    <div
      role="region"
      aria-label="Aviso de cambios sin guardar"
      className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-8 z-40 bg-amber-50 dark:bg-amber-950 border border-amber-300 dark:border-amber-800 p-4 rounded-2xl shadow-xl flex flex-col sm:flex-row items-center justify-between gap-3 max-w-lg"
    >
      <div className="flex items-center gap-3 text-amber-900 dark:text-amber-200 text-sm">
        <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" aria-hidden="true" />
        <span className="font-medium">Tienes modificaciones sin guardar en esta sección.</span>
      </div>
      <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto justify-end">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onDiscard}
          className="text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-800 hover:bg-amber-100 dark:hover:bg-amber-900/40 text-xs"
        >
          Descartar
        </Button>
        {onSave && (
          <Button
            type="button"
            variant="primary"
            size="sm"
            isLoading={isSaving}
            onClick={onSave}
            className="text-xs"
          >
            Guardar
          </Button>
        )}
      </div>
    </div>
  );
};
