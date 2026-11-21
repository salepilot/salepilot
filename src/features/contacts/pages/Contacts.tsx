import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useRBAC } from '@/shared/entitlements';
import { Card, Button, Skeleton, EmptyState, ErrorState, Icon, IconButton, AlertBanner, LinkButton, ListToolbar, ViewModeToggle, PageHeader } from '@/shared/ui';
import { RESPONSIVE_GRID, XL_MEDIA_QUERY } from '@/shared/ui/responsive.constants';
import { useTranslation } from '@/shared/i18n';
import { contactKeys } from '../api/queryKeys';
import { useContactsList } from '../api/useContacts';
import { CONTACT_PARAMS, type ContactView } from '../api/contacts.constants';
import { useQueryClient } from '@tanstack/react-query';
import { ExportButton, ImportButton, compactFilters } from '@/shared/dataTransfer';
import { ContactFilters, ContactTable, ContactCard, BulkTagDialog } from '../components';
import { useGridDensity, useListViewMode, useMediaQuery } from '@/shared/hooks';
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
  const density = useGridDensity('contacts');
  /** La vista (tabla o tarjetas): la dirección manda (enlace compartido) y la última elegida se recuerda. */
  const [viewMode, rememberViewMode] = useListViewMode('contacts', searchParams.get(CONTACT_PARAMS.view));
  const setViewMode = (mode: ContactView) => {
    rememberViewMode(mode);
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
  const { data, isLoading, isPlaceholderData, isError, error, refetch, hasNextPage, fetchNextPage, isFetchingNextPage } = useContactsList({ q: query });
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
  const canSeeFullPii = useRBAC().checkPermission('see_full_pii').allowed;
  const revealData = canSeeFullPii && showData;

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
    // eslint-disable-next-line i18next/no-literal-string -- código de idioma para ordenar, no texto visible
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
      <PageHeader
        title={t('contacts.managementTitle')}
        description={t('contacts.managementSubtitle')}
        actions={
          <>
            {canEdit && (
              <LinkButton to={panelPath.contactNew()} variant="primary" size="md" className="w-full sm:w-auto text-sm">
                <Icon name="UserPlus" size={16} />
                <span>{t('contacts.create.action')}</span>
              </LinkButton>
            )}
            <ImportButton entity="contacts" onCompleted={() => void queryClient.invalidateQueries({ queryKey: contactKeys.all })} className="w-full sm:w-auto" />
            <ExportButton entity="contacts" filters={compactFilters({ q: query })} className="w-full sm:w-auto" />
          </>
        }
      />

      <ContactFilters />

      <ListToolbar isLoading={isLoading} summary={countLabel}>
        {canSeeFullPii && (
          <IconButton
            variant={showData ? 'secondary' : 'ghost'}
            aria-pressed={showData}
            aria-label={t(showData ? 'contacts.privacy.hide' : 'contacts.privacy.show')}
            title={t(showData ? 'contacts.privacy.hide' : 'contacts.privacy.show')}
            onClick={() => setShowData((current) => !current)}
          >
            <Icon name={showData ? 'EyeOff' : 'Eye'} size={16} />
          </IconButton>
        )}

        <ViewModeToggle
          mode={viewMode}
          onModeChange={setViewMode}
          tableAvailable={isTableAvailable}
          density={density}
        />
      </ListToolbar>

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
        <div key="contacts-loading" role="status" aria-busy="true">
          <span className="sr-only">{t('common.loading')}</span>
          {isTableAvailable && viewMode === 'table' ? (
            <Card className="p-3 sm:p-4 space-y-3">
              {Array.from({ length: SKELETON_ROWS }, (_, index) => (
                <Skeleton key={index} className="h-12 w-full rounded-xl" />
              ))}
            </Card>
          ) : (
            <div className={density.gridClass(RESPONSIVE_GRID.entity)}>
              {Array.from({ length: SKELETON_ROWS }, (_, index) => (
                <Skeleton key={index} className="h-36 w-full rounded-2xl" />
              ))}
            </div>
          )}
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
        <div key="contacts-list" aria-busy={isPlaceholderData} className={`space-y-4 transition-opacity ${isPlaceholderData ? 'opacity-60' : ''}`}>
          {isTableAvailable && viewMode === 'table' ? (
            <ContactTable
              contacts={allContacts}
              selectable={canEdit}
              selectedIds={selectedIds}
              onToggle={toggleContact}
              onToggleAll={toggleAllVisible}
              showData={revealData}
            />
          ) : (
            <ul className={density.gridClass(RESPONSIVE_GRID.entity)}>
              {allContacts.map((contact) => (
                <li key={contact.id}>
                  <ContactCard
                    contact={contact}
                    selectable={canEdit}
                    selected={selectedIds.includes(contact.id)}
                    onToggle={toggleContact}
                    showData={revealData}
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

