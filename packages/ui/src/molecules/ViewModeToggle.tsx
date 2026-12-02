import React, { useEffect, useState } from 'react';
import { useTranslation } from '../i18n/index';
import type { GridDensity } from '../hooks/useGridDensity';
import { Icon } from '../atoms/Icon';
import { IconButton } from './IconButton';
import type { ListViewMode } from '../responsive.constants';

export type { ListViewMode };

/** El aviso con las columnas elegidas se oculta solo, lo justo para leerlo. */
const BADGE_VISIBLE_MS = 1400;

export interface ViewModeToggleProps {
  /** Vista activa; en una rejilla sin tabla se omite. */
  mode?: ListViewMode;
  onModeChange?: (mode: ListViewMode) => void;
  /** `false` (por defecto) cuando no hay tabla o no cabe: solo queda la cuadrícula y, si el ancho lo permite, su densidad. */
  tableAvailable?: boolean;
  density: GridDensity;
  className?: string;
}

/**
 * Selector de vista de los listados: tabla o tarjetas. Con las tarjetas activas, volver a pulsar su icono
 * cambia las columnas (de 3 al máximo que admite el ancho, y de nuevo automático). Un solo icono, 44 px.
 */
export const ViewModeToggle: React.FC<ViewModeToggleProps> = ({
  mode = 'cards',
  onModeChange,
  tableAvailable = false,
  density,
  className = '',
}) => {
  const { t } = useTranslation();
  const [badgeVisible, setBadgeVisible] = useState(false);
  const cardsActive = mode === 'cards' || !tableAvailable;
  const adjustable = cardsActive && density.canAdjust;

  useEffect(() => {
    if (!badgeVisible) return undefined;
    const timer = window.setTimeout(() => setBadgeVisible(false), BADGE_VISIBLE_MS);
    return () => window.clearTimeout(timer);
  }, [badgeVisible, density.columns]);

  if (!tableAvailable && !density.canAdjust) return null;

  const cardsLabel = adjustable
    ? density.columns === null
      ? t('common.viewToggle.cardsAuto')
      : t('common.viewToggle.cardsColumns', { count: density.columns })
    : t('common.viewToggle.cards');

  return (
    <div role="group" aria-label={t('common.viewToggle.group')} className={`flex items-center gap-1 ${className}`}>
      {tableAvailable && (
        <IconButton
          variant={mode === 'table' ? 'secondary' : 'ghost'}
          aria-pressed={mode === 'table'}
          aria-label={t('common.viewToggle.table')}
          onClick={() => onModeChange?.('table')}
        >
          <Icon name="List" size={16} />
        </IconButton>
      )}
      <IconButton
        variant={cardsActive ? 'secondary' : 'ghost'}
        aria-pressed={cardsActive}
        aria-label={cardsLabel}
        className="relative"
        onClick={() => {
          if (!adjustable) {
            onModeChange?.('cards');
            return;
          }
          density.cycle();
          setBadgeVisible(true);
        }}
      >
        <Icon name="LayoutGrid" size={16} />
        {badgeVisible && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -right-2 -top-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--color-primary)] px-1.5 text-[11px] font-bold leading-none text-[var(--color-primary-contrast)] shadow-sm"
          >
            {density.columns ?? t('common.viewToggle.badgeAuto')}
          </span>
        )}
      </IconButton>
      <span role="status" className="sr-only">
        {badgeVisible ? cardsLabel : ''}
      </span>
    </div>
  );
};
