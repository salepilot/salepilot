import { describe, it, expect } from 'vitest';
import {
  applyTenantStyles,
  resetTenantStyles,
  validateHexColor,
  validateHttpsUrl,
  validateTypography,
} from '@/shared/theme/tenant';

describe('Tenant Customization Validation Tests', () => {
  it('accepts valid 6-digit and 3-digit hex colors', () => {
    expect(validateHexColor('#4F46E5')).toBe('#4F46E5');
    expect(validateHexColor('#fff')).toBe('#fff');
  });

  it('rejects invalid color strings or CSS injections', () => {
    expect(validateHexColor('red')).toBeNull();
    expect(validateHexColor('javascript:alert(1)')).toBeNull();
    expect(validateHexColor('expression(alert(1))')).toBeNull();
    expect(validateHexColor('rgb(255, 0, 0)')).toBeNull();
    expect(validateHexColor('#GGGGGG')).toBeNull();
  });

  it('accepts only secure HTTPS URLs for tenant logo', () => {
    expect(validateHttpsUrl('https://empresa.com/logo.png')).toBe('https://empresa.com/logo.png');
    expect(validateHttpsUrl('http://insecure.com/logo.png')).toBeNull();
    expect(validateHttpsUrl('javascript:alert(1)')).toBeNull();
    expect(validateHttpsUrl('data:image/png;base64,123')).toBeNull();
  });

  it('restricts typography to allowed tenant fonts and falls back to system', () => {
    expect(validateTypography('inter')).toBe('inter');
    expect(validateTypography('roboto')).toBe('roboto');
    expect(validateTypography('poppins')).toBe('poppins');
    expect(validateTypography('comic-sans')).toBe('system');
    expect(validateTypography('Times New Roman')).toBe('system');
  });

  it('applies primary and accent colors to the store scope without touching the app theme', () => {
    const storeTheme = document.createElement('div');

    applyTenantStyles(
      { primaryColor: '#ff0000', secondaryColor: '#00ff00', typography: 'system' },
      storeTheme
    );

    expect(storeTheme.style.getPropertyValue('--primary-color')).toBe('#ff0000');
    expect(storeTheme.style.getPropertyValue('--secondary-color')).toBe('#00ff00');
    expect(storeTheme.style.getPropertyValue('--primary-color-hover')).not.toBe('');
    expect(storeTheme.style.getPropertyValue('--primary-color-contrast')).not.toBe('');
    expect(document.documentElement.style.getPropertyValue('--primary-color')).not.toBe('#ff0000');

    resetTenantStyles(storeTheme);

    expect(storeTheme.style.getPropertyValue('--primary-color')).toBe('');
    expect(storeTheme.style.getPropertyValue('--secondary-color')).toBe('');
  });
});
