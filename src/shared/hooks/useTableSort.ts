import { useCallback, useState } from 'react';
import { LOCALE } from '@/shared/i18n/format.constants';

export type SortDirection = 'asc' | 'desc';

export interface TableSort {
  key: string;
  direction: SortDirection;
}

/** Valores que una columna puede devolver para ordenar. */
export type SortValue = string | number | Date | null | undefined;

const compareValues = (left: SortValue, right: SortValue): number => {
  if (left == null && right == null) return 0;
  if (left == null) return 1;
  if (right == null) return -1;
  if (left instanceof Date && right instanceof Date) return left.getTime() - right.getTime();
  if (typeof left === 'number' && typeof right === 'number') return left - right;
  return String(left).localeCompare(String(right), LOCALE, { numeric: true, sensitivity: 'base' });
};

/**
 * Patrón único de orden por columna para las tablas del panel.
 *
 * - Sin orden inicial (`null`): se respeta el orden que entrega el servidor.
 * - El primer clic ordena ascendente; el segundo, descendente.
 * - Devuelve `ariaSort` para el `SortableTableHead` y `sortRows` para ordenar lo cargado.
 *   Cuando el contrato exponga orden del servidor, `sortRows` se sustituye por el parámetro de la API.
 */
export const useTableSort = (initialSort: TableSort | null = null) => {
  const [sort, setSort] = useState<TableSort | null>(initialSort);

  const toggleSort = useCallback((key: string) => {
    setSort((current) => {
      if (!current || current.key !== key) return { key, direction: 'asc' };
      return { key, direction: current.direction === 'asc' ? 'desc' : 'asc' };
    });
  }, []);

  const ariaSort = useCallback(
    (key: string): 'ascending' | 'descending' | 'none' => {
      if (!sort || sort.key !== key) return 'none';
      return sort.direction === 'asc' ? 'ascending' : 'descending';
    },
    [sort],
  );

  const sortRows = useCallback(
    <T,>(rows: T[], getters: Record<string, (row: T) => SortValue>): T[] => {
      if (!sort) return rows;
      const getter = getters[sort.key];
      if (!getter) return rows;
      const factor = sort.direction === 'asc' ? 1 : -1;
      return [...rows].sort((left, right) => factor * compareValues(getter(left), getter(right)));
    },
    [sort],
  );

  return { sort, toggleSort, ariaSort, sortRows };
};
