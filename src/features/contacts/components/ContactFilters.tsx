import React from 'react';
import { useSearchParams } from 'react-router-dom';
import { Input, Button } from '@/shared/ui';
import { Search, FilterX } from 'lucide-react';
import { useTranslation } from '@/shared/i18n';
import { CONTACT_PARAMS } from '../api/contacts.constants';

/** Solo la búsqueda de texto: el contrato de GET /contacts aún no define filtros por canal ni etiqueta. */
export const ContactFilters: React.FC = () => {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const currentQ = searchParams.get(CONTACT_PARAMS.query) ?? '';

  const setQuery = (value: string) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(CONTACT_PARAMS.query, value);
    else next.delete(CONTACT_PARAMS.query);
    setSearchParams(next);
  };

  return (
    <div className="bg-[var(--color-surface)] p-4 rounded-2xl border border-[var(--color-border)] flex flex-col sm:flex-row gap-3 sm:items-center">
      <div className="relative flex-1">
        <Input
          type="search"
          placeholder={t('contacts.filters.searchPlaceholder')}
          value={currentQ}
          onChange={(event) => setQuery(event.target.value)}
          className="w-full pl-9"
          aria-label={t('contacts.filters.searchLabel')}
        />
        <Search aria-hidden="true" size={16} className="absolute left-3 top-3.5 text-[var(--color-text-subtle)] pointer-events-none" />
      </div>

      {currentQ && (
        <Button variant="ghost" size="sm" onClick={() => setQuery('')} className="text-xs flex items-center gap-1 self-end sm:self-auto">
          <FilterX aria-hidden="true" size={14} />
          <span>{t('contacts.filters.clear')}</span>
        </Button>
      )}
    </div>
  );
};
