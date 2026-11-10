import React from 'react';
import { useSearchParams } from 'react-router-dom';
import { useWatch } from 'react-hook-form';
import { Badge, Card, Icon, IconButton, SectionHeader, TextLink } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import type { StoreSettings } from '../api/useStoreSettings';
import { STORE_POLICY_PARAM, STORE_TAB_PARAM, STORE_TABS } from '../api/storeSettings.constants';
import type { StoreSettingsFormState } from '../hooks/useStoreSettingsForm';
import {
  POLICY_DOCUMENTS,
  POLICY_LINKS_ID,
  type PolicyDocumentDefinition,
  type PolicyRowId,
} from '../model/policyCatalog.constants';
import { policyPublicUrl } from '../model/policyPublicUrl';
import { PolicyDocumentEditor } from './PolicyDocumentEditor';
import { PolicyLinksEditor } from './PolicyLinksEditor';
import { PolicyHistorySection } from './PolicyHistorySection';

const LINK_FIELDS = ['pqrChannelUrl', 'termsUrl', 'privacyUrl'] as const;

type RowStatus = 'published' | 'pending' | 'unsaved';

interface PoliciesSectionProps {
  state: StoreSettingsFormState;
  settings: StoreSettings;
  canEdit: boolean;
  onReload: () => void;
}

const rowStatus = (value: string, savedValue: string): RowStatus => {
  if (value !== savedValue) return 'unsaved';
  return value.trim() === '' ? 'pending' : 'published';
};

const STATUS_BADGE = {
  published: { variant: 'success', key: 'storeSettings.policies.statusPublished' },
  pending: { variant: 'warning', key: 'storeSettings.policies.statusPending' },
  unsaved: { variant: 'info', key: 'storeSettings.policies.statusUnsaved' },
} as const;

interface PolicyRowProps {
  document: PolicyDocumentDefinition;
  status: RowStatus;
  publicHref?: string;
  onOpen: () => void;
}

const PolicyRow: React.FC<PolicyRowProps> = ({ document, status, publicHref, onOpen }) => {
  const { t } = useTranslation();
  const badge = STATUS_BADGE[status];

  return (
    <li className="flex flex-col gap-3 border-b border-[var(--color-border-subtle)] py-3 last:border-b-0 sm:flex-row sm:items-center">
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--color-surface-subtle)] text-[var(--color-primary)]">
          <Icon name={document.icon} size={18} />
        </span>
        <button
          type="button"
          onClick={onOpen}
          className="min-w-0 flex-1 rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
        >
          <span className="block text-sm font-bold text-[var(--color-text)]">{t(document.labelKey)}</span>
          <span className="mt-0.5 block text-xs text-[var(--color-text-muted)]">{t(document.descriptionKey)}</span>
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-2 pl-12 sm:shrink-0 sm:justify-end sm:pl-0">
        <Badge variant={badge.variant}>{t(badge.key)}</Badge>
        {publicHref && (
          <TextLink href={publicHref} external standalone className="text-xs">
            {t('storeSettings.policies.viewShort')}
          </TextLink>
        )}
        <IconButton
          aria-label={t('storeSettings.policies.editNamed', { name: t(document.labelKey) })}
          variant="outline"
          onClick={onOpen}
        >
          <Icon name="Pencil" size={16} />
        </IconButton>
      </div>
    </li>
  );
};

/** Patrón Shopify «Ajustes → Políticas»: índice de documentos escritos y editor por documento. */
export const PoliciesSection: React.FC<PoliciesSectionProps> = ({ state, settings, canEdit, onReload }) => {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const values = useWatch({ control: state.form.control });
  const selected = searchParams.get(STORE_POLICY_PARAM);

  const open = (id: PolicyRowId) => {
    state.policy.resetFeedback();
    setSearchParams((previous) => {
      const next = new URLSearchParams(previous);
      next.set(STORE_TAB_PARAM, STORE_TABS.policies);
      next.set(STORE_POLICY_PARAM, id);
      return next;
    });
  };

  if (selected === POLICY_LINKS_ID) {
    return <PolicyLinksEditor state={state} settings={settings} canEdit={canEdit} onReload={onReload} />;
  }

  const selectedDocument = POLICY_DOCUMENTS.find((document) => document.key === selected);
  if (selectedDocument) {
    return (
      <PolicyDocumentEditor
        key={selectedDocument.key}
        document={selectedDocument}
        state={state}
        settings={settings}
        canEdit={canEdit}
        onReload={onReload}
      />
    );
  }

  // Una clave desconocida en la URL no rompe la pestaña: se muestra el índice.
  const filled = POLICY_DOCUMENTS.filter((document) => (values[document.key] ?? '').trim() !== '').length;
  const configuredLinks = LINK_FIELDS.filter((field) => (values[field] ?? '').trim() !== '').length;

  return (
    <div className="space-y-6">
      <Card>
        <SectionHeader
          title={t('storeSettings.policies.indexTitle')}
          description={t('storeSettings.policies.indexDescription')}
          actions={
            <Badge variant={filled === POLICY_DOCUMENTS.length ? 'success' : 'warning'}>
              {t('storeSettings.policies.completionValue', { filled, total: POLICY_DOCUMENTS.length })}
            </Badge>
          }
        />
        <ul className="mt-2">
          {POLICY_DOCUMENTS.map((document) => {
            const value = values[document.key] ?? '';
            const publicHref =
              settings.status === 'published' ? policyPublicUrl(settings.publicUrl, document.publicKey) : undefined;
            return (
              <PolicyRow
                key={document.key}
                document={document}
                status={rowStatus(value, settings.policies[document.key])}
                {...(publicHref ? { publicHref } : {})}
                onOpen={() => open(document.key)}
              />
            );
          })}
        </ul>
      </Card>

      <Card>
        <SectionHeader
          title={t('storeSettings.policies.linksTitle')}
          description={t('storeSettings.policies.linksDescription')}
          actions={
            <Badge variant={configuredLinks === LINK_FIELDS.length ? 'success' : 'neutral'}>
              {t('storeSettings.policies.linksCount', { configured: configuredLinks, total: LINK_FIELDS.length })}
            </Badge>
          }
        />
        <ul className="mt-2">
          <li className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center">
            <div className="flex min-w-0 flex-1 items-start gap-3">
              <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--color-surface-subtle)] text-[var(--color-primary)]">
                <Icon name="Link2" size={18} />
              </span>
              <button
                type="button"
                onClick={() => open(POLICY_LINKS_ID)}
                className="min-w-0 flex-1 rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
              >
                <span className="block text-sm font-bold text-[var(--color-text)]">
                  {t('storeSettings.policies.linksEntryTitle')}
                </span>
                <span className="mt-0.5 block text-xs text-[var(--color-text-muted)]">
                  {t('storeSettings.policies.linksEntryDescription')}
                </span>
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2 pl-12 sm:shrink-0 sm:pl-0">
              <Badge variant="neutral">{t('storeSettings.policies.linksOptional')}</Badge>
              <IconButton
                aria-label={t('storeSettings.policies.editNamed', { name: t('storeSettings.policies.linksTitle') })}
                variant="outline"
                onClick={() => open(POLICY_LINKS_ID)}
              >
                <Icon name="Pencil" size={16} />
              </IconButton>
            </div>
          </li>
        </ul>
      </Card>

      <Card>
        <PolicyHistorySection currentVersion={settings.version} canEdit={canEdit} />
      </Card>
    </div>
  );
};
