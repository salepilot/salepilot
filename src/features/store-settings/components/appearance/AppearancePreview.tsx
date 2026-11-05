import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Icon, IconButton } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { mapToMoney } from '@/shared/commerce/mappers';
import type { ProductSummary } from '@/shared/commerce/types';
import { useStoreAppearance, type StoreAppearance } from '@/shared/storefront-theme';
import { PolicyHighlight } from '@/shared/ui/commerce/molecules/PolicyHighlight';
import { ProductGrid } from '@/shared/ui/commerce/organisms/ProductGrid';
import { StoreHomeLayout } from '@/shared/ui/commerce/templates/StoreHomeLayout';
import { useAppearanceValue, type SettingsForm } from '../../hooks/useAppearanceValue';

const SAMPLE_COUNT = 4;
const SAMPLE_BASE_PRICE_COP = 45000;
const SAMPLE_PRICE_STEP_COP = 12000;
const SAMPLE_CATEGORY_COUNT = 3;
const SAMPLE_PRODUCT_IMAGE = 'https://placehold.co/600x600/e0e7ff/1e3a8a?text=Producto';

const DEVICES = ['desktop', 'tablet', 'mobile'] as const;
export type AppearancePreviewDevice = (typeof DEVICES)[number];

/** Ancho real del iframe: dentro de él, las media queries de la tienda responden al dispositivo elegido. */
const DEVICE_CLASS: Readonly<Record<AppearancePreviewDevice, string>> = {
  desktop: 'w-full',
  tablet: 'mx-auto w-full max-w-3xl',
  mobile: 'mx-auto w-full max-w-sm',
};

const DEVICE_ICON: Readonly<Record<AppearancePreviewDevice, 'Monitor' | 'Tablet' | 'Smartphone'>> = {
  desktop: 'Monitor',
  tablet: 'Tablet',
  mobile: 'Smartphone',
};

const DEVICE_LABEL = {
  desktop: 'storeSettings.appearance.previewDesktop',
  tablet: 'storeSettings.appearance.previewTablet',
  mobile: 'storeSettings.appearance.previewMobile',
} as const;

/** Selector de ancho de la vista previa, compartido por la barra del editor y la hoja móvil. */
export const AppearanceDeviceControl: React.FC<{
  device: AppearancePreviewDevice;
  onChange: (device: AppearancePreviewDevice) => void;
}> = ({ device, onChange }) => {
  const { t } = useTranslation();
  return (
    <div
      role="group"
      aria-label={t('storeSettings.appearance.previewDeviceGroup')}
      className="flex items-center gap-1 rounded-full border border-[var(--color-border)] p-1"
    >
      {DEVICES.map((option) => (
        <IconButton
          key={option}
          size="sm"
          variant={device === option ? 'secondary' : 'ghost'}
          aria-label={t(DEVICE_LABEL[option])}
          aria-pressed={device === option}
          onClick={() => onChange(option)}
          icon={<Icon name={DEVICE_ICON[option]} size={16} />}
        />
      ))}
    </div>
  );
};

/** Documento vacío del iframe; sus estilos se copian de la aplicación al cargar. */
const PREVIEW_DOC = '<!doctype html><html lang="es"><head><meta charset="utf-8"></head><body></body></html>';
const STYLE_MARK = 'data-preview-style';
const STYLE_SELECTOR = 'style, link[rel="stylesheet"]';
const FORCED_LIGHT_CLASS = 'force-light-theme';
const FALLBACK_LANG = 'es';

const sampleProduct = (number: number, name: string): ProductSummary => {
  const priceCop = SAMPLE_BASE_PRICE_COP + number * SAMPLE_PRICE_STEP_COP;
  return {
    id: `preview-${number}`,
    name,
    slug: `preview-${number}`,
    priceCop,
    price: mapToMoney(priceCop),
    previousPriceCop: null,
    isAvailable: true,
    imageUrl: SAMPLE_PRODUCT_IMAGE,
  };
};

/**
 * Copia las hojas de estilo de la aplicación al iframe. Así la vista previa usa los componentes
 * reales, pero las media queries se evalúan contra el ancho del dispositivo elegido, no del panel.
 */
const copyStylesTo = (doc: Document): void => {
  doc.head.querySelectorAll(`[${STYLE_MARK}]`).forEach((node) => node.remove());

  const base = doc.createElement('base');
  base.href = document.baseURI;
  base.setAttribute(STYLE_MARK, '');
  doc.head.prepend(base);

  document.head.querySelectorAll(STYLE_SELECTOR).forEach((node) => {
    const clone = node.cloneNode(true);
    if (!(clone instanceof Element)) return;
    clone.setAttribute(STYLE_MARK, '');
    doc.head.appendChild(clone);
  });

  doc.body.className = FORCED_LIGHT_CLASS;
  doc.documentElement.lang = document.documentElement.lang || FALLBACK_LANG;
};

/** El tema se aplica dentro del iframe cuando el portal ya tiene un elemento real. */
const PreviewCanvas: React.FC<{ appearance: StoreAppearance; children: React.ReactNode }> = ({ appearance, children }) => {
  const canvasRef = useRef<HTMLDivElement>(null);
  useStoreAppearance(canvasRef, appearance);
  return (
    <div ref={canvasRef} className="force-light-theme min-h-full bg-[var(--color-surface)] p-4 text-[var(--color-text)] md:p-6">
      {children}
    </div>
  );
};

interface AppearancePreviewProps {
  form: SettingsForm;
  /** Datos del negocio que la vista previa usa tal como los entregó el servidor. */
  businessName: string;
  contact: { phone: string; email: string; address: string };
  shipping: string;
  /** Estado del dispositivo controlado por la barra superior del editor. */
  device?: AppearancePreviewDevice;
  onDeviceChange?: (device: AppearancePreviewDevice) => void;
  /** Muestra el selector dentro de la vista previa (hoja móvil del editor). */
  showDeviceControl?: boolean;
}

/**
 * Vista previa en vivo del inicio con los componentes reales de la tienda y datos de ejemplo.
 * El iframe permite comprobar escritorio, tablet y móvil; no navega ni se anuncia a lectores de pantalla.
 */
export const AppearancePreview: React.FC<AppearancePreviewProps> = ({
  form,
  businessName,
  contact,
  shipping,
  device: controlledDevice,
  onDeviceChange,
  showDeviceControl = false,
}) => {
  const { t } = useTranslation();
  const { appearance } = useAppearanceValue(form);
  const [internalDevice, setInternalDevice] = useState<AppearancePreviewDevice>('desktop');
  const device = controlledDevice ?? internalDevice;
  const setDevice = onDeviceChange ?? setInternalDevice;
  const [frameDoc, setFrameDoc] = useState<Document | null>(null);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const shieldRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const doc = frameRef.current?.contentDocument;
    if (!doc) return;
    copyStylesTo(doc);
    setFrameDoc(doc);
  }, []);

  // La vista previa no es interactiva: una capa transparente recibe rueda y tacto y los convierte
  // en desplazamiento dentro del iframe, así no se navega ni se agrega al carrito por accidente.
  useEffect(() => {
    const shield = shieldRef.current;
    if (!shield) return undefined;
    let lastTouchY: number | null = null;

    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      frameRef.current?.contentWindow?.scrollBy(0, event.deltaY);
    };
    const onTouchStart = (event: TouchEvent) => {
      lastTouchY = event.touches[0]?.clientY ?? null;
    };
    const onTouchMove = (event: TouchEvent) => {
      const y = event.touches[0]?.clientY;
      if (lastTouchY === null || y === undefined) return;
      event.preventDefault();
      frameRef.current?.contentWindow?.scrollBy(0, lastTouchY - y);
      lastTouchY = y;
    };

    shield.addEventListener('wheel', onWheel, { passive: false });
    shield.addEventListener('touchstart', onTouchStart, { passive: true });
    shield.addEventListener('touchmove', onTouchMove, { passive: false });
    return () => {
      shield.removeEventListener('wheel', onWheel);
      shield.removeEventListener('touchstart', onTouchStart);
      shield.removeEventListener('touchmove', onTouchMove);
    };
  }, []);

  const handleFrameLoad = () => {
    const doc = frameRef.current?.contentDocument;
    if (!doc) return;
    copyStylesTo(doc);
    setFrameDoc(doc);
  };

  const products = Array.from({ length: SAMPLE_COUNT }, (_, index) =>
    sampleProduct(index + 1, t('storeSettings.appearance.sampleProduct', { number: index + 1 })),
  );
  const categories = Array.from({ length: SAMPLE_CATEGORY_COUNT }, (_, index) => ({
    id: `preview-cat-${index + 1}`,
    name: t('storeSettings.appearance.sampleCategory', { number: index + 1 }),
    slug: `preview-cat-${index + 1}`,
    count: SAMPLE_COUNT,
  }));
  return (
    <section aria-label={t('storeSettings.appearance.previewTitle')} className="flex h-full min-h-0 flex-col gap-2">
      {showDeviceControl && (
        <div className="flex justify-end">
          <AppearanceDeviceControl device={device} onChange={setDevice} />
        </div>
      )}

      <div className={`relative min-h-0 flex-1 ${DEVICE_CLASS[device]}`}>
        <iframe
          ref={frameRef}
          title={t('storeSettings.appearance.previewTitle')}
          aria-hidden="true"
          tabIndex={-1}
          srcDoc={PREVIEW_DOC}
          onLoad={handleFrameLoad}
          className="pointer-events-none h-full min-h-[18rem] w-full rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)]"
        />
        <div ref={shieldRef} aria-hidden="true" className="absolute inset-0 touch-none rounded-2xl" />
        {frameDoc &&
          createPortal(
            <PreviewCanvas appearance={appearance}>
              <StoreHomeLayout
                appearance={appearance}
                businessName={businessName}
                categories={categories}
                contact={contact}
                renderFeatured={(gridClassName) => <ProductGrid products={products} gridClassName={gridClassName} />}
                policies={
                  shipping.trim() === '' ? null : (
                    <PolicyHighlight icon={<Icon name="Package" size={24} />} title={t('storefront.home.shippingTitle')} text={shipping} />
                  )
                }
                onExplore={() => undefined}
                onCategory={() => undefined}
              />
            </PreviewCanvas>,
            frameDoc.body,
          )}
      </div>
    </section>
  );
};
