import React, { useRef } from 'react';
import { Icon, IconButton } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';

export const PREVIEW_DEVICES = ['desktop', 'tablet', 'mobile'] as const;
export type AppearancePreviewDevice = (typeof PREVIEW_DEVICES)[number];
export const DEFAULT_PREVIEW_DEVICE: AppearancePreviewDevice = 'desktop';

export const isPreviewDevice = (value: string | null): value is AppearancePreviewDevice =>
  PREVIEW_DEVICES.some((device) => device === value);

/** Ancho real, en px, con el que se pinta la tienda en cada dispositivo (sus puntos de corte responden a él). */
export const PREVIEW_DEVICE_WIDTH: Readonly<Record<AppearancePreviewDevice, number>> = {
  desktop: 1280,
  tablet: 768,
  mobile: 375,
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
 * flechas para cambiar. El nombre accesible de cada opción incluye el ancho que simula; desde `sm` también se ve.
 */
export const AppearanceDeviceControl: React.FC<{
  device: AppearancePreviewDevice;
  onChange: (device: AppearancePreviewDevice) => void;
}> = ({ device, onChange }) => {
  const { t } = useTranslation();
  const groupRef = useRef<HTMLDivElement>(null);
  const named = (option: AppearancePreviewDevice) =>
    t('storeSettings.appearance.previewDeviceNamed', { name: t(DEVICE_LABEL[option]), width: PREVIEW_DEVICE_WIDTH[option] });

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
              onClick={() => onChange(option)}
              className={`!rounded-full transition-[background-color,color,box-shadow] duration-200 motion-reduce:transition-none ${
                selected ? 'shadow-sm' : 'text-[var(--color-text-muted)] hover:bg-[var(--color-surface)] hover:text-[var(--color-text)]'
              }`}
              icon={<Icon name={DEVICE_ICON[option]} size={18} strokeWidth={selected ? 2 : 1.75} />}
            />
          );
        })}
      </div>
      <span
        aria-hidden="true"
        className="hidden items-center gap-1.5 whitespace-nowrap text-xs text-[var(--color-text-muted)] sm:flex"
      >
        <span className="font-semibold text-[var(--color-text)]">{t(DEVICE_LABEL[device])}</span>
        <span className="rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-1.5 py-0.5 font-mono text-[10px] tabular-nums">
          {t('storeSettings.appearance.previewDeviceWidth', { width: PREVIEW_DEVICE_WIDTH[device] })}
        </span>
      </span>
    </div>
  );
};
