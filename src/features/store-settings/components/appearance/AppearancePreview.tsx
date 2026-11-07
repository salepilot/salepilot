import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { COP } from '@/shared/commerce';
import { safeExternalUrl } from '@/shared/commerce/policies';
import { env, isMockingEnabled } from '@/shared/config/env';
import { useTranslation } from '@/shared/i18n';
import { panelPath } from '@/shared/navigation';
import {
  STORE_PREVIEW_READY,
  STORE_PREVIEW_SCROLLBARS,
  STORE_PREVIEW_UPDATE,
  buildAppearancePreviewUrl,
  type StoreAppearance,
  type StorePreviewConfig,
} from '@/shared/storefront-theme';
import type { StoreSettings } from '../../api/useStoreSettings';
import { useAppearanceValue, type SettingsForm } from '../../hooks/useAppearanceValue';
import { STORE_PREVIEW_MOCK_PARAM, STORE_PREVIEW_MOCK_VISIBLE } from '../../model/appearancePreview.constants';
import { resolvePreviewAppearanceImages, type LocalPreviewFiles } from '../../model/appearancePreviewImages';
import {
  AppearanceDeviceControl,
  DEFAULT_PREVIEW_DEVICE,
  DEFAULT_PREVIEW_ORIENTATION,
  DEFAULT_PREVIEW_ORIENTATIONS,
  PREVIEW_DEVICE_DIMENSIONS,
  PREVIEW_DEVICE_WIDTH,
  type AppearancePreviewDevice,
  type AppearancePreviewOrientation,
  type AppearancePreviewOrientations,
  type AppearanceRotatableDevice,
} from './AppearanceDeviceControl';

export type { AppearancePreviewDevice } from './AppearanceDeviceControl';
export type { AppearancePreviewOrientation } from './AppearanceDeviceControl';

/** Alto mínimo del lienzo cuando la columna es muy baja. */
const MIN_VIEWPORT_HEIGHT_PX = 288;

/** Solo se embebe la tienda de SalePilot; una URL externa del negocio se queda en la vista previa del panel. */
const isStoreHost = (url: URL): boolean => {
  const host = url.hostname.toLowerCase();
  return host.endsWith(`.${env.VITE_PUBLIC_DOMAIN.toLowerCase()}`) || host.endsWith(`.${env.VITE_LOCAL_DOMAIN.toLowerCase()}`);
};

/** Si el servidor no entrega `publicUrl`, se reconstruye con el slug y el dominio de la superficie. */
const buildStoreUrlFromSlug = (slug: string): string | undefined => {
  if (!slug) return undefined;
  const { protocol, port } = window.location;
  const domain = isMockingEnabled ? env.VITE_LOCAL_DOMAIN : env.VITE_PUBLIC_DOMAIN;
  return `${protocol}//${slug}.${domain}${port ? `:${port}` : ''}`;
};

/** Datos que la tienda de la vista previa recibe del editor, sin guardar nada en el servidor. */
const toPreviewConfig = (settings: StoreSettings, appearance: StoreAppearance): StorePreviewConfig => ({
  appearance,
  businessName: settings.legalData.companyName,
  currency: COP,
  policies: settings.policies,
  policiesVersion: settings.policiesVersion,
  policiesUpdatedAt: settings.policiesUpdatedAt,
  legalData: settings.legalData,
  pqrChannelUrl: settings.pqrChannelUrl,
  termsUrl: settings.termsUrl,
  privacyUrl: settings.privacyUrl,
  assistant: { enabled: settings.assistantEnabled },
});

interface AppearancePreviewProps {
  form: SettingsForm;
  /** Datos del negocio que la tienda de la vista previa usa tal como los entregó el servidor. */
  settings: StoreSettings;
  /** Archivos elegidos y aún no subidos (por URL `blob:`): se leen directamente para no depender de `fetch(blob:)`. */
  localFiles?: LocalPreviewFiles;
  /** Estado del dispositivo controlado por la barra superior del editor. */
  device?: AppearancePreviewDevice;
  onDeviceChange?: (device: AppearancePreviewDevice) => void;
  orientations?: AppearancePreviewOrientations;
  onOrientationChange?: (device: AppearanceRotatableDevice, orientation: AppearancePreviewOrientation) => void;
  /** Muestra el selector dentro de la vista previa (hoja móvil del editor). */
  showDeviceControl?: boolean;
}

/**
 * Vista previa en vivo de la tienda dentro de un iframe.
 *
 * El iframe carga siempre la tienda real (`settings.publicUrl`, o se reconstruye con el slug) con
 * `preview=appearance`; la tienda monta sus mismas páginas y componentes, usa un catálogo de ejemplo y recibe la
 * apariencia sin guardar por `postMessage`. Las imágenes locales se convierten antes de enviarse a `data:` porque un
 * `blob:` del panel no se puede cargar desde otro origen. Al ser un documento propio, `matchMedia`, `innerWidth`,
 * `document.title`, las media queries y el scroll se comportan como en un navegador real; el editor solo cambia el
 * ancho y el alto del iframe y lo escala para que quepa en la columna.
 */
export const AppearancePreview: React.FC<AppearancePreviewProps> = ({
  form,
  settings,
  localFiles,
  device: controlledDevice,
  onDeviceChange,
  orientations: controlledOrientations,
  onOrientationChange,
  showDeviceControl = false,
}) => {
  const { t } = useTranslation();
  const { appearance } = useAppearanceValue(form);
  const [resolvedAppearance, setResolvedAppearance] = useState<StoreAppearance>(appearance);
  const imageCacheRef = useRef(new Map<string, string>());

  // Un `blob:` del panel no se puede cargar en el origen de la tienda: se transforma a `data:` antes de enviarlo.
  useEffect(() => {
    let cancelled = false;
    void resolvePreviewAppearanceImages(appearance, imageCacheRef.current, localFiles).then((resolved) => {
      if (!cancelled) setResolvedAppearance(resolved);
    });
    return () => {
      cancelled = true;
    };
  }, [appearance, localFiles]);

  const config = useMemo(
    // La apariencia del formulario ya incluye el documento OS 2.0 que se está editando: no se reemplaza por el del servidor.
    () => toPreviewConfig(settings, resolvedAppearance),
    [resolvedAppearance, settings],
  );
  const previewTarget = useMemo(() => {
    const panelPreviewUrl = new URL(panelPath.storeAppearancePreview(), window.location.origin).toString();
    const panelPreview = {
      url: buildAppearancePreviewUrl(panelPreviewUrl, window.location.origin),
      origin: window.location.origin,
    };
    const storeUrl = safeExternalUrl(settings.publicUrl) ?? buildStoreUrlFromSlug(settings.slug);
    if (!storeUrl) return panelPreview;
    try {
      const url = new URL(storeUrl);
      if (!isStoreHost(url)) return panelPreview;
      // En el mock, una tienda en borrador solo es visible con el interruptor de desarrollo.
      if (isMockingEnabled && settings.status !== 'published') {
        url.searchParams.set(STORE_PREVIEW_MOCK_PARAM, STORE_PREVIEW_MOCK_VISIBLE);
      }
      return { url: buildAppearancePreviewUrl(url.toString(), window.location.origin), origin: url.origin };
    } catch {
      return panelPreview;
    }
  }, [settings.publicUrl, settings.slug, settings.status]);
  const [internalDevice, setInternalDevice] = useState<AppearancePreviewDevice>(DEFAULT_PREVIEW_DEVICE);
  const device = controlledDevice ?? internalDevice;
  const setDevice = onDeviceChange ?? setInternalDevice;
  const [internalOrientations, setInternalOrientations] = useState<AppearancePreviewOrientations>(DEFAULT_PREVIEW_ORIENTATIONS);
  const orientations = controlledOrientations ?? internalOrientations;
  const setOrientation =
    onOrientationChange ??
    ((target: AppearanceRotatableDevice, next: AppearancePreviewOrientation) =>
      setInternalOrientations((current) => ({ ...current, [target]: next })));
  const orientation = device === 'desktop' ? DEFAULT_PREVIEW_ORIENTATION : orientations[device];
  const frameRef = useRef<HTMLIFrameElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const [viewport, setViewport] = useState<{ width: number; height: number } | null>(null);
  const [readyUrl, setReadyUrl] = useState<string | null>(null);
  const configRef = useRef(config);
  const frameReadyRef = useRef<string | null>(null);

  useEffect(() => {
    configRef.current = config;
  }, [config]);

  const sendConfig = useCallback(() => {
    const frameWindow = frameRef.current?.contentWindow;
    if (!frameWindow) return;
    frameWindow.postMessage({ type: STORE_PREVIEW_UPDATE, config: configRef.current }, previewTarget.origin);
  }, [previewTarget.origin]);

  const sendScrollbarMode = useCallback(() => {
    const frameWindow = frameRef.current?.contentWindow;
    if (!frameWindow) return;
    frameWindow.postMessage(
      { type: STORE_PREVIEW_SCROLLBARS, hidden: device !== 'desktop' },
      previewTarget.origin,
    );
  }, [device, previewTarget.origin]);

  // El documento de la vista previa avisa cuando ya escucha. Así la primera apariencia no se pierde aunque el
  // `onLoad` del iframe llegue antes de que React monte el manejador del mensaje dentro del documento.
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== previewTarget.origin) return;
      if (event.source !== frameRef.current?.contentWindow) return;
      const data: unknown = event.data;
      if (typeof data !== 'object' || data === null) return;
      if (!('type' in data)) return;
      if (data.type !== STORE_PREVIEW_READY) return;
      frameReadyRef.current = previewTarget.url;
      setReadyUrl(previewTarget.url);
      sendConfig();
      sendScrollbarMode();
    };

    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [previewTarget.origin, previewTarget.url, sendConfig, sendScrollbarMode]);

  useEffect(() => {
    if (frameReadyRef.current === previewTarget.url) sendConfig();
  }, [config, previewTarget.url, sendConfig]);

  useEffect(() => {
    if (frameReadyRef.current === previewTarget.url) sendScrollbarMode();
  }, [device, previewTarget.url, sendScrollbarMode]);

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

  // La tienda se pinta al ancho real del dispositivo y se reduce para caber: así sus puntos de corte responden
  // como en un dispositivo de verdad, aunque la columna del editor sea más angosta.
  const dimensions =
    device === 'desktop' ? { width: PREVIEW_DEVICE_WIDTH.desktop, height: 0 } : PREVIEW_DEVICE_DIMENSIONS[device][orientation];
  const previewWidth = dimensions.width;
  const previewHeight = dimensions.height;
  const scale = viewport
    ? device === 'desktop'
      ? Math.min(1, viewport.width / previewWidth)
      : Math.min(1, viewport.width / previewWidth, viewport.height / previewHeight)
    : 1;
  const isFrameReady = readyUrl === previewTarget.url;

  return (
    <section aria-label={t('storeSettings.appearance.previewTitle')} className="flex h-full min-h-0 flex-col gap-2">
      {showDeviceControl && (
        <div className="flex justify-end">
          <AppearanceDeviceControl
            device={device}
            onChange={setDevice}
            orientations={orientations}
            onOrientationChange={setOrientation}
          />
        </div>
      )}

      <div className="flex items-center justify-center">
        {device === 'desktop' ? (
          <span
            data-preview-device-size=""
            className="rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1 font-mono text-xs tabular-nums text-[var(--color-text-muted)]"
          >
            {t('storeSettings.appearance.previewDeviceWidth', { width: dimensions.width })}
          </span>
        ) : (
          <button
            type="button"
            data-preview-device-size=""
            aria-label={t(
              orientation === 'portrait'
                ? 'storeSettings.appearance.rotateToLandscape'
                : 'storeSettings.appearance.rotateToPortrait',
            )}
            aria-live="polite"
            aria-atomic="true"
            className="rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1 font-mono text-xs tabular-nums text-[var(--color-text-muted)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--state-focus-ring-color)]"
            onClick={() => setOrientation(device, orientation === 'portrait' ? 'landscape' : 'portrait')}
          >
            {t('storeSettings.appearance.previewDeviceDimensions', {
              width: dimensions.width,
              height: dimensions.height,
            })}
          </button>
        )}
      </div>

      <div ref={viewportRef} className="relative min-h-[18rem] min-w-0 flex-1 overflow-hidden">
        <div
          className={viewport ? 'absolute top-0' : 'mx-auto h-full w-full'}
          {...(viewport
            ? {
                style: {
                  width: previewWidth * scale,
                  height: device === 'desktop' ? viewport.height : previewHeight * scale,
                  left: (viewport.width - previewWidth * scale) / 2,
                  top: device === 'desktop' ? 0 : (viewport.height - previewHeight * scale) / 2,
                },
              }
            : {})}
        >
          <iframe
            ref={frameRef}
            title={t('storeSettings.appearance.previewTitle')}
            aria-hidden="true"
            tabIndex={-1}
            src={previewTarget.url}
            className={`absolute left-0 top-0 origin-top-left bg-[var(--color-surface)] ${
              viewport
                ? device === 'desktop'
                  ? 'rounded-2xl border border-[var(--color-border)]'
                  : 'rounded-lg border border-[var(--color-border)]'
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
                          transform: `scale(${scale})`,
                        },
                }
              : {})}
          />
          {!isFrameReady && (
            <div
              aria-hidden="true"
              className="absolute inset-0 animate-pulse rounded-2xl bg-[var(--color-surface-subtle)]"
              data-preview-loading=""
            />
          )}
        </div>
      </div>
    </section>
  );
};
