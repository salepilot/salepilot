import React from 'react';

interface TableProps extends React.HTMLAttributes<HTMLTableElement> {
  containerClassName?: string;
}

export const Table = React.forwardRef<HTMLTableElement, TableProps>(
  ({ className = '', containerClassName = '', children, ...props }, ref) => (
    <div className={`w-full overflow-x-auto scroll-thin rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-card)] shadow-sm scrollbar-thin scrollbar-thumb-[var(--color-border)] ${containerClassName}`}>
      <table
        ref={ref}
        className={`w-full text-left text-sm text-[var(--color-text)] whitespace-nowrap md:whitespace-normal ${className}`}
        {...props}
      >
        {children}
      </table>
    </div>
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
      className={`px-4 py-3.5 sm:px-6 sm:py-4 text-xs font-bold text-[var(--color-text)] tracking-wider text-left ${className}`}
      {...props}
    >
      {children}
    </th>
  )
);

export const TableCell = React.forwardRef<HTMLTableCellElement, React.TdHTMLAttributes<HTMLTableCellElement>>(
  ({ className = '', children, ...props }, ref) => (
    <td
      ref={ref}
      className={`px-4 py-3.5 sm:px-6 sm:py-4 text-sm text-[var(--color-text)] align-middle ${className}`}
      {...props}
    >
      {children}
    </td>
  )
);
