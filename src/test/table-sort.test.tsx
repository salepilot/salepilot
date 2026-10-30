import { describe, expect, it } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { act, renderHook } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { useTableSort } from '@/shared/hooks';
import { ContactTable } from '@/features/contacts/components/ContactTable';
import { createMoney } from '@/shared/api/money';
import type { ContactViewModel } from '@/features/contacts/api/mappers';

const rows = [
  { name: 'Camila', amount: 200 },
  { name: 'Andrés', amount: 900 },
  { name: 'Beatriz', amount: 500 },
];

const contact = (id: string, name: string, amount: number): ContactViewModel => ({
  id,
  name,
  phone: '+573001000000',
  email: null,
  channel: 'whatsapp',
  tags: [],
  notes: null,
  totalOrders: 1,
  totalSpent: createMoney(amount),
  createdAt: new Date('2026-01-01T12:00:00Z'),
});

describe('Patrón de orden por columna', () => {
  it('ordena ascendente y descendente y expone aria-sort', () => {
    const { result } = renderHook(() => useTableSort());
    expect(result.current.ariaSort('name')).toBe('none');

    act(() => result.current.toggleSort('name'));
    expect(result.current.ariaSort('name')).toBe('ascending');
    expect(result.current.sortRows(rows, { name: (row) => row.name }).map((row) => row.name)).toEqual([
      'Andrés',
      'Beatriz',
      'Camila',
    ]);

    act(() => result.current.toggleSort('name'));
    expect(result.current.ariaSort('name')).toBe('descending');
    expect(result.current.sortRows(rows, { name: (row) => row.name }).map((row) => row.name)).toEqual([
      'Camila',
      'Beatriz',
      'Andrés',
    ]);
  });

  it('ordena la tabla de contactos por nombre y por compra', () => {
    const contacts = [contact('c1', 'Camila', 200), contact('c2', 'Andrés', 900), contact('c3', 'Beatriz', 500)];
    render(
      <MemoryRouter>
        <ContactTable contacts={contacts} />
      </MemoryRouter>,
    );

    const nameHeader = screen.getByRole('columnheader', { name: /nombre/i });
    fireEvent.click(within(nameHeader).getByRole('button'));
    expect(nameHeader).toHaveAttribute('aria-sort', 'ascending');
    const firstRow = screen.getAllByRole('row')[1] as HTMLElement;
    expect(within(firstRow).getByRole('link', { name: 'Andrés' })).toBeInTheDocument();

    const purchaseHeader = screen.getByRole('columnheader', { name: /compra/i });
    fireEvent.click(within(purchaseHeader).getByRole('button'));
    expect(purchaseHeader).toHaveAttribute('aria-sort', 'ascending');
    const lowest = screen.getAllByRole('row')[1] as HTMLElement;
    expect(within(lowest).getByRole('link', { name: 'Camila' })).toBeInTheDocument();
  });
});
