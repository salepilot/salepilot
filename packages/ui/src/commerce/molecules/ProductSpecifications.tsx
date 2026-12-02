import React from 'react';
import { Table, TableBody, TableCell, TableRow } from '../../atoms/Table';

interface ProductSpecificationsProps {
  rows: readonly { name: string; value: string }[];
  /** Nombre accesible de la tabla (se renderiza como caption solo para lectores de pantalla). */
  title: string;
  className?: string;
}

/** Especificaciones del producto en una tabla semántica con encabezado de fila. */
export const ProductSpecifications: React.FC<ProductSpecificationsProps> = ({ rows, title, className = '' }) => {
  if (rows.length === 0) return null;

  return (
    <Table containerClassName={className}>
      <caption className="sr-only">{title}</caption>
      <TableBody>
        {rows.map((row, index) => (
          <TableRow key={row.name || index}>
            <th
              scope="row"
              className="px-6 py-3.5 text-left font-semibold text-[var(--color-text)] w-1/3 border-r border-[var(--color-border)] bg-[var(--color-surface-subtle)]"
            >
              {row.name}
            </th>
            <TableCell>{row.value}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
};
