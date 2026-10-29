import { describe, it, expect } from 'vitest';
import { resolveSurface, DEFAULT_SURFACE_CONFIG } from './surface';

describe('resolveSurface', () => {
  it('resolves panel for localhost, 127.0.0.1 and app.salepilot.co', () => {
    expect(resolveSurface('localhost')).toBe('panel');
    expect(resolveSurface('127.0.0.1')).toBe('panel');
    expect(resolveSurface('localhost:3000')).toBe('panel');
    expect(resolveSurface('app.salepilot.co')).toBe('panel');
    expect(resolveSurface('app.localhost')).toBe('panel');
  });

  it('resolves store for wildcard subdomain matches', () => {
    expect(resolveSurface('mitienda.localhost')).toBe('store');
    expect(resolveSurface('mitienda.localhost:3000')).toBe('store');
    expect(resolveSurface('calzado-demo.salepilot.co')).toBe('store');
  });

  it('defaults unrecognized hosts to panel and never store', () => {
    expect(resolveSurface('random-domain.com')).toBe('panel');
    expect(resolveSurface('admin.internal.net')).toBe('panel');
    expect(resolveSurface('')).toBe('panel');
  });

  it('respects custom configuration passed to resolveSurface', () => {
    const customConfig = {
      panelHosts: ['admin.custom.com'],
      storeHostPatterns: ['*.custom.com'],
    };

    expect(resolveSurface('admin.custom.com', customConfig)).toBe('panel');
    expect(resolveSurface('tienda.custom.com', customConfig)).toBe('store');
    expect(resolveSurface('localhost', customConfig)).toBe('panel');
  });
});
