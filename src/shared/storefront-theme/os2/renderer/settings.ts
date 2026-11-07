import type { StoreAppearanceImage } from '../../appearance.constants';
import { STORE_BANNER_TARGETS, STORE_HERO_VARIANTS, type StoreBannerTarget } from '../../appearance.constants';
import type { SettingRecord, SettingValue } from '../schema/field';
import type { HeroVariant } from './types';

export const readText = (settings: SettingRecord, key: string, fallback = ''): string => {
  const value = settings[key];
  return typeof value === 'string' ? value : fallback;
};

export const readNumber = (settings: SettingRecord, key: string, fallback: number): number => {
  const value = settings[key];
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
};

export const readBoolean = (settings: SettingRecord, key: string, fallback = false): boolean => {
  const value = settings[key];
  return typeof value === 'boolean' ? value : fallback;
};

export const readTextList = (settings: SettingRecord, key: string): readonly string[] => {
  const value = settings[key];
  return Array.isArray(value) && value.every((item): item is string => typeof item === 'string') ? value : [];
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Imagen de apariencia ya validada por forma; si no cumple, la sección se pinta sin imagen. */
export const readImage = (settings: SettingRecord, key: string): StoreAppearanceImage | null => {
  const value = settings[key];
  if (!isRecord(value)) return null;
  const { url, alt, width, height, focalX, focalY } = value;
  if (
    typeof url !== 'string' ||
    typeof alt !== 'string' ||
    typeof width !== 'number' ||
    typeof height !== 'number' ||
    typeof focalX !== 'number' ||
    typeof focalY !== 'number'
  ) {
    return null;
  }
  return { url, alt, width, height, focalX, focalY };
};

export const readHeroVariant = (settings: SettingRecord, fallback: HeroVariant): HeroVariant => {
  const value = readText(settings, 'variant', 'template');
  if (value === 'template') return fallback;
  return isHeroVariant(value) ? value : fallback;
};

const isHeroVariant = (value: string): value is HeroVariant =>
  value !== 'template' && STORE_HERO_VARIANTS.some((variant) => variant === value);

export const readBannerTarget = (settings: SettingRecord, key: string): StoreBannerTarget | null => {
  const value = settings[key];
  if (typeof value !== 'string') return null;
  return STORE_BANNER_TARGETS.find((target) => target === value) ?? null;
};

export const isOneOf = <T extends string>(value: unknown, allowed: readonly T[]): value is T =>
  typeof value === 'string' && allowed.some((candidate) => candidate === value);

export const readSettingValue = (settings: SettingRecord, key: string): SettingValue | undefined => settings[key];
