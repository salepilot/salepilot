import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ApiError, serverErrorKey } from '@/shared/api';
import { Checkbox } from '@/shared/ui';
import { t } from '@/shared/i18n';

describe('Textos del servidor: se explican con el catálogo i18n', () => {
  it('traduce los códigos conocidos y no devuelve texto del servidor', () => {
    const slug = new ApiError(409, 'slug_taken', 'Texto crudo del servidor', 'req_1');
    expect(serverErrorKey(slug)).toBe('serverErrors.slugTaken');
    expect(t('serverErrors.slugTaken')).not.toContain('Texto crudo');
    expect(serverErrorKey(new ApiError(409, 'sku_taken', 'x', 'req_2'))).toBe('serverErrors.skuTaken');
    expect(serverErrorKey(new ApiError(500, 'algo_nuevo', 'x', 'req_3'))).toBeNull();
    expect(serverErrorKey(new Error('x'))).toBeNull();
  });
});

describe('Casilla sin texto: área táctil de 44×44 px', () => {
  it('el campo ocupa el cuadro de 44 px y conserva su nombre accesible', () => {
    render(<Checkbox aria-label="Seleccionar a Ana" checked={false} onChange={() => undefined} />);
    const input = screen.getByRole('checkbox', { name: 'Seleccionar a Ana' });
    expect(input.parentElement?.className).toContain('h-11');
    expect(input.parentElement?.className).toContain('w-11');
    expect(input.className).toContain('absolute');
    expect(input.className).toContain('inset-0');
  });

  it('con texto visible conserva la estructura con etiqueta', () => {
    render(<Checkbox label="Seguir inventario" checked={false} onChange={() => undefined} />);
    expect(screen.getByRole('checkbox', { name: 'Seguir inventario' })).toBeInTheDocument();
  });
});
