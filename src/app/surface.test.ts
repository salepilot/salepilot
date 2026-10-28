import { describe, it, expect } from 'vitest';
import { resolveSurface } from './surface';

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

  it('resolves the public marketing host before the store wildcard', () => {
    expect(resolveSurface('salepilot.co')).toBe('marketing');
    expect(resolveSurface('www.salepilot.co')).toBe('marketing');
    expect(resolveSurface('salepilot.localhost:3000')).toBe('marketing');
  });

  it('keeps localhost dashboard at root and exposes marketing at /landing', () => {
    expect(resolveSurface('localhost:3000')).toBe('panel');
    expect(resolveSurface('localhost:3000', undefined, '/landing')).toBe('marketing');
    expect(resolveSurface('127.0.0.1:3000', undefined, '/landing/')).toBe('marketing');
    expect(resolveSurface('app.localhost', undefined, '/landing')).toBe('panel');
  });

  it('defaults unrecognized hosts to panel and never store', () => {
    expect(resolveSurface('random-domain.com')).toBe('panel');
    expect(resolveSurface('admin.internal.net')).toBe('panel');
    expect(resolveSurface('')).toBe('panel');
  });

  it('respects custom configuration passed to resolveSurface', () => {
    const customConfig = {
      panelHosts: ['admin.custom.com'],
      marketingHosts: ['www.custom.com'],
      storeHostPatterns: ['*.custom.com'],
    };

    expect(resolveSurface('admin.custom.com', customConfig)).toBe('panel');
    expect(resolveSurface('www.custom.com', customConfig)).toBe('marketing');
    expect(resolveSurface('tienda.custom.com', customConfig)).toBe('store');
    expect(resolveSurface('localhost', customConfig)).toBe('panel');
  });
});
