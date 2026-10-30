import React from 'react';
import { ApiError } from '@/shared/api';
import { Button, Card, ErrorState, Icon } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import type { StoreSettingsFormState } from '../hooks/useStoreSettingsForm';

interface SettingsFormPanelProps {
  state: StoreSettingsFormState;
  canEdit: boolean;
  onReload: () => void;
  children: React.ReactNode;
}

/** Contenedor de una pestaña editable: un solo estado de formulario, error de guardado y botón de guardar. */
export const SettingsFormPanel: React.FC<SettingsFormPanelProps> = ({ state, canEdit, onReload, children }) => {
  const { t } = useTranslation();
  const isConflict = state.saveError instanceof ApiError && state.saveError.code === 'version_conflict';

  return (
    <Card className="p-6">
      <form onSubmit={state.submit} noValidate className="space-y-8">
        <fieldset disabled={!canEdit} className="min-w-0">
          {children}
        </fieldset>

        {state.saveError && (
          <ErrorState
            title={isConflict ? t('storeSettings.form.conflictTitle') : t('storeSettings.form.saveError')}
            message={isConflict ? t('storeSettings.form.conflictMessage') : t('storeSettings.form.saveErrorMessage')}
            error={state.saveError}
            {...(isConflict ? { onRetry: onReload } : {})}
          />
        )}

        {state.saved && !state.saveError && (
          <p role="status" className="text-sm font-medium text-[var(--color-success-text)]">
            {t('storeSettings.form.saved')}
          </p>
        )}

        {canEdit && (
          <Button type="submit" variant="primary" isLoading={state.isSaving} disabled={!state.isDirty}>
            <Icon name="Save" size={16} />
            <span>{t('storeSettings.form.save')}</span>
          </Button>
        )}
      </form>
    </Card>
  );
};
