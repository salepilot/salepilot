import { STOREFRONT_LAYOUTS, isAccessibleAccent, isAccessiblePrimary, sectionsForAppearance } from '@/shared/storefront-theme';
import type { AppearanceStyle } from '../api/useAppearanceSuggestions';
import type { AppearanceFormValue } from './appearanceForm';

/** Lo que una propuesta cambiaría respecto del borrador, ya en términos que se puedan mostrar. */
export type StyleChangeKey = 'template' | 'layout' | 'primary' | 'accent' | 'font' | 'radius' | 'density' | 'hero' | 'sectionsOn' | 'sectionsOff';

export interface StyleChange {
  key: StyleChangeKey;
  /** Valores sin traducir: el código o el color; la pantalla los convierte en texto. */
  values: readonly string[];
}

const colorIsSafe = (style: AppearanceStyle): boolean =>
  isAccessiblePrimary(style.colors.primary) && (style.colors.accent === null || isAccessibleAccent(style.colors.accent));

/**
 * Aplica una propuesta al borrador. Solo toca los valores curados (plantilla, colores, tipografía, forma, densidad,
 * portada y secciones activas): los textos, las imágenes y las políticas nunca cambian. Si los colores propuestos no
 * cumplen el contraste AA se conservan los actuales, y las secciones obligatorias de la plantilla siempre quedan activas.
 */
export const applyStyle = (current: AppearanceFormValue, style: AppearanceStyle): AppearanceFormValue => {
  const previous = new Map(current.sections.map((section) => [section.key, section.enabled]));
  const proposed = new Map(style.sections.map((section) => [section.key, section.enabled]));
  const layoutId = style.layoutId ?? current.layoutId;
  const templateId = style.layoutId ? STOREFRONT_LAYOUTS[style.layoutId].legacyTemplateId : current.layoutId ? current.templateId : style.templateId;
  const targetAppearance = { ...current, templateId, ...(layoutId ? { layoutId } : {}) };
  const sections = sectionsForAppearance(targetAppearance).map(({ key, required, enabledByDefault }) => ({
    key,
    enabled: required || (proposed.get(key) ?? previous.get(key) ?? enabledByDefault),
  }));
  return {
    ...current,
    templateId,
    ...(layoutId ? { layoutId } : {}),
    colors: colorIsSafe(style) ? style.colors : current.colors,
    fontPairId: style.fontPairId,
    radius: style.radius,
    density: style.density,
    heroVariant: layoutId ? current.heroVariant : style.heroVariant,
    sections,
  };
};

/** Diferencias entre el borrador y lo que quedaría al aplicar la propuesta (vacío = no cambia nada). */
export const describeStyleChanges = (current: AppearanceFormValue, style: AppearanceStyle): StyleChange[] => {
  const next = applyStyle(current, style);
  const changes: StyleChange[] = [];
  if (next.layoutId !== current.layoutId && next.layoutId) changes.push({ key: 'layout', values: [next.layoutId] });
  if (!next.layoutId && next.templateId !== current.templateId) changes.push({ key: 'template', values: [next.templateId] });
  if (next.colors.primary !== current.colors.primary) changes.push({ key: 'primary', values: [next.colors.primary] });
  if (next.colors.accent !== current.colors.accent) changes.push({ key: 'accent', values: [next.colors.accent ?? ''] });
  if (next.fontPairId !== current.fontPairId) changes.push({ key: 'font', values: [next.fontPairId] });
  if (next.radius !== current.radius) changes.push({ key: 'radius', values: [next.radius] });
  if (next.density !== current.density) changes.push({ key: 'density', values: [next.density] });
  if (!next.layoutId && next.heroVariant !== current.heroVariant) changes.push({ key: 'hero', values: [next.heroVariant] });

  const before = new Map(current.sections.map((section) => [section.key, section.enabled]));
  const turnedOn = next.sections.filter((section) => section.enabled && before.get(section.key) !== true).map((section) => section.key);
  const turnedOff = next.sections.filter((section) => !section.enabled && before.get(section.key) === true).map((section) => section.key);
  if (turnedOn.length > 0) changes.push({ key: 'sectionsOn', values: turnedOn });
  if (turnedOff.length > 0) changes.push({ key: 'sectionsOff', values: turnedOff });
  return changes;
};
