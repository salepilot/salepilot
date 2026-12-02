import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { LAB_ENTRIES } from '@/features/uilab/uilab.registry';

/** Una clave de catálogo sin traducir se ve como `seccion.clave` (por ejemplo «cart.title»). */
const RAW_KEY = /^[a-z][A-Za-z0-9]*(\.[A-Za-z0-9_]+)+$/;

const visibleTexts = (root: HTMLElement): string[] => {
  const texts: string[] = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = (node.textContent ?? '').trim();
    if (text) texts.push(text);
  }
  root.querySelectorAll('[aria-label],[title],[placeholder],[alt]').forEach((element) => {
    for (const attribute of ['aria-label', 'title', 'placeholder', 'alt']) {
      const value = element.getAttribute(attribute);
      if (value) texts.push(value);
    }
  });
  return texts;
};

describe('Laboratorio UI: recorrido de todas las entradas', () => {
  let errors: unknown[][] = [];

  beforeEach(() => {
    errors = [];
    vi.spyOn(console, 'error').mockImplementation((...args: unknown[]) => {
      errors.push(args);
    });
    vi.spyOn(console, 'warn').mockImplementation((...args: unknown[]) => {
      errors.push(args);
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it.each(LAB_ENTRIES.map((entry) => [entry.id, entry] as const))('%s se pinta sin claves crudas ni errores de consola', (_id, entry) => {
    const Sample = entry.Component;
    const { container } = render(
      <MemoryRouter>
        <Sample />
      </MemoryRouter>,
    );
    expect(container.textContent?.trim().length ?? 0).toBeGreaterThan(0);
    expect(visibleTexts(container).filter((text) => RAW_KEY.test(text))).toEqual([]);
    expect(errors).toEqual([]);
  });
});
