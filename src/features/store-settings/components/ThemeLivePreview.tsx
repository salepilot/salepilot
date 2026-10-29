import React from 'react';
import { Card } from '@/shared/ui';
import type { StoreThemeSettings } from '../api/types';

interface ThemeLivePreviewProps {
  theme: StoreThemeSettings;
  businessName: string;
}

export const ThemeLivePreview: React.FC<ThemeLivePreviewProps> = ({ theme, businessName }) => {
  const fontClass =
    theme.typography === 'inter'
      ? 'font-sans'
      : theme.typography === 'roboto'
      ? 'font-sans'
      : theme.typography === 'poppins'
      ? 'font-sans'
      : 'font-sans';

  return (
    <div className={`space-y-4 ${fontClass}`} aria-label="Vista previa del tema">
      <div className="border-b border-[var(--color-border)] pb-2 flex items-center justify-between">
        <span className="text-xs font-bold text-[var(--color-text-muted)] uppercase tracking-wider">
          Vista Previa en Vivo
        </span>
        <span className="text-[11px] font-mono text-[var(--color-text-muted)]">
          {theme.primaryColor} • {theme.typography}
        </span>
      </div>

      {/* Mini Storefront Header Preview */}
      <div
        className="p-3 rounded-xl border border-[var(--color-border)] flex items-center justify-between bg-white text-gray-900 shadow-2xs"
        style={{ borderTop: `4px solid ${theme.primaryColor}` }}
      >
        <div className="flex items-center gap-2">
          {theme.logoUrl ? (
            <img src={theme.logoUrl} alt="" className="w-6 h-6 object-contain rounded" />
          ) : (
            <div
              className="w-6 h-6 rounded flex items-center justify-center text-xs font-black text-white shadow-xs"
              style={{ backgroundColor: theme.primaryColor }}
            >
              {businessName.charAt(0) || 'S'}
            </div>
          )}
          <span className="font-extrabold text-xs tracking-tight">{businessName || 'Mi Tienda'}</span>
        </div>

        <span
          className="text-[10px] font-bold px-2 py-0.5 rounded-full text-white"
          style={{ backgroundColor: theme.primaryColor }}
        >
          Catálogo
        </span>
      </div>

      {/* Product Card Preview */}
      <Card className="p-3.5 bg-white border border-gray-200 rounded-xl space-y-2.5 shadow-xs">
        <div className="h-28 bg-gray-100 rounded-lg flex items-center justify-center text-gray-400 text-xs font-medium">
          Imagen del Producto
        </div>

        <div>
          <span className="text-[10px] font-bold text-gray-500 uppercase tracking-wider block">Calzado</span>
          <h4 className="text-xs font-bold text-gray-900 mt-0.5">Zapatillas Running Pro Sport</h4>
        </div>

        {/* Price & Add to cart button */}
        <div className="flex items-center justify-between gap-2 pt-1 border-t border-gray-100">
          <div>
            <span className="text-xs font-black text-gray-900">$189.900</span>
            <span className="text-[10px] text-gray-500 block">IVA incluido</span>
          </div>

          <button
            type="button"
            className="px-3 py-1.5 rounded-lg text-xs font-bold text-white shadow-2xs transition-opacity hover:opacity-95"
            style={{ backgroundColor: theme.primaryColor }}
          >
            Agregar
          </button>
        </div>
      </Card>

      {/* Mini Footer Preview */}
      <div className="p-3 rounded-xl bg-gray-50 border border-gray-200 text-center space-y-1">
        <p className="text-[10px] font-bold text-gray-700">{businessName || 'Mi Tienda'} · Colombia</p>
        <p className="text-[9px] text-gray-500">Pagos 100% seguros y envíos a todo el territorio nacional</p>
      </div>
    </div>
  );
};
