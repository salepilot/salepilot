import React, { useEffect, useRef } from 'react';
import { useWatch } from 'react-hook-form';
import { ApiError } from '@/shared/api';
import { Badge, Button, Card, DetailHeader, ErrorState, Icon } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { panelPath } from '@/shared/navigation';
import type { StoreSettings } from '../api/useStoreSettings';
import { STORE_TABS } from '../api/storeSettings.constants';
import type { StoreSettingsFormState } from '../hooks/useStoreSettingsForm';
import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import { StoreTextField } from './StoreTextField';

const LINK_FIELDS = ['pqrChannelUrl', 'termsUrl', 'privacyUrl'] as const;

interface PolicyLinksEditorProps {
  state: StoreSettingsFormState;
  settings: StoreSettings;
  canEdit: boolean;
  onReload: () => void;
}

/** Enlaces externos que complementan los documentos (PQR, términos y privacidad). */
export const PolicyLinksEditor: React.FC<PolicyLinksEditorProps> = ({ state, settings, canEdit, onReload }) => {
  const { t } = useTranslation();
  const { form } = state;
  const headingRef = useRef<HTMLHeadingElement>(null);
  const values = useWatch({ control: form.control });

  const isDirty = LINK_FIELDS.some((field) => (values[field] ?? '') !== settings[field]);
  const configured = LINK_FIELDS.filter((field) => (values[field] ?? '').trim() !== '').length;
  const isSaving = state.policy.isSavingLinks;
  const saveError = state.policy.linksError;
  const isConflict = saveError instanceof ApiError && saveError.code === 'version_conflict';

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  const discard = () => {
    LINK_FIELDS.forEach((field) => form.resetField(field, { defaultValue: settings[field] }));
  };

  const reload = () => {
    state.policy.resetFeedback();
    onReload();
  };

  return (
    <div className="space-y-6">
      <DetailHeader
        title={t('storeSettings.policies.linksTitle')}
        headingRef={headingRef}
        headingLevel="h2"
        backFallback={`${panelPath.storeSettings()}?tab=${STORE_TABS.policies}`}
        backLabel={t('storeSettings.policies.backToList')}
        badges={
          <>
            <Badge variant={configured === LINK_FIELDS.length ? 'success' : 'neutral'}>
              {t('storeSettings.policies.linksCount', { configured, total: LINK_FIELDS.length })}
            </Badge>
            {isDirty && <Badge variant="info">{t('storeSettings.policies.statusUnsaved')}</Badge>}
          </>
        }
        subtitle={t('storeSettings.policies.linksDescription')}
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <Card>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void state.policy.saveLinks();
            }}
            noValidate
            className="space-y-4"
          >
            <fieldset disabled={!canEdit} className={`${RESPONSIVE_GRID.form} min-w-0`}>
              <StoreTextField form={form} name="pqrChannelUrl" label="storeSettings.form.pqrUrl" placeholder="storeSettings.form.urlPlaceholder" required={false} />
              <StoreTextField form={form} name="termsUrl" label="storeSettings.form.termsUrl" placeholder="storeSettings.form.urlPlaceholder" required={false} />
              <StoreTextField form={form} name="privacyUrl" label="storeSettings.form.privacyUrl" placeholder="storeSettings.form.urlPlaceholder" required={false} />
            </fieldset>

            {saveError && (
              <ErrorState
                title={isConflict ? t('storeSettings.policies.conflictTitle') : t('storeSettings.policies.saveError')}
                message={isConflict ? t('storeSettings.policies.conflictMessage') : t('storeSettings.policies.saveErrorMessage')}
                error={saveError}
                {...(isConflict ? { onRetry: reload } : {})}
              />
            )}

            {state.policy.linksSaved && !isDirty && (
              <p role="status" className="text-sm font-medium text-[var(--color-success-text)]">
                {t('storeSettings.policies.linksSaved')}
              </p>
            )}

            <div className="flex flex-col gap-2 border-t border-[var(--color-border-subtle)] pt-4 sm:flex-row sm:flex-wrap sm:items-center">
              {canEdit && (
                <Button type="submit" variant="primary" isLoading={isSaving} disabled={!isDirty || state.policy.isSaving}>
                  <Icon name="Save" size={16} />
                  <span>{t('storeSettings.policies.saveLinks')}</span>
                </Button>
              )}
              {canEdit && isDirty && (
                <Button type="button" variant="ghost" onClick={discard} disabled={isSaving}>
                  <Icon name="Undo2" size={16} />
                  <span>{t('storeSettings.policies.discard')}</span>
                </Button>
              )}
            </div>
          </form>
        </Card>

        <aside className="space-y-4">
          <Card className="space-y-2">
            <h3 className="text-sm font-bold text-[var(--color-text)]">{t('storeSettings.policies.linksHelpTitle')}</h3>
            <p className="text-xs text-[var(--color-text-muted)]">{t('storeSettings.policies.linksHelpBody')}</p>
          </Card>
        </aside>
      </div>
    </div>
  );
};
