import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MoneyText } from '@/shared/ui';

const readable = (value: string): string => value.replace(/\u00a0/g, ' ');

describe('MoneyText', () => {
  it('muestra el total exacto con el símbolo separado y sin abreviar', () => {
    render(<MoneyText amount={4_238_000} />);

    const value = screen.getByTitle('$ 4.238.000');
    expect(readable(value.textContent ?? '')).toBe('$ 4.238.000');
    expect(value).not.toHaveAttribute('aria-hidden');
    expect(screen.queryByText('$ 4.238.000', { selector: '.sr-only' })).toBeNull();
  });

  it('abrevia en modo compacto y conserva el exacto para lectores de pantalla', () => {
    render(<MoneyText amount={4_238_000} mode="compact" />);

    const value = screen.getByTitle('$ 4.238.000');
    expect(readable(value.textContent ?? '')).toBe('$ 4,2 M');
    expect(value).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByText('$ 4.238.000', { selector: '.sr-only' })).toBeInTheDocument();
  });

  it('no abrevia por debajo del umbral aunque el modo sea compacto', () => {
    render(<MoneyText amount={423_800} mode="compact" />);

    expect(readable(screen.getByTitle('$ 423.800').textContent ?? '')).toBe('$ 423.800');
    expect(screen.queryByText('$ 423.800', { selector: '.sr-only' })).toBeNull();
  });

  it('muestra dos decimales solo cuando el monto tiene fracción', () => {
    const { unmount } = render(<MoneyText amount={28_900.5} />);
    expect(readable(screen.getByTitle('$ 28.900,50').textContent ?? '')).toBe('$ 28.900,50');
    unmount();
    render(<MoneyText amount={28_900} />);
    expect(readable(screen.getByTitle('$ 28.900').textContent ?? '')).toBe('$ 28.900');
  });

  it('en modo compacto la abreviatura no oculta la fracción en title ni en lectores de pantalla', () => {
    render(<MoneyText amount={4_238_000.5} mode="compact" />);

    const value = screen.getByTitle('$ 4.238.000,50');
    expect(readable(value.textContent ?? '')).toBe('$ 4,2 M');
    expect(screen.getByText('$ 4.238.000,50', { selector: '.sr-only' })).toBeInTheDocument();
  });

  it('mantiene el valor exacto en monedas distintas del peso', () => {
    render(<MoneyText amount={4_238_000} currency="USD" mode="compact" />);

    const value = screen.getByTitle('$ 4.238.000');
    expect(readable(value.textContent ?? '')).toBe('$ 4.238.000');
    expect(value).not.toHaveAttribute('aria-hidden');
  });
});
