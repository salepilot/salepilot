import { useMediaQuery } from './useMediaQuery';
import { usePersistentSelection } from './usePersistentSelection';
import {
  DESKTOP_NAV_MEDIA_QUERY,
  GRID_COLUMNS_MAX,
  GRID_COLUMNS_MIN,
  GRID_COLUMNS_OPTIONS,
  GRID_COLUMNS_BY_CHOICE,
  type ListId,
  WIDE_DESKTOP_MEDIA_QUERY,
  XL_MEDIA_QUERY,
  type GridColumns,
} from '../ui/responsive.constants';

/** Preferencia de interfaz por listado; solo guarda un número o `auto`. */
const gridColumnsStorageKey = (listId: ListId) => `salepilot.ui.gridColumns.${listId}`;
const AUTO = 'auto';
const STORED_CHOICES = [AUTO, ...GRID_COLUMNS_OPTIONS.map(String)] as const;

export interface GridDensity {
  /** Columnas elegidas, recortadas al máximo del ancho actual; `null` = receta automática del listado. */
  columns: number | null;
  /** Máximo de columnas que admite el ancho actual: 3 hasta `md`, 4 en `lg`, 5 en `xl` y 6 en `2xl`. */
  max: number;
  /** Hay más de una opción (desde `lg`). */
  canAdjust: boolean;
  /** Pasa a la siguiente densidad: 3 … máximo y de nuevo automático. */
  cycle: () => void;
  /** Clases de la rejilla: la elegida o, en automático, la receta del listado. */
  gridClass: (automaticRecipe: string) => string;
}

const parseColumns = (value: string): GridColumns | null =>
  GRID_COLUMNS_OPTIONS.find((option) => String(option) === value) ?? null;

/**
 * `limit` baja el máximo de columnas cuando la rejilla comparte la fila con otra columna (p. ej. los filtros
 * laterales de la tienda) y las tarjetas quedarían demasiado estrechas.
 */
export const useGridDensity = (listId: ListId, limit: number = GRID_COLUMNS_MAX): GridDensity => {
  const [stored, setStored] = usePersistentSelection(gridColumnsStorageKey(listId), STORED_CHOICES, AUTO);
  const isLg = useMediaQuery(DESKTOP_NAV_MEDIA_QUERY);
  const isXl = useMediaQuery(XL_MEDIA_QUERY);
  const is2xl = useMediaQuery(WIDE_DESKTOP_MEDIA_QUERY);
  const max = Math.max(GRID_COLUMNS_MIN, Math.min(limit, is2xl ? 6 : isXl ? 5 : isLg ? 4 : GRID_COLUMNS_MIN));
  const chosen = parseColumns(stored);
  const columns = chosen === null ? null : Math.min(chosen, max);

  const cycle = () => {
    const next = columns === null ? GRID_COLUMNS_MIN : columns + 1;
    setStored(next > max ? AUTO : String(next));
  };

  return {
    columns,
    max,
    canAdjust: max > GRID_COLUMNS_MIN,
    cycle,
    gridClass: (automaticRecipe) => {
      const capped = GRID_COLUMNS_OPTIONS.find((option) => option === Math.min(chosen ?? 0, Math.max(limit, GRID_COLUMNS_MIN)));
      return chosen === null || capped === undefined ? automaticRecipe : GRID_COLUMNS_BY_CHOICE[capped];
    },
  };
};
