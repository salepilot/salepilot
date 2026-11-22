import React from 'react';

/* eslint-disable i18next/no-literal-string -- clases de Tailwind (tokens), nunca texto visible */

import { Icon } from './Icon';

export type TableDensity = 'comfortable' | 'compact';

const TABLE_DENSITY_CONTEXT = React.createContext<TableDensity>('comfortable');

/** Relleno de celda según la densidad pedida a `Table`; las tablas densas muestran más columnas. */
const useCellPadding = (): string => {
  const density = React.useContext(TABLE_DENSITY_CONTEXT);
  return density === 'compact' ? 'px-3 py-3' : 'px-4 py-3.5 sm:px-6 sm:py-4';
};

interface TableProps extends React.HTMLAttributes<HTMLTableElement> {
  containerClassName?: string;
  /**
   * `comfortable` (por defecto) para tablas de pocas columnas;
   * `compact` reduce el relleno horizontal para que quepan más columnas sin scroll.
   */
  density?: TableDensity;
  /** Sin marco propio: para tablas que ya viven dentro de una Card (evita la doble tarjeta). */
  bare?: boolean;
}

const FRAME = 'rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-card)] shadow-sm';

export const Table = React.forwardRef<HTMLTableElement, TableProps>(
  ({ className = '', containerClassName = '', density = 'comfortable', bare = false, children, ...props }, ref) => (
    <TABLE_DENSITY_CONTEXT.Provider value={density}>
      <div className={`w-full overflow-x-auto scroll-thin ${bare ? '' : FRAME} scrollbar-thin scrollbar-thumb-[var(--color-border)] ${containerClassName}`}>
        <table
          ref={ref}
          className={`w-full text-left text-sm text-[var(--color-text)] whitespace-nowrap md:whitespace-normal ${className}`}
          {...props}
        >
          {children}
        </table>
      </div>
    </TABLE_DENSITY_CONTEXT.Provider>
  )
);

export const TableHeader = React.forwardRef<HTMLTableSectionElement, React.HTMLAttributes<HTMLTableSectionElement>>(
  ({ className = '', children, ...props }, ref) => (
    <thead ref={ref} className={`bg-[var(--color-surface-hover)] text-xs font-semibold uppercase text-[var(--color-text)] border-b border-[var(--color-border)] ${className}`} {...props}>
      {children}
    </thead>
  )
);

export const TableBody = React.forwardRef<HTMLTableSectionElement, React.HTMLAttributes<HTMLTableSectionElement>>(
  ({ className = '', children, ...props }, ref) => (
    <tbody ref={ref} className={`divide-y divide-[var(--color-border)] bg-[var(--color-surface-card)] ${className}`} {...props}>
      {children}
    </tbody>
  )
);

export const TableRow = React.forwardRef<HTMLTableRowElement, React.HTMLAttributes<HTMLTableRowElement>>(
  ({ className = '', children, ...props }, ref) => (
    <tr
      ref={ref}
      className={`transition-colors hover:bg-[var(--color-surface-hover)] active:bg-[var(--color-surface-hover)] ${className}`}
      {...props}
    >
      {children}
    </tr>
  )
);

export const TableHead = React.forwardRef<HTMLTableCellElement, React.ThHTMLAttributes<HTMLTableCellElement>>(
  ({ className = '', children, ...props }, ref) => (
    <th
      ref={ref}
      scope="col"
      className={`${useCellPadding()} text-xs font-bold text-[var(--color-text)] tracking-wider text-left ${className}`}
      {...props}
    >
      {children}
    </th>
  )
);

export interface SortableTableHeadProps extends React.ThHTMLAttributes<HTMLTableCellElement> {
  /** Estado de la columna para `aria-sort`. */
  sort: 'ascending' | 'descending' | 'none';
  onToggle: () => void;
  align?: 'left' | 'right' | undefined;
}

/**
 * Cabecera ordenable del patrón de tablas: el `th` lleva `aria-sort` y el botón
 * alterna ascendente/descendente. El orden se aplica a lo cargado hasta que el
 * contrato exponga orden del servidor.
 */
export const SortableTableHead: React.FC<SortableTableHeadProps> = ({
  sort,
  onToggle,
  align = 'left',
  className = '',
  children,
  ...props
}) => (
  <TableHead aria-sort={sort} className={`${align === 'right' ? 'text-right' : ''} ${className}`} {...props}>
    <button
      type="button"
      onClick={onToggle}
      className={`inline-flex min-h-6 items-center gap-1 rounded text-xs font-bold uppercase tracking-wider text-[var(--color-text)] transition-colors hover:text-[var(--color-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] ${
        align === 'right' ? 'justify-end' : 'text-left'
      }`}
    >
      <span>{children}</span>
      <Icon
        aria-hidden="true"
        name={sort === 'ascending' ? 'ArrowUp' : sort === 'descending' ? 'ArrowDown' : 'ArrowUpDown'}
        size={12}
        className={sort === 'none' ? 'opacity-40' : ''}
      />
    </button>
  </TableHead>
);

export const TableCell = React.forwardRef<HTMLTableCellElement, React.TdHTMLAttributes<HTMLTableCellElement>>(
  ({ className = '', children, ...props }, ref) => (
    <td
      ref={ref}
      className={`${useCellPadding()} text-sm text-[var(--color-text)] align-middle ${className}`}
      {...props}
    >
      {children}
    </td>
  )
);

/** Celda de encabezado de fila (`<th scope="row">`): nombra la fila para lectores de pantalla. */
export const TableRowHeader = React.forwardRef<HTMLTableCellElement, React.ThHTMLAttributes<HTMLTableCellElement>>(
  ({ className = '', children, ...props }, ref) => (
    <th
      ref={ref}
      scope="row"
      className={`${useCellPadding()} text-sm font-medium text-[var(--color-text)] text-left align-middle ${className}`}
      {...props}
    >
      {children}
    </th>
  )
);
