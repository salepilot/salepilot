import React from 'react';
import { useSearchParams } from 'react-router-dom';
import { Input, Button, Icon } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { useSearchDraft } from '@/shared/hooks';
import { CONTACT_PARAMS } from '../api/contacts.constants';

/** Solo la búsqueda de texto: el contrato de GET /contacts aún no define filtros por canal ni etiqueta. */
export const ContactFilters: React.FC = () => {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const currentQ = searchParams.get(CONTACT_PARAMS.query) ?? '';
  /** Escribe en la URL sin apilar una entrada de historial por tecla. */
  const applyQuery = (value: string) => {
    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        if (value) next.set(CONTACT_PARAMS.query, value);
        else next.delete(CONTACT_PARAMS.query);
        return next;
      },
      { replace: true },
    );
  };
  const { draft, setDraft, clear } = useSearchDraft(currentQ, applyQuery);

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
      <div className="flex-1">
        <Input
          type="search"
          placeholder={t('contacts.filters.searchPlaceholder')}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          startIcon={<Icon name="Search" size={16} />}
          aria-label={t('contacts.filters.searchLabel')}
        />
      </div>

      {draft && (
        <Button variant="ghost" size="sm" onClick={clear} className="text-xs flex items-center gap-1 self-end sm:self-auto">
          <Icon name="FunnelX" size={14} />
          <span>{t('contacts.filters.clear')}</span>
        </Button>
      )}
    </div>
  );
};
