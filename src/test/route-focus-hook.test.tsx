import React, { useRef, useState } from 'react';
import { describe, it, expect } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { useRouteFocusAndTitle } from '@/shared/hooks/useRouteFocusAndTitle';

/** Una pantalla con título, un campo, un botón y un título que puede cambiar (como el nombre del negocio al cargar). */
const Screen = ({ initialTitle = 'Pantalla | Negocio' }: { initialTitle?: string }) => {
  const heading = useRef<HTMLHeadingElement>(null);
  const [title, setTitle] = useState(initialTitle);
  useRouteFocusAndTitle(title, heading);
  return (
    <>
      <h1 ref={heading} tabIndex={-1}>Título de la pantalla</h1>
      <label>
        Nombre
        <input />
      </label>
      <button type="button">Acción</button>
      <button type="button" onClick={() => setTitle('Pantalla | Otro negocio')}>
        Cambiar título
      </button>
    </>
  );
};

const renderScreen = () =>
  render(
    <MemoryRouter>
      <Screen />
    </MemoryRouter>,
  );

const settle = () => act(async () => new Promise((resolve) => setTimeout(resolve, 180)));

describe('Foco al título de la pantalla (useRouteFocusAndTitle)', () => {
  it('moves the focus to the title and sets the document title when the screen opens', async () => {
    renderScreen();
    await waitFor(() => expect(screen.getByRole('heading', { level: 1 })).toHaveFocus());
    expect(document.title).toBe('Pantalla | Negocio');
  });

  it('does not take the focus from a field the person is typing in when the title changes later', async () => {
    renderScreen();
    await waitFor(() => expect(screen.getByRole('heading', { level: 1 })).toHaveFocus());

    const field = screen.getByLabelText('Nombre');
    field.focus();
    // El título cambia por una causa externa (llegó el nombre del negocio) sin que la persona toque otro control.
    act(() => {
      screen.getByRole('button', { name: 'Cambiar título' }).click();
    });
    field.focus();
    await settle();

    expect(field).toHaveFocus();
    expect(document.title).toBe('Pantalla | Otro negocio');
  });

  it('still moves the focus to the title when the focus is on a button, not on a field', async () => {
    renderScreen();
    await waitFor(() => expect(screen.getByRole('heading', { level: 1 })).toHaveFocus());

    const button = screen.getByRole('button', { name: 'Cambiar título' });
    button.focus();
    act(() => button.click());
    await settle();

    expect(screen.getByRole('heading', { level: 1 })).toHaveFocus();
  });
});
