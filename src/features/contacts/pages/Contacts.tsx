/* eslint-disable i18next/no-literal-string -- claves de preferencia y nombres de componente, nunca texto visible */
import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Card, Button, Skeleton, EmptyState, ErrorState, Icon, IconButton, AlertBanner, LinkButton } from '@/shared/ui';
import { RESPONSIVE_GRID, XL_MEDIA_QUERY } from '@/shared/ui/responsive.constants';
import { useTranslation } from '@/shared/i18n';
import { contactKeys } from '../api/queryKeys';
import { useContactsList } from '../api/useContacts';
import { CONTACT_PARAMS, parseContactView, type ContactView } from '../api/contacts.constants';
import { useQueryClient } from '@tanstack/react-query';
import { ExportButton, ImportButton, compactFilters } from '@/shared/dataTransfer';
import { ContactFilters, ContactTable, ContactCard, BulkTagDialog } from '../components';
import { useMediaQuery } from '@/shared/hooks';
import { useSession } from '@/shared/session';
import { can } from '@/shared/permissions';
import { panelPath } from '@/shared/navigation';

const SKELETON_ROWS = 5;

export const Contacts: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { user } = useSession();
  const isTableAvailable = useMediaQuery(XL_MEDIA_QUERY);
  /** La vista (tabla o tarjetas) vive en la dirección: compartible y sin almacenamiento. */
  const viewMode = parseContactView(searchParams.get(CONTACT_PARAMS.view));
  const setViewMode = (mode: ContactView) => {
    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        if (mode === 'table') next.delete(CONTACT_PARAMS.view);
        else next.set(CONTACT_PARAMS.view, mode);
        return next;
      },
      { replace: true },
    );
  };

  const query = searchParams.get(CONTACT_PARAMS.query) || undefined;
  const { data, isLoading, isError, error, refetch, hasNextPage, fetchNextPage, isFetchingNextPage } = useContactsList({ q: query });
  const allContacts = data?.pages.flatMap((page) => page.items) ?? [];
  const canEdit = can(user?.role, 'contacts:write');
  const canConnectChannel = can(user?.role, 'channels:write');

  /**
   * La selección se ata a la búsqueda actual: si cambia el filtro, no se actúa sobre
   * contactos que la persona ya no ve.
   */
  const filterSignature = JSON.stringify({ q: query ?? '' });
  const [selection, setSelection] = useState<{ signature: string; ids: string[] }>({
    signature: filterSignature,
    ids: [],
  });
  const selectedIds = selection.signature === filterSignature ? selection.ids : [];
  const [isBulkOpen, setIsBulkOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  /** Un solo control de privacidad para toda la lista (no un botón por celda). */
  const [showData, setShowData] = useState(false);

  const updateSelectedIds = (update: (current: string[]) => string[]) =>
    setSelection((current) => ({
      signature: filterSignature,
      ids: update(current.signature === filterSignature ? current.ids : []),
    }));

  const toggleContact = (id: string) =>
    updateSelectedIds((current) =>
      current.includes(id) ? current.filter((selectedId) => selectedId !== id) : [...current, id],
    );

  const toggleAllVisible = () =>
    updateSelectedIds((current) => {
      const allSelected = allContacts.length > 0 && allContacts.every((contact) => current.includes(contact.id));
      return allSelected
        ? current.filter((id) => !allContacts.some((contact) => contact.id === id))
        : [...new Set([...current, ...allContacts.map((contact) => contact.id)])];
    });

  const selectedContacts = allContacts.filter((contact) => selectedIds.includes(contact.id));
  const suggestions = [...new Set(allContacts.flatMap((contact) => contact.tags))].sort((a, b) => a.localeCompare(b, 'es'));
  const selectionLabel = t(selectedIds.length === 1 ? 'contacts.bulk.selected_one' : 'contacts.bulk.selected_other', {
    count: selectedIds.length,
  });

  /** Quita la búsqueda sin dejar una entrada de historial por cada intento. */
  const clearSearch = () => {
    const next = new URLSearchParams(searchParams);
    next.delete(CONTACT_PARAMS.query);
    setSearchParams(next, { replace: true });
  };

  const countLabel = t(allContacts.length === 1 ? 'contacts.showing_one' : 'contacts.showing_other', {
    count: allContacts.length,
  });

  return (
    <div className="space-y-6 pb-20">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[var(--color-text)] flex items-center gap-2 outline-none">
            <Icon name="Users" className="text-[var(--color-primary)]" size={24} />
            <span>{t('contacts.managementTitle')}</span>
          </h1>
          <p className="text-sm text-[var(--color-text-muted)]">{t('contacts.managementSubtitle')}</p>
        </div>
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
          {canEdit && (
            <LinkButton to={panelPath.contactNew()} variant="primary" size="md" className="w-full sm:w-auto text-sm">
              <Icon name="UserPlus" size={16} />
              <span>{t('contacts.create.action')}</span>
            </LinkButton>
          )}
          <ImportButton entity="contacts" onCompleted={() => void queryClient.invalidateQueries({ queryKey: contactKeys.all })} className="w-full sm:w-auto" />
          <ExportButton entity="contacts" filters={compactFilters({ q: query })} className="w-full sm:w-auto" />
        </div>
      </div>

      <ContactFilters />

      <div className="flex justify-between items-center bg-[var(--color-surface)] p-3 rounded-2xl border border-[var(--color-border)]">
        <span className="text-xs text-[var(--color-text-muted)] font-medium px-2" aria-live="polite">
          {countLabel}
        </span>

        <div className="flex items-center gap-1">
          <IconButton
            variant={showData ? 'secondary' : 'ghost'}
            aria-pressed={showData}
            aria-label={t(showData ? 'contacts.privacy.hide' : 'contacts.privacy.show')}
            title={t(showData ? 'contacts.privacy.hide' : 'contacts.privacy.show')}
            onClick={() => setShowData((current) => !current)}
          >
            <Icon name={showData ? 'EyeOff' : 'Eye'} size={16} />
          </IconButton>

          {isTableAvailable && (
            <div role="group" aria-label={t('catalog.viewMode')} className="flex items-center gap-1">
              <IconButton
                variant={viewMode === 'table' ? 'secondary' : 'ghost'}
                aria-pressed={viewMode === 'table'}
                aria-label={t('contacts.viewTable')}
                title={t('contacts.viewTable')}
                onClick={() => setViewMode('table')}
              >
                <Icon name="List" size={16} />
              </IconButton>
              <IconButton
                variant={viewMode === 'cards' ? 'secondary' : 'ghost'}
                aria-pressed={viewMode === 'cards'}
                aria-label={t('contacts.viewCards')}
                title={t('contacts.viewCards')}
                onClick={() => setViewMode('cards')}
              >
                <Icon name="LayoutGrid" size={16} />
              </IconButton>
            </div>
          )}
        </div>
      </div>

      {canEdit && selectedIds.length > 0 && (
        <div
          role="region"
          aria-label={t('contacts.bulk.barLabel')}
          className="flex flex-col gap-3 rounded-2xl border border-[var(--color-primary)]/40 bg-[var(--color-primary-light)] p-3 sm:flex-row sm:items-center sm:justify-between"
        >
          <span className="text-sm font-semibold text-[var(--color-text)]" aria-live="polite">
            {selectionLabel}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="secondary" onClick={() => setIsBulkOpen(true)} className="text-xs">
              <Icon name="Tags" size={14} />
              <span>{t('contacts.bulk.action')}</span>
            </Button>
            <Button size="sm" variant="ghost" onClick={() => updateSelectedIds(() => [])} className="text-xs">
              <Icon name="X" size={14} />
              <span>{t('contacts.bulk.clear')}</span>
            </Button>
          </div>
        </div>
      )}

      {notice && (
        <AlertBanner
          variant="success"
          title={notice}
          onDismiss={() => setNotice(null)}
          dismissLabel={t('common.close')}
        />
      )}

      {isLoading ? (
        <div role="status" aria-busy="true" className="space-y-3">
          <span className="sr-only">{t('common.loading')}</span>
          <Card className="p-3 sm:p-4 space-y-3">
            {Array.from({ length: SKELETON_ROWS }, (_, index) => (
              <Skeleton key={index} className="h-12 w-full rounded-xl" />
            ))}
          </Card>
        </div>
      ) : isError ? (
        <ErrorState error={error} title={t('contacts.loadError')} message={t('contacts.loadErrorDesc')} onRetry={() => void refetch()} />
      ) : allContacts.length === 0 ? (
        query ? (
          <EmptyState
            title={t('contacts.emptySearchTitle')}
            description={t('contacts.emptySearchDesc')}
            headingLevel="h2"
            actionLabel={t('contacts.emptySearchAction')}
            actionIcon={<Icon name="List" size={14} />}
            onAction={clearSearch}
          />
        ) : (
          <EmptyState
            title={t('contacts.emptyTitle')}
            description={t('contacts.emptyDesc')}
            headingLevel="h2"
            {...(canConnectChannel
              ? {
                  actionLabel: t('contacts.emptyAction'),
                  actionIcon: <Icon name="Plug" size={14} />,
                  onAction: () => navigate(panelPath.channels()),
                }
              : {})}
          />
        )
      ) : (
        <div className="space-y-4">
          {isTableAvailable && viewMode === 'table' ? (
            <ContactTable
              contacts={allContacts}
              selectable={canEdit}
              selectedIds={selectedIds}
              onToggle={toggleContact}
              onToggleAll={toggleAllVisible}
              showData={showData}
            />
          ) : (
            <ul className={RESPONSIVE_GRID.entity}>
              {allContacts.map((contact) => (
                <li key={contact.id}>
                  <ContactCard
                    contact={contact}
                    selectable={canEdit}
                    selected={selectedIds.includes(contact.id)}
                    onToggle={toggleContact}
                    showData={showData}
                  />
                </li>
              ))}
            </ul>
          )}

          {hasNextPage && (
            <div className="flex justify-center pt-2">
              <Button variant="outline" onClick={() => void fetchNextPage()} isLoading={isFetchingNextPage}>
                <Icon name="ChevronDown" size={16} />
                <span>{t('contacts.loadMore')}</span>
              </Button>
            </div>
          )}
        </div>
      )}

      {canEdit && (
        <BulkTagDialog
          isOpen={isBulkOpen}
          onClose={() => setIsBulkOpen(false)}
          contacts={selectedContacts}
          suggestions={suggestions}
          onDone={(message) => {
            setNotice(message);
            updateSelectedIds(() => []);
          }}
        />
      )}
    </div>
  );
};

