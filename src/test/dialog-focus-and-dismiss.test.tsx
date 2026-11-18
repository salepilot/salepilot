import React, { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Dialog } from '@/shared/ui';

const Harness: React.FC<{ dismissible?: boolean; onClose?: () => void; removeTriggerOnOpen?: boolean }> = ({ dismissible = true, onClose, removeTriggerOnOpen = false }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [showTrigger, setShowTrigger] = useState(true);
  return (
    <>
      {showTrigger && (
        <button
          type="button"
          onClick={() => {
            setIsOpen(true);
            if (removeTriggerOnOpen) setShowTrigger(false);
          }}
        >
          Abrir
        </button>
      )}
      <Dialog
        isOpen={isOpen}
        onClose={() => {
          onClose?.();
          setIsOpen(false);
        }}
        title="Título de prueba"
        description="Descripción de prueba"
        dismissible={dismissible}
      >
        <button type="button">Dentro</button>
      </Dialog>
    </>
  );
};

const openDialog = () => {
  const trigger = screen.getByRole('button', { name: 'Abrir' });
  trigger.focus();
  fireEvent.click(trigger);
  return { trigger, dialog: screen.getByRole('dialog') };
};

describe('Dialog compartido: foco y cierre', () => {
  it('se nombra con su título y su descripción', () => {
    render(<Harness />);
    const { dialog } = openDialog();
    expect(screen.getByRole('dialog', { name: 'Título de prueba' })).toBe(dialog);
    expect(dialog).toHaveAccessibleDescription('Descripción de prueba');
  });

  describe('el foco vuelve a quien lo abrió', () => {
    it('al cerrar con la X', async () => {
      render(<Harness />);
      const { trigger } = openDialog();
      fireEvent.click(screen.getByRole('button', { name: 'Cerrar ventana' }));
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      expect(trigger).toHaveFocus();
    });

    it('al cerrar con Escape (diálogo descartable)', async () => {
      render(<Harness />);
      const { trigger, dialog } = openDialog();
      fireEvent(dialog, new Event('cancel', { cancelable: true }));
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      expect(trigger).toHaveFocus();
    });

    it('al cerrar con un clic en el fondo (diálogo descartable)', async () => {
      render(<Harness />);
      const { trigger, dialog } = openDialog();
      fireEvent.click(dialog);
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      expect(trigger).toHaveFocus();
    });

    it('si el disparador ya no existe, no falla ni roba el foco a otra parte', async () => {
      render(<Harness removeTriggerOnOpen />);
      openDialog();
      fireEvent.click(screen.getByRole('button', { name: 'Cerrar ventana' }));
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      expect(screen.queryByRole('button', { name: 'Abrir' })).toBeNull();
    });
  });

  describe('Escape y fondo según dismissible', () => {
    it('descartable (por defecto): Escape y el fondo piden cerrar', () => {
      const onClose = vi.fn();
      render(<Harness onClose={onClose} />);
      const { dialog } = openDialog();
      const cancel = new Event('cancel', { cancelable: true });
      fireEvent(dialog, cancel);
      expect(cancel.defaultPrevented).toBe(true);
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('destructivo (dismissible=false): Escape no cierra y se cancela el cierre nativo', () => {
      const onClose = vi.fn();
      render(<Harness dismissible={false} onClose={onClose} />);
      const { dialog } = openDialog();
      const cancel = new Event('cancel', { cancelable: true });
      fireEvent(dialog, cancel);
      expect(cancel.defaultPrevented).toBe(true);
      expect(onClose).not.toHaveBeenCalled();
      expect(screen.getByRole('dialog')).toBeInTheDocument();
    });

    it('destructivo: el clic en el fondo tampoco cierra, pero la X sí', () => {
      const onClose = vi.fn();
      render(<Harness dismissible={false} onClose={onClose} />);
      const { dialog } = openDialog();
      fireEvent.click(dialog);
      expect(onClose).not.toHaveBeenCalled();
      fireEvent.click(screen.getByRole('button', { name: 'Cerrar ventana' }));
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('un clic dentro del contenido nunca cierra', () => {
      const onClose = vi.fn();
      render(<Harness onClose={onClose} />);
      openDialog();
      fireEvent.click(screen.getByRole('button', { name: 'Dentro' }));
      expect(onClose).not.toHaveBeenCalled();
    });
  });
});
