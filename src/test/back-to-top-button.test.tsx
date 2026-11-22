// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { axe } from 'jest-axe';
import { BackToTopButton, BACK_TO_TOP_THRESHOLD_PX } from '@/shared/ui';

const scrollTo = vi.fn();

const setScrollY = (value: number) => {
  Object.defineProperty(window, 'scrollY', { value, configurable: true });
  act(() => {
    window.dispatchEvent(new Event('scroll'));
  });
};

describe('BackToTopButton', () => {
  beforeEach(() => {
    scrollTo.mockClear();
    window.scrollTo = scrollTo;
    window.requestAnimationFrame = (callback: FrameRequestCallback) => {
      callback(0);
      return 1;
    };
    Object.defineProperty(window, 'scrollY', { value: 0, configurable: true });
  });

  it('está oculto al inicio y aparece al pasar el umbral', () => {
    render(
      <>
        <h1>Documento</h1>
        <BackToTopButton />
      </>,
    );
    const button = screen.getByRole('button', { name: 'Volver arriba', hidden: true });
    expect(button.tabIndex).toBe(-1);
    expect(button.closest('div.invisible')).not.toBeNull();
    setScrollY(BACK_TO_TOP_THRESHOLD_PX + 1);
    expect(button.tabIndex).toBe(0);
    expect(button.closest('div.invisible')).toBeNull();
  });

  it('vuelve arriba y, con teclado, devuelve el foco al encabezado', () => {
    render(
      <>
        <h1>Documento</h1>
        <BackToTopButton />
      </>,
    );
    setScrollY(BACK_TO_TOP_THRESHOLD_PX + 100);
    fireEvent.click(screen.getByRole('button', { name: 'Volver arriba' }), { detail: 0 });
    expect(scrollTo).toHaveBeenCalledWith(expect.objectContaining({ top: 0 }));
    expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1 }));
  });

  it('no tiene violaciones de accesibilidad', async () => {
    const { container } = render(<BackToTopButton position="static" alwaysVisible />);
    const results = await axe(container);
    expect(results.violations).toEqual([]);
  });
});
