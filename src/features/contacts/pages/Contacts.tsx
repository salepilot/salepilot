/* eslint-disable i18next/no-literal-string */
import React, { useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Card, Button, Skeleton, EmptyState, ErrorState, Icon, IconButton } from '@/shared/ui';
import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import { useTranslation } from '@/shared/i18n';
import { contactKeys } from '../api/queryKeys';
import { useContactsList } from '../api/useContacts';
import { CONTACT_PARAMS } from '../api/contacts.constants';
import { useQueryClient } from '@tanstack/react-query';
import { ExportButton, ImportButton, compactFilters } from '@/shared/dataTransfer';
import { ContactFilters, ContactTable, ContactCard } from '../components';
import { usePersistentSelection } from '@/shared/hooks';

export const Contacts: React.FC = () => {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const [viewMode, setViewMode] = usePersistentSelection(
    'salepilot.ui.contacts.view',
    ['table', 'cards'],
    'table',
  );
  const h1Ref = useRef<HTMLHeadingElement>(null);

  const query = searchParams.get(CONTACT_PARAMS.query) || undefined;
  const { data, isLoading, isError, error, refetch, hasNextPage, fetchNextPage, isFetchingNextPage } = useContactsList({ q: query });
  const allContacts = data?.pages.flatMap((page) => page.items) ?? [];

  useEffect(() => {
    h1Ref.current?.focus({ preventScroll: true });
  }, []);

  return (
    <div className="space-y-6 pb-20">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 ref={h1Ref} tabIndex={-1} className="text-2xl font-bold text-[var(--color-text)] flex items-center gap-2 outline-none">
            <Icon name="Users" className="text-[var(--color-primary)]" size={24} />
            <span>{t('contacts.managementTitle')}</span>
          </h1>
          <p className="text-sm text-[var(--color-text-muted)]">{t('contacts.managementSubtitle')}</p>
        </div>
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
          <ImportButton entity="contacts" onCompleted={() => void queryClient.invalidateQueries({ queryKey: contactKeys.all })} className="w-full sm:w-auto" />
          <ExportButton entity="contacts" filters={compactFilters({ q: query })} className="w-full sm:w-auto" />
        </div>
      </div>

      <ContactFilters />

      <div className="flex justify-between items-center bg-[var(--color-surface)] p-3 rounded-2xl border border-[var(--color-border)]">
        <span className="text-xs text-[var(--color-text-muted)] font-medium px-2" aria-live="polite">
          {allContacts.length} {t(allContacts.length === 1 ? 'contacts.found_one' : 'contacts.found_other')}
        </span>

        <div role="group" aria-label={t('catalog.viewMode')} className="hidden items-center gap-1 md:flex">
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
      </div>

      {isLoading ? (
        <div role="status" aria-busy="true" className="space-y-4">
          <span className="sr-only">{t('common.loading')}</span>
          <Skeleton className="h-12 w-full rounded-xl" />
          <Skeleton className="h-64 w-full rounded-2xl" />
        </div>
      ) : isError ? (
        <ErrorState error={error} title={t('contacts.loadError')} message={t('contacts.loadErrorDesc')} onRetry={() => void refetch()} />
      ) : allContacts.length === 0 ? (
        <EmptyState
          title={query ? t('contacts.emptySearchTitle') : t('contacts.emptyTitle')}
          description={query ? t('contacts.emptySearchDesc') : t('contacts.emptyDesc')}
        />
      ) : (
        <div className="space-y-4">
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 md:hidden">
            {allContacts.map((contact) => (
              <li key={contact.id}>
                <ContactCard contact={contact} />
              </li>
            ))}
          </ul>

          <div className="hidden md:block">
            {viewMode === 'table' ? (
              <Card className="p-0 overflow-x-auto">
                <ContactTable contacts={allContacts} />
              </Card>
            ) : (
              <ul className={RESPONSIVE_GRID.entity}>
                {allContacts.map((contact) => (
                  <li key={contact.id}>
                    <ContactCard contact={contact} />
                  </li>
                ))}
              </ul>
            )}
          </div>

          {hasNextPage && (
            <div className="flex justify-center pt-2">
              <Button variant="outline" onClick={() => void fetchNextPage()} isLoading={isFetchingNextPage}>
                {t('contacts.loadMore')}
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
