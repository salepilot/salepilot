import type { HTMLAttributes, Ref, TdHTMLAttributes, ThHTMLAttributes } from 'react';
import { Icon } from '@salepilot/ui';

/**
 * Patrón único de tablas del Control Plane (replica el del panel de negocio, que vive en `src/shared/ui` y no se importa):
 * densidad compacta, cabeceras ordenables con `aria-sort` y la celda principal como `th scope="row"`. No se envuelve
 * en otro contenedor con scroll: el marco ya lo trae.
 */
const CELL = 'px-3 py-3';

export const Table = ({ className = '', children, ref, ...props }: HTMLAttributes<HTMLTableElement> & { ref?: Ref<HTMLTableElement> }) => (
  <div className="w-full overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-card)] shadow-sm">
    <table ref={ref} className={`w-full table-fixed text-left text-sm text-[var(--color-text)] ${className}`} {...props}>
      {children}
    </table>
  </div>
);

export const TableHeader = ({ className = '', children, ...props }: HTMLAttributes<HTMLTableSectionElement>) => (
  <thead className={`border-b border-[var(--color-border)] bg-[var(--color-surface-hover)] ${className}`} {...props}>
    {children}
  </thead>
);

export const TableBody = ({ className = '', children, ...props }: HTMLAttributes<HTMLTableSectionElement>) => (
  <tbody className={`divide-y divide-[var(--color-border)] bg-[var(--color-surface-card)] ${className}`} {...props}>
    {children}
  </tbody>
);

export const TableRow = ({ className = '', children, ...props }: HTMLAttributes<HTMLTableRowElement>) => (
  <tr className={`transition-colors hover:bg-[var(--color-surface-hover)] ${className}`} {...props}>
    {children}
  </tr>
);

export const TableHead = ({ className = '', children, ...props }: ThHTMLAttributes<HTMLTableCellElement>) => (
  <th scope="col" className={`${CELL} text-left text-xs font-bold uppercase tracking-wider text-[var(--color-text)] ${className}`} {...props}>
    {children}
  </th>
);

export interface SortableTableHeadProps extends ThHTMLAttributes<HTMLTableCellElement> {
  /** Estado de la columna para `aria-sort`. */
  sort: 'ascending' | 'descending' | 'none';
  onToggle: () => void;
  align?: 'left' | 'right';
}

/** Cabecera ordenable: el `th` lleva `aria-sort` y el botón alterna ascendente y descendente. */
export const SortableTableHead = ({ sort, onToggle, align = 'left', className = '', children, ...props }: SortableTableHeadProps) => (
  <TableHead aria-sort={sort} className={`${align === 'right' ? 'text-right' : ''} ${className}`} {...props}>
    <button
      type="button"
      onClick={onToggle}
      className={`inline-flex min-h-11 items-center gap-1 rounded text-xs font-bold uppercase tracking-wider text-[var(--color-text)] transition-colors hover:text-[var(--color-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] ${align === 'right' ? 'justify-end' : 'text-left'}`}
    >
      <span>{children}</span>
      <Icon aria-hidden="true" name={sort === 'ascending' ? 'ArrowUp' : sort === 'descending' ? 'ArrowDown' : 'ArrowUpDown'} size={12} className={sort === 'none' ? 'opacity-40' : ''} />
    </button>
  </TableHead>
);

export const TableCell = ({ className = '', children, ...props }: TdHTMLAttributes<HTMLTableCellElement>) => (
  <td className={`${CELL} align-middle text-sm text-[var(--color-text)] ${className}`} {...props}>
    {children}
  </td>
);

/** Celda de encabezado de fila (`th scope="row"`): nombra la fila para lectores de pantalla. */
export const TableRowHeader = ({ className = '', children, ...props }: ThHTMLAttributes<HTMLTableCellElement>) => (
  <th scope="row" className={`${CELL} text-left align-middle text-sm font-medium text-[var(--color-text)] ${className}`} {...props}>
    {children}
  </th>
);
