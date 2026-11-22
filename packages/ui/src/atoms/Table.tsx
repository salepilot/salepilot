import React from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';

/**
 * Patrón único de tablas del panel y del Control Plane: densidad (`compact` cuando hay muchas columnas), cabeceras
 * ordenables con `aria-sort` y destino táctil de 44 px, y la celda principal como `th scope="row"`. No se envuelve en
 * otro contenedor con scroll: el marco ya lo trae.
 */
export type TableDensity = 'comfortable' | 'compact';

const TABLE_DENSITY_CONTEXT = React.createContext<TableDensity>('comfortable');

/** Relleno de celda según la densidad pedida a `Table`; las tablas densas muestran más columnas. */
const useCellPadding = (): string => {
  const density = React.useContext(TABLE_DENSITY_CONTEXT);
  return density === 'compact' ? 'px-3 py-3' : 'px-4 py-3.5 sm:px-6 sm:py-4';
};

export interface TableProps extends React.HTMLAttributes<HTMLTableElement> {
  containerClassName?: string | undefined;
  /** `comfortable` (por defecto) para pocas columnas; `compact` reduce el relleno para que quepan más sin scroll. */
  density?: TableDensity | undefined;
  /** Sin marco propio: para tablas que ya viven dentro de una tarjeta (evita la doble tarjeta). */
  bare?: boolean | undefined;
}

const FRAME = 'rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-card)] shadow-sm';

export const Table = React.forwardRef<HTMLTableElement, TableProps>(
  ({ className = '', containerClassName = '', density = 'comfortable', bare = false, children, ...props }, ref) => (
    <TABLE_DENSITY_CONTEXT.Provider value={density}>
      <div className={`scroll-thin w-full overflow-x-auto ${bare ? '' : FRAME} scrollbar-thin scrollbar-thumb-[var(--color-border)] ${containerClassName}`}>
        <table ref={ref} className={`w-full whitespace-nowrap text-left text-sm text-[var(--color-text)] md:whitespace-normal ${className}`} {...props}>
          {children}
        </table>
      </div>
    </TABLE_DENSITY_CONTEXT.Provider>
  ),
);
Table.displayName = 'Table';

export const TableHeader = React.forwardRef<HTMLTableSectionElement, React.HTMLAttributes<HTMLTableSectionElement>>(
  ({ className = '', children, ...props }, ref) => (
    <thead
      ref={ref}
      className={`border-b border-[var(--color-border)] bg-[var(--color-surface-hover)] text-xs font-semibold uppercase text-[var(--color-text)] ${className}`}
      {...props}
    >
      {children}
    </thead>
  ),
);
TableHeader.displayName = 'TableHeader';

export const TableBody = React.forwardRef<HTMLTableSectionElement, React.HTMLAttributes<HTMLTableSectionElement>>(
  ({ className = '', children, ...props }, ref) => (
    <tbody ref={ref} className={`divide-y divide-[var(--color-border)] bg-[var(--color-surface-card)] ${className}`} {...props}>
      {children}
    </tbody>
  ),
);
TableBody.displayName = 'TableBody';

export const TableRow = React.forwardRef<HTMLTableRowElement, React.HTMLAttributes<HTMLTableRowElement>>(
  ({ className = '', children, ...props }, ref) => (
    <tr ref={ref} className={`transition-colors hover:bg-[var(--color-surface-hover)] active:bg-[var(--color-surface-hover)] ${className}`} {...props}>
      {children}
    </tr>
  ),
);
TableRow.displayName = 'TableRow';

export const TableHead = React.forwardRef<HTMLTableCellElement, React.ThHTMLAttributes<HTMLTableCellElement>>(
  ({ className = '', children, ...props }, ref) => (
    <th ref={ref} scope="col" className={`${useCellPadding()} text-left text-xs font-bold tracking-wider text-[var(--color-text)] ${className}`} {...props}>
      {children}
    </th>
  ),
);
TableHead.displayName = 'TableHead';

export interface SortableTableHeadProps extends React.ThHTMLAttributes<HTMLTableCellElement> {
  /** Estado de la columna para `aria-sort`. */
  sort: 'ascending' | 'descending' | 'none';
  onToggle: () => void;
  align?: 'left' | 'right' | undefined;
}

const SORT_ICONS = { ascending: ArrowUp, descending: ArrowDown, none: ArrowUpDown } as const;

/**
 * Cabecera ordenable: el `th` lleva `aria-sort` y el botón (44 px de alto, regla de destino táctil del repo) alterna
 * ascendente y descendente. El orden se aplica a lo cargado hasta que el contrato exponga orden del servidor.
 */
export const SortableTableHead = ({ sort, onToggle, align = 'left', className = '', children, ...props }: SortableTableHeadProps) => {
  const SortIcon = SORT_ICONS[sort];
  return (
    <TableHead aria-sort={sort} className={`${align === 'right' ? 'text-right' : ''} ${className}`} {...props}>
      <button
        type="button"
        onClick={onToggle}
        className={`inline-flex min-h-11 items-center gap-1 rounded text-xs font-bold uppercase tracking-wider text-[var(--color-text)] transition-colors hover:text-[var(--color-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] ${
          align === 'right' ? 'justify-end' : 'text-left'
        }`}
      >
        <span>{children}</span>
        <SortIcon aria-hidden="true" size={12} strokeWidth={1.75} className={`shrink-0 ${sort === 'none' ? 'opacity-40' : ''}`} />
      </button>
    </TableHead>
  );
};

export const TableCell = React.forwardRef<HTMLTableCellElement, React.TdHTMLAttributes<HTMLTableCellElement>>(
  ({ className = '', children, ...props }, ref) => (
    <td ref={ref} className={`${useCellPadding()} align-middle text-sm text-[var(--color-text)] ${className}`} {...props}>
      {children}
    </td>
  ),
);
TableCell.displayName = 'TableCell';

/** Celda de encabezado de fila (`<th scope="row">`): nombra la fila para lectores de pantalla. */
export const TableRowHeader = React.forwardRef<HTMLTableCellElement, React.ThHTMLAttributes<HTMLTableCellElement>>(
  ({ className = '', children, ...props }, ref) => (
    <th ref={ref} scope="row" className={`${useCellPadding()} text-left align-middle text-sm font-medium text-[var(--color-text)] ${className}`} {...props}>
      {children}
    </th>
  ),
);
TableRowHeader.displayName = 'TableRowHeader';
