// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { SafeHtml } from '@/shared/ui/atoms/SafeHtml';
import { Price } from '@/shared/ui/commerce/atoms/Price';
import { PriceBlock } from '@/shared/ui/commerce/molecules/PriceBlock';

describe('Commerce Components & Logic', () => {
  describe('SafeHtml', () => {
    it('sanitiza HTML malicioso manteniendo etiquetas permitidas', () => {
      const maliciousHtml = `
        <p>Descripción segura</p>
        <script>alert("hack")</script>
        <img src="https://example.com/x.jpg" onerror="alert(1)">
        <a href="javascript:void(0)">Link roto</a>
        <a href="https://google.com">Link seguro</a>
        <ul onclick="evil()"><li>Item</li></ul>
      `;
      
      const { container } = render(<SafeHtml html={maliciousHtml} />);
      
      // Debe mantener el <p> y su contenido
      expect(screen.getByText('Descripción segura')).toBeDefined();
      
      // No debe contener <script>
      expect(container.querySelector('script')).toBeNull();
      
      // Debe mantener la <img> pero sin el onerror (aunque el regex actual limpia etiquetas no permitidas del todo)
      // Mi regex actual elimina etiquetas no permitidas completamente.
      // img está permitida en el whitelist
      const img = container.querySelector('img');
      expect(img).toBeDefined();
      expect(img?.getAttribute('onerror')).toBeNull();
      
      // Enlace javascript debe estar limpio o eliminado
      const links = container.querySelectorAll('a');
      expect(Array.from(links).some(l => l.getAttribute('href')?.includes('javascript'))).toBe(false);
      
      // Evento onclick en ul debe ser eliminado
      const ul = container.querySelector('ul');
      expect(ul?.getAttribute('onclick')).toBeNull();
    });
  });

  describe('Price', () => {
    it('muestra precio actual y anterior sin calcular nada', () => {
      const current = { amount: 1000, currency: 'COP', formatted: '$1.000' };
      const previous = { amount: 2000, currency: 'COP', formatted: '$2.000' };
      
      render(<Price currentPrice={current} previousPrice={previous} />);
      
      expect(screen.getByText('$1.000')).toBeDefined();
      expect(screen.getByText('$2.000')).toBeDefined();
    });
  });

  describe('PriceBlock', () => {
    it('muestra porcentaje de descuento calculado solo para visualización', () => {
      const current = { amount: 80000, currency: 'COP', formatted: '$80.000' };
      const original = { amount: 100000, currency: 'COP', formatted: '$100.000' };
      
      render(<PriceBlock price={current} originalPrice={original} />);
      
      expect(screen.getByText('-20%')).toBeDefined();
      expect(screen.getByText('IVA Incluido')).toBeDefined();
    });
  });
});
