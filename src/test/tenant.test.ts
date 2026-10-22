import { describe, it, expect } from 'vitest';
import { validateHexColor, validateHttpsUrl, validateTypography } from '@/shared/theme/tenant';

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
});
