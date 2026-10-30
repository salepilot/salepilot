// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { QuantityStepper } from '@/shared/ui/commerce/molecules/QuantityStepper';

describe('Parte 5: iconografía de la tienda', () => {
  it('los botones del selector de cantidad son de solo icono, con nombre accesible y 44 px', () => {
    const onChange = vi.fn();
    render(<QuantityStepper quantity={2} onChange={onChange} />);
    const minus = screen.getByRole('button', { name: /disminuir|reducir|menos/i });
    const plus = screen.getByRole('button', { name: /aumentar|más|sumar/i });
    expect(minus.className).toMatch(/w-11/);
    expect(plus.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    fireEvent.click(plus);
    expect(onChange).toHaveBeenCalledWith(3);
  });
});
