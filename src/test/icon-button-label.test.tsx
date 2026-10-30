// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { Icon, IconButton } from '@/shared/ui';

describe('IconButton: etiqueta accesible obligatoria', () => {
  it('expone el nombre accesible del botón de solo icono', () => {
    render(
      <IconButton aria-label="Editar">
        <Icon name="Pencil" />
      </IconButton>
    );
    expect(screen.getByRole('button', { name: 'Editar' })).not.toBeNull();
  });

  it('mantiene el icono acompañante oculto a lectores de pantalla', () => {
    const { container } = render(
      <IconButton aria-label="Copiar">
        <Icon name="Copy" />
      </IconButton>
    );
    expect(container.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
  });

  it('el tipo exige aria-label: omitirlo falla en typecheck', () => {
    // Si `aria-label` vuelve a ser opcional, esta directiva deja de ser necesaria y `npm run typecheck` falla.
    // @ts-expect-error aria-label es obligatorio en IconButton (WCAG 2.2 AA, regla de etiquetas)
    const element = <IconButton><Icon name="Pencil" /></IconButton>;
    expect(element).toBeTruthy();
  });
});
