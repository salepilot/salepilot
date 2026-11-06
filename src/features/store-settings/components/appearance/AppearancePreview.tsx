import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { mapToMoney } from '@/shared/commerce/mappers';
import type { ProductSummary } from '@/shared/commerce/types';
import { useStoreAppearance, type StoreAppearance } from '@/shared/storefront-theme';
import { PolicyHighlight } from '@/shared/ui/commerce/molecules/PolicyHighlight';
import { StoreAnnouncementBar } from '@/shared/ui/commerce/molecules/StoreAnnouncementBar';
import { ProductGrid } from '@/shared/ui/commerce/organisms/ProductGrid';
import { StoreHomeLayout } from '@/shared/ui/commerce/templates/StoreHomeLayout';
import { useAppearanceValue, type SettingsForm } from '../../hooks/useAppearanceValue';
import {
  AppearanceDeviceControl,
  DEFAULT_PREVIEW_DEVICE,
  DEFAULT_PREVIEW_ORIENTATION,
  PREVIEW_DEVICE_DIMENSIONS,
  PREVIEW_DEVICE_WIDTH,
  type AppearancePreviewDevice,
  type AppearancePreviewOrientation,
} from './AppearanceDeviceControl';

export type { AppearancePreviewDevice } from './AppearanceDeviceControl';
export type { AppearancePreviewOrientation } from './AppearanceDeviceControl';

/** Alto mínimo del lienzo cuando la columna es muy baja. */
const MIN_VIEWPORT_HEIGHT_PX = 288;

const SAMPLE_COUNT = 4;
const SAMPLE_BASE_PRICE_COP = 45000;
const SAMPLE_PRICE_STEP_COP = 12000;
const SAMPLE_CATEGORY_COUNT = 3;
const SAMPLE_PRODUCT_IMAGE = 'https://placehold.co/600x600/e0e7ff/1e3a8a?text=Producto';

/** Documento vacío del iframe; sus estilos se copian de la aplicación al cargar. */
const PREVIEW_DOC = '<!doctype html><html lang="es"><head><meta charset="utf-8"></head><body></body></html>';
const STYLE_MARK = 'data-preview-style';
const SCROLLBAR_STYLE_MARK = 'data-preview-scrollbar-style';
const STYLE_SELECTOR = 'style, link[rel="stylesheet"]';
const FORCED_LIGHT_CLASS = 'force-light-theme';
const FALLBACK_LANG = 'es';
const DEVICE_FRAME_INSETS: Readonly<
  Record<AppearancePreviewDevice, Readonly<Record<AppearancePreviewOrientation, { left: number; right: number; top: number; bottom: number }>>>
> = {
  desktop: {
    portrait: { left: 0, right: 0, top: 0, bottom: 0 },
    landscape: { left: 0, right: 0, top: 0, bottom: 0 },
  },
  tablet: {
    portrait: { left: 14, right: 14, top: 14, bottom: 14 },
    landscape: { left: 14, right: 14, top: 14, bottom: 14 },
  },
  mobile: {
    portrait: { left: 12, right: 12, top: 26, bottom: 12 },
    landscape: { left: 26, right: 12, top: 12, bottom: 12 },
  },
};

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

const setPreviewScrollbarsHidden = (doc: Document, hidden: boolean): void => {
  const existingStyle = doc.head.querySelector(`[${SCROLLBAR_STYLE_MARK}]`);
  if (!hidden) {
    existingStyle?.remove();
    return;
  }
  if (existingStyle) return;

  const style = doc.createElement('style');
  style.setAttribute(SCROLLBAR_STYLE_MARK, '');
  style.textContent = `
    html {
      width: 100% !important;
      height: 100% !important;
      overflow: hidden !important;
    }
    body {
      width: 100% !important;
      height: 100% !important;
      min-height: 0 !important;
      overflow-x: hidden !important;
      overflow-y: auto !important;
      overscroll-behavior: contain;
    }
    * {
      -ms-overflow-style: none !important;
      scrollbar-width: none !important;
    }
    *::-webkit-scrollbar {
      display: none !important;
      width: 0 !important;
      height: 0 !important;
    }
  `;
  doc.head.appendChild(style);
};

const scrollPreview = (doc: Document | null, deltaY: number): void => {
  if (!doc) return;
  const scrollTarget = doc.head.querySelector(`[${SCROLLBAR_STYLE_MARK}]`)
    ? doc.body
    : doc.scrollingElement ?? doc.documentElement;
  const maxScroll = Math.max(0, scrollTarget.scrollHeight - scrollTarget.clientHeight);
  const nextScroll = Math.max(0, Math.min(maxScroll, scrollTarget.scrollTop + deltaY));
  scrollTarget.scrollTop = nextScroll;
  if (scrollTarget.scrollTop !== nextScroll) {
    doc.defaultView?.scrollBy(0, deltaY);
  }
};

/** El tema se aplica dentro del iframe cuando el portal ya tiene un elemento real. */
const PreviewCanvas: React.FC<{ appearance: StoreAppearance; children: React.ReactNode }> = ({ appearance, children }) => {
  const canvasRef = useRef<HTMLDivElement>(null);
  useStoreAppearance(canvasRef, appearance);
  const { t } = useTranslation();
  return (
    <div ref={canvasRef} className="force-light-theme min-h-full bg-[var(--color-surface)] text-[var(--color-text)]">
      <StoreAnnouncementBar text={appearance.content.announcement} label={t('storefront.announcement.label')} />
      <div className="p-4 md:p-6">{children}</div>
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
  orientation?: AppearancePreviewOrientation;
  onOrientationChange?: (orientation: AppearancePreviewOrientation) => void;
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
  orientation: controlledOrientation,
  onOrientationChange,
  showDeviceControl = false,
}) => {
  const { t } = useTranslation();
  const { appearance } = useAppearanceValue(form);
  const [internalDevice, setInternalDevice] = useState<AppearancePreviewDevice>(DEFAULT_PREVIEW_DEVICE);
  const device = controlledDevice ?? internalDevice;
  const setDevice = onDeviceChange ?? setInternalDevice;
  const [internalOrientation, setInternalOrientation] = useState<AppearancePreviewOrientation>(DEFAULT_PREVIEW_ORIENTATION);
  const orientation = controlledOrientation ?? internalOrientation;
  const setOrientation = onOrientationChange ?? setInternalOrientation;
  const [frameDoc, setFrameDoc] = useState<Document | null>(null);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const shieldRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const [viewport, setViewport] = useState<{ width: number; height: number } | null>(null);

  // La tienda se pinta al ancho real del dispositivo y se reduce para caber: así sus puntos de corte responden
  // como en un dispositivo de verdad, aunque la columna del editor sea más angosta.
  const dimensions =
    device === 'desktop' ? { width: PREVIEW_DEVICE_WIDTH.desktop, height: 0 } : PREVIEW_DEVICE_DIMENSIONS[device][orientation];
  const frameInsets = DEVICE_FRAME_INSETS[device][orientation];
  const frameWidth = dimensions.width + frameInsets.left + frameInsets.right;
  const frameHeight = dimensions.height + frameInsets.top + frameInsets.bottom;
  const scale = viewport
    ? device === 'desktop'
      ? Math.min(1, viewport.width / frameWidth)
      : Math.min(1, viewport.width / frameWidth, viewport.height / frameHeight)
    : 1;
  const scaleRef = useRef(scale);
  useEffect(() => {
    scaleRef.current = scale;
  }, [scale]);

  useEffect(() => {
    const element = viewportRef.current;
    if (!element || typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(([entry]) => {
      const box = entry?.contentRect;
      if (box) setViewport({ width: box.width, height: Math.max(box.height, MIN_VIEWPORT_HEIGHT_PX) });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const doc = frameRef.current?.contentDocument;
    if (!doc) return;
    copyStylesTo(doc);
    setFrameDoc(doc);
  }, []);

  useEffect(() => {
    if (frameDoc) setPreviewScrollbarsHidden(frameDoc, device !== 'desktop');
  }, [device, frameDoc]);

  // La vista previa no es interactiva: una capa transparente recibe rueda y tacto y los convierte
  // en desplazamiento dentro del iframe, así no se navega ni se agrega al carrito por accidente.
  useEffect(() => {
    const shield = shieldRef.current;
    const viewportElement = viewportRef.current;
    if (!shield || !viewportElement) return undefined;
    let lastTouchY: number | null = null;

    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      scrollPreview(frameRef.current?.contentDocument ?? null, event.deltaY / scaleRef.current);
    };
    const onTouchStart = (event: TouchEvent) => {
      lastTouchY = event.touches[0]?.clientY ?? null;
    };
    const onTouchMove = (event: TouchEvent) => {
      const y = event.touches[0]?.clientY;
      if (lastTouchY === null || y === undefined) return;
      event.preventDefault();
      scrollPreview(frameRef.current?.contentDocument ?? null, (lastTouchY - y) / scaleRef.current);
      lastTouchY = y;
    };

    viewportElement.addEventListener('wheel', onWheel, { passive: false });
    shield.addEventListener('touchstart', onTouchStart, { passive: true });
    shield.addEventListener('touchmove', onTouchMove, { passive: false });
    return () => {
      viewportElement.removeEventListener('wheel', onWheel);
      shield.removeEventListener('touchstart', onTouchStart);
      shield.removeEventListener('touchmove', onTouchMove);
    };
  }, []);

  const handleFrameLoad = () => {
    const doc = frameRef.current?.contentDocument;
    if (!doc) return;
    copyStylesTo(doc);
    setPreviewScrollbarsHidden(doc, device !== 'desktop');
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
          <AppearanceDeviceControl
            device={device}
            onChange={setDevice}
            orientation={orientation}
            onOrientationChange={setOrientation}
          />
        </div>
      )}

      <div ref={viewportRef} className="relative min-h-[18rem] min-w-0 flex-1 overflow-hidden">
        <div
          className={viewport ? 'absolute top-0' : 'mx-auto h-full w-full'}
          {...(viewport
            ? {
                style: {
                  width: frameWidth * scale,
                  height: device === 'desktop' ? viewport.height : frameHeight * scale,
                  left: (viewport.width - frameWidth * scale) / 2,
                  top: device === 'desktop' ? 0 : (viewport.height - frameHeight * scale) / 2,
                },
              }
            : {})}
        >
          {viewport && device !== 'desktop' && (
            <div
              data-preview-device-frame={device}
              aria-hidden="true"
              className={`absolute left-0 top-0 origin-top-left box-border overflow-hidden border-[10px] border-[var(--color-text)] bg-[var(--color-text)] shadow-xl ${
                device === 'tablet' ? 'rounded-[2rem]' : 'rounded-[2.5rem]'
              }`}
              style={{ width: frameWidth, height: frameHeight, transform: `scale(${scale})` }}
            >
              {device === 'mobile' && (
                <>
                  <span
                    className={`absolute z-10 rounded-full bg-[var(--color-surface)] ${
                      orientation === 'portrait'
                        ? 'left-1/2 top-[7px] h-2.5 w-20 -translate-x-1/2'
                        : 'left-[7px] top-1/2 h-20 w-2.5 -translate-y-1/2'
                    }`}
                  />
                  <span
                    className={`absolute z-10 rounded-full bg-[var(--color-text-muted)] ${
                      orientation === 'portrait'
                        ? 'bottom-[7px] left-1/2 h-1 w-10 -translate-x-1/2'
                        : 'right-[7px] top-1/2 h-10 w-1 -translate-y-1/2'
                    }`}
                  />
                </>
              )}
            </div>
          )}
          <iframe
            ref={frameRef}
            title={t('storeSettings.appearance.previewTitle')}
            aria-hidden="true"
            tabIndex={-1}
            srcDoc={PREVIEW_DOC}
            onLoad={handleFrameLoad}
            className={`pointer-events-none bg-[var(--color-surface)] ${
              viewport
                ? device === 'desktop'
                  ? 'absolute left-0 top-0 origin-top-left rounded-2xl border border-[var(--color-border)]'
                  : `absolute origin-top-left ${device === 'tablet' ? 'rounded-[1.4rem]' : 'rounded-[1.8rem]'}`
                : 'h-full min-h-[18rem] w-full rounded-2xl border border-[var(--color-border)]'
            }`}
            {...(viewport
              ? {
                  style:
                    device === 'desktop'
                      ? { width: dimensions.width, height: viewport.height / scale, transform: `scale(${scale})` }
                      : {
                          width: dimensions.width,
                          height: dimensions.height,
                          left: frameInsets.left,
                          top: frameInsets.top,
                        },
                }
              : {})}
          />
          <div
            ref={shieldRef}
            data-preview-scroll-shield=""
            aria-hidden="true"
            className={`absolute inset-0 touch-none ${device === 'mobile' ? 'rounded-[2.5rem]' : device === 'tablet' ? 'rounded-[2rem]' : 'rounded-2xl'}`}
          />
        </div>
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
