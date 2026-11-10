import React, { useEffect, useRef, useState } from 'react';
import { useWatch } from 'react-hook-form';
import { ApiError } from '@/shared/api';
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  DetailHeader,
  Dialog,
  ErrorState,
  FormField,
  Icon,
  TextLink,
  Textarea,
} from '@/shared/ui';
import { formatDate, useTranslation } from '@/shared/i18n';
import { panelPath } from '@/shared/navigation';
import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import type { StoreSettings } from '../api/useStoreSettings';
import { STORE_TABS } from '../api/storeSettings.constants';
import type { StoreSettingsFormState } from '../hooks/useStoreSettingsForm';
import { POLICY_DOCUMENTS, type PolicyDocumentDefinition } from '../model/policyCatalog.constants';
import { buildPolicyTemplate, hasRequiredSellerData } from '../model/policyTemplate';
import { policyPublicUrl } from '../model/policyPublicUrl';
import { POLICY_MAX_LENGTH } from '../model/storeSettingsForm';

interface PolicyDocumentEditorProps {
  document: PolicyDocumentDefinition;
  state: StoreSettingsFormState;
  settings: StoreSettings;
  canEdit: boolean;
  onReload: () => void;
}

/** Editor de un documento: texto propio, plantilla editable y estado de publicación a la vista. */
export const PolicyDocumentEditor: React.FC<PolicyDocumentEditorProps> = ({
  document,
  state,
  settings,
  canEdit,
  onReload,
}) => {
  const { t } = useTranslation();
  const { form } = state;
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [isTemplateOpen, setIsTemplateOpen] = useState(false);
  const [template, setTemplate] = useState('');
  const [templateError, setTemplateError] = useState<string | null>(null);
  const values = useWatch({ control: form.control });

  const savedContent = settings.policies[document.key];
  const content = values[document.key] ?? '';
  const isDirty = content !== savedContent;
  const isSaving = state.policy.isSavingKey(document.key);
  const saveError = state.policy.errorKey === document.key ? state.policy.error : null;
  const isConflict = saveError instanceof ApiError && saveError.code === 'version_conflict';
  const publishedCount = Object.values(settings.policies).filter((text) => text.trim() !== '').length;
  const publicUrl = settings.status === 'published' ? policyPublicUrl(settings.publicUrl, document.publicKey) : undefined;
  const hasSavedContent = savedContent.trim() !== '';

  useEffect(() => {
    headingRef.current?.focus();
  }, [document.key]);

  const openTemplate = () => {
    const values = form.getValues();
    if (!hasRequiredSellerData(values)) {
      setTemplate('');
      setTemplateError(t('storeSettings.policies.templateMissingLegal'));
      setIsTemplateOpen(true);
      return;
    }
    const text = buildPolicyTemplate(document.key, values);
    if (text === '') {
      setTemplate('');
      setTemplateError(t('storeSettings.policies.templateEmpty'));
    } else if (text.length > POLICY_MAX_LENGTH) {
      setTemplate('');
      setTemplateError(t('storeSettings.policies.templateTooLong', { max: POLICY_MAX_LENGTH }));
    } else {
      setTemplate(text);
      setTemplateError(null);
    }
    setIsTemplateOpen(true);
  };

  const insertTemplate = () => {
    if (template === '') return;
    form.setValue(document.key, template, { shouldDirty: true, shouldValidate: true });
    setIsTemplateOpen(false);
  };

  const discard = () => {
    form.resetField(document.key, { defaultValue: savedContent });
  };

  const reload = () => {
    state.policy.resetFeedback();
    onReload();
  };

  return (
    <div className="space-y-6">
      <DetailHeader
        title={t(document.labelKey)}
        headingRef={headingRef}
        headingLevel="h2"
        backFallback={`${panelPath.storeSettings()}?tab=${STORE_TABS.policies}`}
        backLabel={t('storeSettings.policies.backToList')}
        badges={
          <>
            <Badge variant={hasSavedContent ? 'success' : 'warning'}>
              {hasSavedContent ? t('storeSettings.policies.statusPublished') : t('storeSettings.policies.statusPending')}
            </Badge>
            {isDirty && <Badge variant="info">{t('storeSettings.policies.statusUnsaved')}</Badge>}
          </>
        }
        subtitle={t(document.descriptionKey)}
        actions={
          publicUrl ? (
            <TextLink href={publicUrl} external standalone trailingIcon="ExternalLink">
              {t('storeSettings.policies.viewPublic')}
            </TextLink>
          ) : undefined
        }
      />

      <div className={RESPONSIVE_GRID.splitAside}>
        <Card>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void state.policy.save(document.key);
            }}
            noValidate
            className="space-y-4"
          >
            <fieldset disabled={!canEdit} className="min-w-0 space-y-4">
              <FormField
                label={t(document.labelKey)}
                hint={t('storeSettings.policies.editorHint')}
                error={form.formState.errors[document.key]?.message}
              >
                <Textarea
                  id={document.key}
                  rows={16}
                  maxLength={POLICY_MAX_LENGTH}
                  {...form.register(document.key)}
                />
              </FormField>
              <p
                className={`text-xs ${
                  content.length > POLICY_MAX_LENGTH - 500
                    ? 'font-medium text-[var(--color-warning-text)]'
                    : 'text-[var(--color-text-muted)]'
                }`}
              >
                {t('storeSettings.policies.charCount', { used: content.length, max: POLICY_MAX_LENGTH })}
              </p>
            </fieldset>

            {saveError && (
              <ErrorState
                title={isConflict ? t('storeSettings.policies.conflictTitle') : t('storeSettings.policies.saveError')}
                message={isConflict ? t('storeSettings.policies.conflictMessage') : t('storeSettings.policies.saveErrorMessage')}
                error={saveError}
                {...(isConflict ? { onRetry: reload } : {})}
              />
            )}

            {state.policy.savedKey === document.key && !isDirty && (
              <p role="status" className="text-sm font-medium text-[var(--color-success-text)]">
                {t('storeSettings.policies.saveSuccess')}
              </p>
            )}

            <div className="flex flex-col gap-2 pt-4 sm:flex-row sm:flex-wrap sm:items-center">
              {canEdit && (
                <Button type="submit" variant="primary" isLoading={isSaving} disabled={!isDirty || state.policy.isSaving}>
                  <Icon name="Save" size={16} />
                  <span>{t('storeSettings.policies.save')}</span>
                </Button>
              )}
              {canEdit && (
                <Button type="button" variant="outline" onClick={openTemplate}>
                  <Icon name="Sparkles" size={16} />
                  <span>{t('storeSettings.policies.insertTemplate')}</span>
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
          <Card className="space-y-3">
            <h3 className="text-sm font-bold text-[var(--color-text)]">{t('storeSettings.policies.statusTitle')}</h3>
            <dl className="space-y-2 text-sm">
              <div className="flex items-start justify-between gap-3">
                <dt className="text-[var(--color-text-muted)]">{t('storeSettings.policies.policyVersion')}</dt>
                <dd className="font-medium text-[var(--color-text)]">{t('storeSettings.policies.versionValue', { version: settings.policiesVersion })}</dd>
              </div>
              <div className="flex items-start justify-between gap-3">
                <dt className="text-[var(--color-text-muted)]">{t('storeSettings.policies.lastUpdate')}</dt>
                <dd className="text-right font-medium text-[var(--color-text)]">
                  {settings.policiesUpdatedAt
                    ? formatDate(settings.policiesUpdatedAt)
                    : t('storeSettings.policies.neverPublished')}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-3">
                <dt className="text-[var(--color-text-muted)]">{t('storeSettings.policies.completion')}</dt>
                <dd className="font-medium text-[var(--color-text)]">
                  {t('storeSettings.policies.completionValue', { filled: publishedCount, total: POLICY_DOCUMENTS.length })}
                </dd>
              </div>
            </dl>
            {!publicUrl && <p className="text-xs text-[var(--color-text-muted)]">{t('storeSettings.policies.viewPublicDraft')}</p>}
          </Card>

          <Card className="space-y-2">
            <h3 className="text-sm font-bold text-[var(--color-text)]">{t('storeSettings.policies.helpTitle')}</h3>
            <p className="text-xs text-[var(--color-text-muted)]">{t('storeSettings.policies.helpBody')}</p>
          </Card>
        </aside>
      </div>

      <Dialog
        isOpen={isTemplateOpen}
        onClose={() => setIsTemplateOpen(false)}
        title={t('storeSettings.policies.templateTitle', { name: t(document.labelKey) })}
        description={t('storeSettings.policies.templateBody')}
        maxWidth="md"
      >
        {templateError ? (
          <AlertBanner variant="warning" title={t('storeSettings.policies.templateErrorTitle')} description={templateError} />
        ) : (
          <AlertBanner variant="info" title={t('storeSettings.policies.templateNoticeTitle')} description={t('storeSettings.policies.templateNotice')} />
        )}
        <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="outline" onClick={() => setIsTemplateOpen(false)}>
            <Icon name="X" size={16} />
            <span>{t('common.cancel')}</span>
          </Button>
          <Button variant="primary" onClick={insertTemplate} disabled={templateError !== null}>
            <Icon name="Sparkles" size={16} />
            <span>{t('storeSettings.policies.templateInsert')}</span>
          </Button>
        </div>
      </Dialog>
    </div>
  );
};
