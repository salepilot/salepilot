import React, { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Input, Button, Icon } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { useDebounce } from '@/shared/hooks';
import { CONTACT_PARAMS, SEARCH_DEBOUNCE_MS } from '../api/contacts.constants';

/** Solo la búsqueda de texto: el contrato de GET /contacts aún no define filtros por canal ni etiqueta. */
export const ContactFilters: React.FC = () => {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const currentQ = searchParams.get(CONTACT_PARAMS.query) ?? '';
  const [draft, setDraft] = useState(currentQ);
  const debouncedDraft = useDebounce(draft, SEARCH_DEBOUNCE_MS);
  /** Último valor que esta pantalla escribió en la URL: distingue «mis cambios» de «atrás/adelante». */
  const pushedQ = useRef(currentQ);

  /** Escribe en la URL sin apilar una entrada de historial por tecla. */
  const applyQuery = (value: string) => {
    pushedQ.current = value;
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

  useEffect(() => {
    if (debouncedDraft === pushedQ.current) return;
    pushedQ.current = debouncedDraft;
    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        if (debouncedDraft) next.set(CONTACT_PARAMS.query, debouncedDraft);
        else next.delete(CONTACT_PARAMS.query);
        return next;
      },
      { replace: true },
    );
  }, [debouncedDraft, setSearchParams]);

  /** Si la URL cambia por otra vía (atrás, enlace externo, limpiar), el campo se sincroniza. */
  useEffect(() => {
    if (currentQ === pushedQ.current) return;
    pushedQ.current = currentQ;
    setDraft(currentQ);
  }, [currentQ]);

  const clear = () => {
    setDraft('');
    if (currentQ) applyQuery('');
    else pushedQ.current = '';
  };

  return (
    <div className="bg-[var(--color-surface)] p-4 rounded-2xl border border-[var(--color-border)] flex flex-col sm:flex-row gap-3 sm:items-center">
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
