import React, { useRef } from 'react';
import { Icon, IconButton } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';

export const PREVIEW_DEVICES = ['desktop', 'tablet', 'mobile'] as const;
export type AppearancePreviewDevice = (typeof PREVIEW_DEVICES)[number];
export type AppearancePreviewOrientation = 'portrait' | 'landscape';
export const DEFAULT_PREVIEW_DEVICE: AppearancePreviewDevice = 'desktop';
export const DEFAULT_PREVIEW_ORIENTATION: AppearancePreviewOrientation = 'portrait';
/** Dispositivos que se pueden girar (el escritorio no) y su orientación, individual para cada uno. */
export type AppearanceRotatableDevice = Exclude<AppearancePreviewDevice, 'desktop'>;
export type AppearancePreviewOrientations = Readonly<Record<AppearanceRotatableDevice, AppearancePreviewOrientation>>;
export const DEFAULT_PREVIEW_ORIENTATIONS: AppearancePreviewOrientations = {
  tablet: DEFAULT_PREVIEW_ORIENTATION,
  mobile: DEFAULT_PREVIEW_ORIENTATION,
};

export const isPreviewDevice = (value: string | null): value is AppearancePreviewDevice =>
  PREVIEW_DEVICES.some((device) => device === value);
export const isPreviewOrientation = (value: string | null): value is AppearancePreviewOrientation =>
  value === 'portrait' || value === 'landscape';

/** Ancho real, en px, con el que se pinta la tienda en cada dispositivo (sus puntos de corte responden a él). */
export const PREVIEW_DEVICE_WIDTH: Readonly<Record<AppearancePreviewDevice, number>> = {
  desktop: 1280,
  tablet: 768,
  mobile: 375,
};

export const PREVIEW_DEVICE_DIMENSIONS: Readonly<
  Record<Exclude<AppearancePreviewDevice, 'desktop'>, Readonly<Record<AppearancePreviewOrientation, { width: number; height: number }>>>
> = {
  tablet: {
    portrait: { width: 768, height: 1024 },
    landscape: { width: 1024, height: 768 },
  },
  mobile: {
    portrait: { width: 375, height: 812 },
    landscape: { width: 812, height: 375 },
  },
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

/** Selector de las opciones del grupo (atributo ARIA, no texto de la interfaz). */
const RADIO_SELECTOR = '[role="radio"]';

const KEY_STEP: Readonly<Record<string, number>> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

/**
 * Selector del ancho de la vista previa: una opción exclusiva (`radiogroup`) con una sola parada de tabulación y
 * flechas para cambiar. El nombre accesible de cada opción incluye el ancho que simula.
 */
export const AppearanceDeviceControl: React.FC<{
  device: AppearancePreviewDevice;
  onChange: (device: AppearancePreviewDevice) => void;
  /** Orientación de cada dispositivo: girar uno no cambia la de los demás. */
  orientations: AppearancePreviewOrientations;
  /** Girar el dispositivo: se dispara al pulsar de nuevo el icono del dispositivo ya elegido (tablet o móvil). */
  onOrientationChange: (device: AppearanceRotatableDevice, orientation: AppearancePreviewOrientation) => void;
}> = ({ device, onChange, orientations, onOrientationChange }) => {
  const { t } = useTranslation();
  const groupRef = useRef<HTMLDivElement>(null);
  const optionOrientation = (option: AppearancePreviewDevice): AppearancePreviewOrientation =>
    option === 'desktop' ? DEFAULT_PREVIEW_ORIENTATION : orientations[option];
  const orientation = optionOrientation(device);
  const named = (option: AppearancePreviewDevice) => {
    const optionDimensions =
      option === 'desktop' ? { width: PREVIEW_DEVICE_WIDTH.desktop } : PREVIEW_DEVICE_DIMENSIONS[option][optionOrientation(option)];
    const label = t('storeSettings.appearance.previewDeviceNamed', {
      name: t(DEVICE_LABEL[option]),
      width: optionDimensions.width,
    });
    if (option !== device || option === 'desktop') return label;
    const action = t(orientation === 'portrait' ? 'storeSettings.appearance.rotateToLandscape' : 'storeSettings.appearance.rotateToPortrait');
    return `${label}. ${action}`;
  };
  const rotate = () => {
    if (device !== 'desktop') onOrientationChange(device, orientation === 'portrait' ? 'landscape' : 'portrait');
  };

  const select = (index: number) => {
    const next = PREVIEW_DEVICES[(index + PREVIEW_DEVICES.length) % PREVIEW_DEVICES.length];
    if (!next) return;
    onChange(next);
    groupRef.current?.querySelectorAll<HTMLButtonElement>(RADIO_SELECTOR)[PREVIEW_DEVICES.indexOf(next)]?.focus();
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    const current = PREVIEW_DEVICES.indexOf(device);
    if (event.key === 'Home') select(0);
    else if (event.key === 'End') select(PREVIEW_DEVICES.length - 1);
    else if (event.key in KEY_STEP) select(current + (KEY_STEP[event.key] ?? 0));
    else return;
    event.preventDefault();
  };

  return (
    <div className="flex items-center gap-2">
      {/* eslint-disable-next-line jsx-a11y/interactive-supports-focus -- el foco lo llevan los radios (tabindex móvil); el contenedor solo recibe las flechas que suben de ellos */}
      <div
        ref={groupRef}
        role="radiogroup"
        aria-label={t('storeSettings.appearance.previewDeviceGroup')}
        aria-orientation="horizontal"
        onKeyDown={onKeyDown}
        className="flex items-center gap-1 rounded-full border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-1 shadow-sm"
      >
        {PREVIEW_DEVICES.map((option) => {
          const selected = device === option;
          return (
            <IconButton
              key={option}
              size="sm"
              variant={selected ? 'primary' : 'ghost'}
              role="radio"
              aria-checked={selected}
              tabIndex={selected ? 0 : -1}
              aria-label={named(option)}
              onClick={() => (selected && option !== 'desktop' ? rotate() : onChange(option))}
              className={`!min-h-11 !min-w-11 !rounded-full transition-[background-color,color,box-shadow] duration-200 motion-reduce:transition-none ${
                selected ? 'shadow-sm' : 'text-[var(--color-text-muted)] hover:bg-[var(--color-surface)] hover:text-[var(--color-text)]'
              }`}
              tooltipPosition="bottom"
              icon={
                <Icon
                  name={DEVICE_ICON[option]}
                  size={18}
                  strokeWidth={selected ? 2 : 1.75}
                  className={option !== 'desktop' && optionOrientation(option) === 'landscape' ? 'rotate-90' : ''}
                />
              }
            />
          );
        })}
      </div>
    </div>
  );
};
