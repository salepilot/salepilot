import React from 'react';
import { act, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AppearancePreviewPage } from '@/app/pages';
import { DEFAULT_PREVIEW_STORE_CONFIG } from '@/app/pages/appearancePreview.constants';
import type { StoreConfig } from '@/shared/api';
import { createAppearanceForTemplate, STORE_PREVIEW_UPDATE } from '@/shared/storefront-theme';

const previewAppearance = {
  ...createAppearanceForTemplate('showcase'),
  sections: createAppearanceForTemplate('showcase').sections.map((section) =>
    section.key === 'faq' ? { ...section, enabled: true } : section,
  ),
  content: {
    ...createAppearanceForTemplate('showcase').content,
    faq: [{ question: '¿Hacen envíos?', answer: 'A todo el país.' }],
  },
};

const previewConfig: StoreConfig = {
  ...DEFAULT_PREVIEW_STORE_CONFIG,
  businessName: 'Mi Tienda',
  appearance: previewAppearance,
  legalData: {
    ...DEFAULT_PREVIEW_STORE_CONFIG.legalData,
    companyName: 'Mi Tienda S.A.S.',
    address: 'Calle 1 # 2-3',
    phone: '+57 300 000 0000',
    supportEmail: 'hola@ejemplo.co',
  },
};

describe('Vista previa real de la tienda', () => {
  it('monta la tienda completa y aplica la apariencia que envía el editor', async () => {
    const { container } = render(<AppearancePreviewPage />);

    act(() => {
      window.dispatchEvent(
        new MessageEvent('message', {
          data: { type: STORE_PREVIEW_UPDATE, config: previewConfig },
          origin: window.location.origin,
          source: window,
        }),
      );
    });

    expect((await screen.findAllByText('Mi Tienda')).length).toBeGreaterThan(0);
    expect(container.querySelector('[data-store-template="showcase"]')).not.toBeNull();
    expect(container.querySelector('footer')).not.toBeNull();
    expect(container.querySelector('[data-preview-interaction-guard]')).not.toBeNull();
    expect(await screen.findByText('¿Hacen envíos?')).toBeInTheDocument();
    expect(container.querySelector('[data-preview-interaction-guard]')).toHaveClass('touch-pan-y');
  });

  it('la capa que bloquea los clics reenvía la rueda al documento', () => {
    const scrollBy = vi.fn();
    window.scrollBy = scrollBy;
    const { container } = render(<AppearancePreviewPage />);
    const guard = container.querySelector('[data-preview-interaction-guard]');
    if (!guard) throw new Error('No hay capa de protección');

    const wheel = new WheelEvent('wheel', { deltaY: 120, bubbles: true, cancelable: true });
    guard.dispatchEvent(wheel);

    expect(scrollBy).toHaveBeenCalledWith(expect.objectContaining({ top: 120 }));
    expect(wheel.defaultPrevented).toBe(true);
  });
});
