import React, { useState } from 'react';
import { useTranslation } from '@/shared/i18n';
import { Button } from '../atoms/Button';
import { Icon } from '../atoms/Icon';
import { Chip } from '../molecules/Chip';
import { IconButton } from '../molecules/IconButton';
import { Sheet } from './Sheet';
import { CountBadge } from '../atoms/CountBadge';
import { FILTER_SHEET_BADGE, FILTER_SHEET_DISPLAY_NAME } from './filterSheet.styles';

/** Filtro activo que se muestra como chip quitable. */
export interface FilterSheetChip {
  key: string;
  label: string;
  onRemove: () => void;
}

export interface FilterSheetProps {
  /** Título de la hoja y nombre accesible del botón (p. ej. «Filtros de conversaciones»). */
  title: string;
  /** Campo de búsqueda: queda siempre visible, a la izquierda del botón. */
  search: React.ReactNode;
  /** Filtros activos: dan la insignia del botón y los chips bajo la búsqueda (el texto buscado y el orden no cuentan). */
  chips: FilterSheetChip[];
  /** Limpia todos los filtros; el botón solo aparece si hay filtros activos. */
  onClear: () => void;
  /** Controles de filtro: se aplican al instante, la hoja solo se cierra con el botón del pie. */
  children: React.ReactNode;
}

/**
 * Barra de filtros de un listado por debajo de `lg`: búsqueda siempre visible, botón de solo icono con
 * insignia que abre una hoja inferior con los filtros, y chips quitables para los activos.
 * Desde `lg` cada listado muestra su tarjeta completa (una sola vista montada con `useMediaQuery`).
 */
export const FilterSheet: React.FC<FilterSheetProps> = ({ title, search, chips, onClear, children }) => {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const close = () => setIsOpen(false);
  const activeCount = chips.length;

  return (
    <section aria-label={title} className="space-y-3">
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">{search}</div>
        <span className="relative inline-flex shrink-0">
          <IconButton
            aria-label={activeCount > 0 ? t('ui.filterSheet.triggerActive', { label: title, count: activeCount }) : title}
            variant="outline"
            aria-haspopup="dialog"
            onClick={() => setIsOpen(true)}
          >
            <Icon name="SlidersHorizontal" size={18} />
          </IconButton>
          {activeCount > 0 && (
            <CountBadge count={activeCount} max={99} className={FILTER_SHEET_BADGE} />
          )}
        </span>
      </div>

      {activeCount > 0 && (
        <ul aria-label={t('ui.filterSheet.active')} className="flex flex-wrap gap-2">
          {chips.map((chip) => (
            <li key={chip.key}>
              <Chip icon="X" aria-label={t('ui.filterSheet.remove', { label: chip.label })} onClick={chip.onRemove}>
                {chip.label}
              </Chip>
            </li>
          ))}
        </ul>
      )}

      <Sheet
        isOpen={isOpen}
        onClose={close}
        title={title}
        footer={
          <div className="flex flex-col gap-2 border-t border-[var(--color-border-subtle)] p-4">
            <Button fullWidth onClick={close}><Icon name="Check" size="sm" />
              {t('ui.filterSheet.apply')}
            </Button>
            {activeCount > 0 && (
              <Button variant="ghost" fullWidth onClick={onClear}>
                <Icon name="FunnelX" size={16} />
                <span>{t('ui.filterSheet.clear')}</span>
              </Button>
            )}
          </div>
        }
      >
        <div className="flex flex-col gap-5">{children}</div>
      </Sheet>
    </section>
  );
};

FilterSheet.displayName = FILTER_SHEET_DISPLAY_NAME;
