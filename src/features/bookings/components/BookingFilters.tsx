import React, { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Button, FilterSheet, FormField, Icon, Input, Select, type FilterSheetChip } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { useDebounce, useMediaQuery } from '@/shared/hooks';
import { BOOKING_STATUS_LABEL } from '@/shared/commerce/bookingLabels';
import { DESKTOP_FILTERS_MEDIA_QUERY, RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import { BOOKING_PARAMS, BOOKING_SCOPE_PARAM, BOOKING_SCOPES, BOOKING_STATUSES, type BookingScope } from '../api/bookings.constants';
import { BookingScopeControl } from './BookingScopeControl';
import { useProfessionals } from '../api/useAgendaData';

/** Espera antes de consultar al servidor mientras se escribe. */
const SEARCH_DEBOUNCE_MS = 300;

/** Búsqueda, estado y rango de fechas de la agenda; todo vive en la dirección para poder compartir el enlace. */
interface BookingFiltersProps {
  scope: BookingScope;
  onScopeChange: (scope: BookingScope) => void;
}

export const BookingFilters: React.FC<BookingFiltersProps> = ({ scope, onScopeChange }) => {
  const { t } = useTranslation();
  const isDesktop = useMediaQuery(DESKTOP_FILTERS_MEDIA_QUERY);
  const [searchParams, setSearchParams] = useSearchParams();
  const currentQ = searchParams.get(BOOKING_PARAMS.query) ?? '';
  const currentStatus = searchParams.get(BOOKING_PARAMS.status) ?? '';
  const currentProfessional = searchParams.get(BOOKING_PARAMS.professionalId) ?? '';
  const currentFrom = searchParams.get(BOOKING_PARAMS.from) ?? '';
  const currentTo = searchParams.get(BOOKING_PARAMS.to) ?? '';
  const hasActiveFilters = Boolean(currentQ || currentStatus || currentProfessional || currentFrom || currentTo);
  const professionals = useProfessionals();

  const [draft, setDraft] = useState(currentQ);
  const debouncedDraft = useDebounce(draft, SEARCH_DEBOUNCE_MS);
  /** Último valor que esta pantalla escribió en la URL: distingue «mis cambios» de «atrás/adelante». */
  const pushedQ = useRef(currentQ);

  const updateParams = (mutate: (next: URLSearchParams) => void) => {
    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        mutate(next);
        next.delete(BOOKING_PARAMS.cursor); // al cambiar un filtro se reinicia la paginación
        return next;
      },
      { replace: true },
    );
  };

  useEffect(() => {
    if (debouncedDraft === pushedQ.current) return;
    pushedQ.current = debouncedDraft;
    updateParams((next) => {
      if (debouncedDraft) next.set(BOOKING_PARAMS.query, debouncedDraft);
      else next.delete(BOOKING_PARAMS.query);
    });
    // updateParams usa setSearchParams (estable); solo cambia el texto debounced.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedDraft]);

  /** Si la URL cambia por otra vía (atrás, limpiar), el campo se sincroniza. */
  useEffect(() => {
    if (currentQ === pushedQ.current) return;
    pushedQ.current = currentQ;
    setDraft(currentQ);
  }, [currentQ]);

  const setFilter = (key: string, value: string) =>
    updateParams((next) => {
      if (value) next.set(key, value);
      else next.delete(key);
      // Elegir fechas sale del modo «Próximas»: el rango elegido manda.
      if ((key === BOOKING_PARAMS.from || key === BOOKING_PARAMS.to) && value) {
        next.set(BOOKING_SCOPE_PARAM, BOOKING_SCOPES.all);
      }
    });

  const clearFilters = () => {
    setDraft('');
    pushedQ.current = '';
    updateParams((next) => {
      next.delete(BOOKING_PARAMS.status);
      next.delete(BOOKING_PARAMS.professionalId);
      next.delete(BOOKING_PARAMS.contactId);
      next.delete(BOOKING_PARAMS.from);
      next.delete(BOOKING_PARAMS.to);
      next.delete(BOOKING_PARAMS.query);
      next.delete(BOOKING_SCOPE_PARAM);
    });
  };

  const statusOptions = [
    { label: t('bookings.filters.allStatuses'), value: '' },
    ...BOOKING_STATUSES.map((status) => ({ label: t(BOOKING_STATUS_LABEL[status]), value: status })),
  ];
  const professionalOptions = [
    { label: t('bookings.filters.allProfessionals'), value: '' },
    ...(professionals.data ?? []).map((professional) => ({ label: professional.name, value: professional.id })),
  ];

  const searchInput = (
    <Input
      type="search"
      placeholder={t('bookings.filters.searchPlaceholder')}
      value={draft}
      onChange={(event) => setDraft(event.target.value)}
      startIcon={<Icon name="Search" size={16} />}
      aria-label={t('bookings.filters.search')}
      className="text-sm"
    />
  );
  const statusSelect = (
    <Select
      value={currentStatus}
      onChange={(event) => setFilter(BOOKING_PARAMS.status, event.target.value)}
      aria-label={t('bookings.filters.status')}
      options={statusOptions}
      className="text-sm"
    />
  );
  const professionalSelect = (
    <Select
      value={currentProfessional}
      onChange={(event) => setFilter(BOOKING_PARAMS.professionalId, event.target.value)}
      aria-label={t('bookings.filters.professional')}
      options={professionalOptions}
      className="text-sm"
    />
  );
  const fromField = (
    <FormField label={t('bookings.filters.from')} className="min-w-0">
      <Input type="date" value={currentFrom} max={currentTo || undefined} onChange={(event) => setFilter(BOOKING_PARAMS.from, event.target.value)} className="text-sm" />
    </FormField>
  );
  const toField = (
    <FormField label={t('bookings.filters.to')} className="min-w-0">
      <Input type="date" value={currentTo} min={currentFrom || undefined} onChange={(event) => setFilter(BOOKING_PARAMS.to, event.target.value)} className="text-sm" />
    </FormField>
  );

  if (!isDesktop) {
    const chips: FilterSheetChip[] = [];
    if (scope === BOOKING_SCOPES.all) {
      chips.push({ key: BOOKING_SCOPE_PARAM, label: t('bookings.scope.all'), onRemove: () => onScopeChange(BOOKING_SCOPES.upcoming) });
    }
    if (currentStatus) {
      chips.push({
        key: BOOKING_PARAMS.status,
        label: statusOptions.find((option) => option.value === currentStatus)?.label ?? currentStatus,
        onRemove: () => setFilter(BOOKING_PARAMS.status, ''),
      });
    }
    if (currentProfessional) {
      chips.push({
        key: BOOKING_PARAMS.professionalId,
        label: professionalOptions.find((option) => option.value === currentProfessional)?.label ?? currentProfessional,
        onRemove: () => setFilter(BOOKING_PARAMS.professionalId, ''),
      });
    }
    if (currentFrom) {
      chips.push({
        key: BOOKING_PARAMS.from,
        label: t('bookings.filters.fromChip', { date: currentFrom }),
        onRemove: () => setFilter(BOOKING_PARAMS.from, ''),
      });
    }
    if (currentTo) {
      chips.push({
        key: BOOKING_PARAMS.to,
        label: t('bookings.filters.toChip', { date: currentTo }),
        onRemove: () => setFilter(BOOKING_PARAMS.to, ''),
      });
    }
    return (
      <FilterSheet title={t('bookings.filters.title')} search={searchInput} chips={chips} onClear={clearFilters}>
        <BookingScopeControl scope={scope} onChange={onScopeChange} />
        {statusSelect}
        {professionalSelect}
        {fromField}
        {toField}
      </FilterSheet>
    );
  }

  return (
    <div className="space-y-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
      <div className={RESPONSIVE_GRID.filters}>
        <div className="sm:col-span-2">{searchInput}</div>
        <div>{statusSelect}</div>
        <div>{professionalSelect}</div>
        {fromField}
        {toField}
      </div>

      {hasActiveFilters && (
        <div className="flex justify-end border-t border-[var(--color-border)] pt-2">
          <Button variant="ghost" size="sm" onClick={clearFilters} className="flex items-center gap-1 text-xs">
            <Icon name="FunnelX" size={14} />
            <span>{t('bookings.filters.clear')}</span>
          </Button>
        </div>
      )}
    </div>
  );
};
