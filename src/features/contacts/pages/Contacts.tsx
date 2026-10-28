import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useContactsList } from '../api/useContacts';
import { ContactFilters, ContactTable, ContactCard } from '../components';
import { Card, Button, Skeleton, EmptyState, ErrorState } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { ContactDetail } from './ContactDetail';
import { Users, ChevronRight, LayoutGrid, List } from 'lucide-react';
import { ContactViewModel } from '../api/mappers';

export const Contacts: React.FC = () => {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');
  const [selectedContact, setSelectedContact] = useState<ContactViewModel | null>(null);

  const filters = {
    q: searchParams.get('q') || undefined,
  };

  const {
    data,
    isLoading,
    isError,
    error,
    refetch,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useContactsList(filters);

  const allContacts = data?.pages.flatMap((p) => p.items) || [];

  if (selectedContact) {
    return (
      <div className="space-y-4">
        <Button
          variant="outline"
          size="sm"
          onClick={() => setSelectedContact(null)}
          className="text-xs"
        >
          &larr; {t('contacts.backToList')}
        </Button>
        <ContactDetail />
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-20">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[var(--color-text)] flex items-center gap-2">
            <Users className="text-primary" size={24} />
            <span>{t('contacts.managementTitle')}</span>
          </h1>
          <p className="text-sm text-[var(--color-text-muted)]">
            {t('contacts.managementSubtitle')}
          </p>
        </div>
      </div>

      {/* Filters Bar */}
      <ContactFilters />

      {/* View Toggle Bar */}
      <div className="flex justify-between items-center bg-[var(--color-surface)] p-3 rounded-2xl border border-[var(--color-border)] shadow-xs">
        <span className="text-xs text-[var(--color-text-muted)] font-medium px-2">
          {allContacts.length} {t(allContacts.length === 1 ? 'contacts.found_one' : 'contacts.found_other')}
        </span>

        <div className="flex items-center gap-1 bg-[var(--color-surface-subtle)] p-1 rounded-xl">
          <button
            onClick={() => setViewMode('table')}
            className={`p-1.5 rounded-lg text-xs font-medium transition-colors ${
              viewMode === 'table' ? 'bg-[var(--color-surface)] text-[var(--color-text)] shadow-xs' : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)]'
            }`}
            title={t('contacts.viewTable')}
            aria-label={t('contacts.viewTable')}
          >
            <List size={16} />
          </button>
          <button
            onClick={() => setViewMode('cards')}
            className={`p-1.5 rounded-lg text-xs font-medium transition-colors ${
              viewMode === 'cards' ? 'bg-[var(--color-surface)] text-[var(--color-text)] shadow-xs' : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)]'
            }`}
            title={t('contacts.viewCards')}
            aria-label={t('contacts.viewCards')}
          >
            <LayoutGrid size={16} />
          </button>
        </div>
      </div>

      {/* Content States */}
      {isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-12 w-full rounded-xl" />
          <Skeleton className="h-64 w-full rounded-2xl" />
        </div>
      ) : isError ? (
        <ErrorState
          error={error}
          title={t('contacts.loadError')}
          message={t('contacts.loadErrorDesc')}
          onRetry={() => void refetch()}
        />
      ) : allContacts.length === 0 ? (
        <EmptyState
          title={t('contacts.emptyTitle')}
          description={t('contacts.emptyDesc')}
        />
      ) : (
        <div className="space-y-4">
          {/* Mobile vs Desktop View */}
          <div className="block sm:hidden space-y-3">
            {allContacts.map((contact) => (
              <ContactCard
                key={contact.id}
                contact={contact}
                onSelect={(con) => setSelectedContact(con)}
              />
            ))}
          </div>

          <div className="hidden sm:block">
            {viewMode === 'table' ? (
              <Card className="p-0 overflow-hidden border border-[var(--color-border)] shadow-xs">
                <ContactTable
                  contacts={allContacts}
                  onSelectContact={(con) => setSelectedContact(con)}
                />
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {allContacts.map((contact) => (
                  <ContactCard
                    key={contact.id}
                    contact={contact}
                    onSelect={(con) => setSelectedContact(con)}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Cursor Pagination Button */}
          {hasNextPage && (
            <div className="flex justify-center pt-4">
              <Button
                variant="outline"
                onClick={() => void fetchNextPage()}
                isLoading={isFetchingNextPage}
                className="flex items-center gap-1 text-xs px-6"
              >
                <span>{t('contacts.loadMore')}</span>
                <ChevronRight size={14} />
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

// Export as Leads for App.tsx compatibility
export const Leads = Contacts;
