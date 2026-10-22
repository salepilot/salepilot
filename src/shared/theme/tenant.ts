export type AllowedTenantTypography = 'system' | 'inter' | 'roboto' | 'poppins';

export interface TenantCustomization {
  primaryColor?: string | undefined;
  logoUrl?: string | undefined;
  typography?: AllowedTenantTypography | undefined;
}

const HEX_COLOR_REGEX = /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/;
const ALLOWED_TYPOGRAPHIES: AllowedTenantTypography[] = ['system', 'inter', 'roboto', 'poppins'];

export function validateHexColor(color: string | undefined): string | null {
  if (!color) return null;
  const trimmed = color.trim();
  if (HEX_COLOR_REGEX.test(trimmed)) {
    return trimmed;
  }
  return null;
}

export function validateHttpsUrl(url: string | undefined): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') {
      return parsed.href;
    }
  } catch {
    return null;
  }
  return null;
}

export function validateTypography(font: string | undefined): AllowedTenantTypography {
  if (font && ALLOWED_TYPOGRAPHIES.includes(font as AllowedTenantTypography)) {
    return font as AllowedTenantTypography;
  }
  return 'system';
}

export function applyTenantStyles(customization: TenantCustomization) {
  const root = document.documentElement;

  const validColor = validateHexColor(customization.primaryColor);
  if (validColor) {
    root.style.setProperty('--color-primary', validColor);
    root.style.setProperty('--color-primary-hover', validColor);
  }

  const validFont = validateTypography(customization.typography);
  if (validFont === 'inter') {
    root.style.setProperty('font-family', "'Inter', system-ui, sans-serif");
  } else if (validFont === 'roboto') {
    root.style.setProperty('font-family', "'Roboto', system-ui, sans-serif");
  } else if (validFont === 'poppins') {
    root.style.setProperty('font-family', "'Poppins', system-ui, sans-serif");
  } else {
    root.style.removeProperty('font-family');
  }
}
