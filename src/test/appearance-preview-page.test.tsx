import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { AppearancePreviewPage, StorePreviewRoutes } from '@/app/pages';
import { DEFAULT_PREVIEW_STORE_CONFIG } from '@/app/pages/appearancePreview.constants';
import type { StoreConfig } from '@/shared/api';
import { PreviewNavigationGuard } from '@/shared/commerce';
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

const sendPreviewConfig = () => {
  act(() => {
    window.dispatchEvent(
      new MessageEvent('message', {
        data: { type: STORE_PREVIEW_UPDATE, config: previewConfig },
        origin: window.location.origin,
        source: window,
      }),
    );
  });
};

describe('Vista previa real de la tienda', () => {
  it('monta la tienda completa, aplica la apariencia y permite navegar a la ficha', async () => {
    const { container } = render(<AppearancePreviewPage />);
    sendPreviewConfig();

    expect((await screen.findAllByText('Mi Tienda')).length).toBeGreaterThan(0);
    expect(container.querySelector('[data-store-template="showcase"]')).not.toBeNull();
    expect(container.querySelector('footer')).not.toBeNull();
    expect(await screen.findByText('¿Hacen envíos?')).toBeInTheDocument();

    fireEvent.click(await screen.findByRole('link', { name: 'Producto de ejemplo 1' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Producto de ejemplo 1' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /agregar al carrito/i })).toBeDisabled();
  });

  it('no monta un router dentro de otro router', () => {
    const { container } = render(
      <MemoryRouter>
        <StorePreviewRoutes panelOrigin={window.location.origin} />
      </MemoryRouter>,
    );

    expect(container).toBeEmptyDOMElement();
  });

  it('bloquea las rutas de pago, pedido y reserva', async () => {
    render(
      <MemoryRouter initialEntries={['/checkout/chk_1']}>
        <PreviewNavigationGuard />
        <Routes>
          <Route path="/" element={<p>Inicio de la vista previa</p>} />
          <Route path="/checkout/:id" element={<p>Checkout</p>} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => expect(screen.getByText('Inicio de la vista previa')).toBeInTheDocument());
    expect(screen.queryByText('Checkout')).not.toBeInTheDocument();
  });
});
