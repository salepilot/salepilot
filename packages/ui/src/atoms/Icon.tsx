/* eslint-disable @typescript-eslint/no-explicit-any, i18next/no-literal-string */
import React from 'react';
import { Fingerprint, History, Trash2, icons, type LucideIcon, type LucideProps } from 'lucide-react';
import {
  ICON_BASE,
  ICON_DISPLAY_NAME,
  ICON_NUMERIC_SIZES,
  ICON_SIZES,
  ICON_VARIANTS,
} from './atoms.styles';

/**
 * La versión instalada de lucide-react exporta estos iconos con nombre, pero no los incluye en el
 * mapa `icons`. Se registran aquí para que `name="Trash2"` siga siendo tipado y renderice.
 */
const ICON_ALIASES = { Trash2, Fingerprint, History } as const;

export type IconSize = keyof typeof ICON_SIZES | number;
export type IconVariant = keyof typeof ICON_VARIANTS;
export type IconName = keyof typeof icons | keyof typeof ICON_ALIASES;

const resolveIcon = (name: IconName | undefined): LucideIcon | null => {
  if (!name) return null;
  if (name in ICON_ALIASES) return ICON_ALIASES[name as keyof typeof ICON_ALIASES];
  return (icons as Record<string, LucideIcon>)[name] ?? null;
};

export interface IconProps extends Omit<React.SVGProps<SVGSVGElement>, 'size' | 'ref'> {
  /**
   * Componente de icono Lucide pasado directamente (p. ej. `Search`, `LayoutDashboard`, `ShoppingBag`).
   * Permite tree-shaking óptimo al importar solo el icono necesario.
   */
  icon?: LucideIcon | React.ComponentType<LucideProps> | React.ElementType;
  /**
   * Nombre del icono de Lucide en PascalCase (p. ej. `'Search'`, `'Check'`, `'Package'`).
   * Útil para renderizado dinámico según configuración o datos de la API.
   */
  name?: IconName;
  /**
   * Tamaño del icono: tokens predefinidos ('2xs' | 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl') o número en píxeles.
   * Por defecto: 'md' (20 px).
   */
  size?: IconSize;
  /**
   * Variante semántica de color alineada a los design tokens del proyecto.
   * Por defecto: 'default' (hereda el color de texto actual vía `text-current`).
   */
  variant?: IconVariant;
  /**
   * Grosor de línea para el dibujo del trazo. Por defecto: 1.75 (estética minimalista y limpia).
   */
  strokeWidth?: number;
  /**
   * Etiqueta accesible cuando el icono cumple una función semántica independiente.
   * Si se omite, se establece `aria-hidden="true"` automáticamente para evitar ruido en lectores de pantalla.
   */
  'aria-label'?: string;
  /**
   * Título emergente nativo (opcional).
   */
  title?: string;
  /**
   * Clases adicionales de Tailwind para animación, márgenes o efectos.
   */
  className?: string;
}

/**
 * Componente central de iconografía funcional para el Design System.
 *
 * Aplica los principios de Clean UI y minimalismo funcional:
 * 1. Proporciones consistentes ('2xs' = 12px, 'xs' = 14px, 'sm' = 16px, 'md' = 20px, 'lg' = 24px, 'xl' = 32px, '2xl' = 40px, '3xl' = 48px).
 * 2. Grosor de trazo refinado (1.75 por defecto) que reduce la sobrecarga visual.
 * 3. Accesibilidad por diseño (WCAG 2.2 AA): oculta SVGs decorativos por defecto y
 *    habilita role="img" cuando se provee un `aria-label` o `title`.
 */
export const Icon = React.forwardRef<SVGSVGElement, IconProps>(
  (
    {
      icon,
      name,
      size = 'md',
      variant = 'default',
      strokeWidth = 1.75,
      'aria-label': ariaLabel,
      title,
      className = '',
      children,
      ...restProps
    },
    ref
  ) => {
    const ResolvedComponent = icon || resolveIcon(name);

    const isNamedSize = typeof size === 'string' && size in ICON_SIZES;
    const sizeClass = isNamedSize ? ICON_SIZES[size as keyof typeof ICON_SIZES] : '';
    const numericPixelSize =
      typeof size === 'number'
        ? size
        : isNamedSize
        ? ICON_NUMERIC_SIZES[size as keyof typeof ICON_SIZES]
        : 20;

    const variantClass = ICON_VARIANTS[variant] || ICON_VARIANTS.default;
    const hasAccessibleLabel = Boolean(ariaLabel || title);

    const combinedClassName = `${ICON_BASE} ${sizeClass} ${variantClass} ${className}`.trim();

    if (ResolvedComponent) {
      const Component = ResolvedComponent as React.ComponentType<any>;
      return (
        <Component
          ref={ref}
          size={numericPixelSize}
          strokeWidth={strokeWidth}
          className={combinedClassName}
          role={hasAccessibleLabel ? 'img' : undefined}
          aria-label={ariaLabel}
          aria-hidden={hasAccessibleLabel ? undefined : true}
          {...(restProps as LucideProps)}
        >
          {title ? <title>{title}</title> : null}
        </Component>
      );
    }

    if (children) {
      return (
        <svg
          ref={ref}
          width={numericPixelSize}
          height={numericPixelSize}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
          className={combinedClassName}
          role={hasAccessibleLabel ? 'img' : undefined}
          aria-label={ariaLabel}
          aria-hidden={hasAccessibleLabel ? undefined : true}
          {...restProps}
        >
          {title ? <title>{title}</title> : null}
          {children}
        </svg>
      );
    }

    return null;
  }
);

Icon.displayName = ICON_DISPLAY_NAME;
