// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { panelOrigin } from '@/shared/navigation';

const withLocation = (url: string, run: () => void) => {
  Object.defineProperty(window, 'location', {
    value: new URL(url),
    writable: true,
    configurable: true,
  });
  run();
};

describe('panelOrigin', () => {
  it('keeps the current origin when the app is already served by the panel host', () => {
    withLocation('http://localhost:3000/landing', () => {
      expect(panelOrigin()).toBe('http://localhost:3000');
    });
    withLocation('http://app.localhost:3000/', () => {
      expect(panelOrigin()).toBe('http://app.localhost:3000');
    });
    withLocation('https://app.salepilot.co/', () => {
      expect(panelOrigin()).toBe('https://app.salepilot.co');
    });
    withLocation('http://127.0.0.1:3000/', () => {
      expect(panelOrigin()).toBe('http://127.0.0.1:3000');
    });
  });

  it('derives the configured panel host from the public landing', () => {
    withLocation('https://salepilot.co/', () => {
      expect(panelOrigin()).toBe('https://app.salepilot.co');
    });
    withLocation('https://www.salepilot.co/landing', () => {
      expect(panelOrigin()).toBe('https://app.salepilot.co');
    });
  });

  it('derives the local panel host without hardcoding it', () => {
    withLocation('http://salepilot.localhost:3000/', () => {
      expect(panelOrigin()).toBe('http://app.localhost:3000');
    });
    withLocation('http://tienda.localhost:3000/producto', () => {
      expect(panelOrigin()).toBe('http://app.localhost:3000');
    });
  });

  it('replaces the subdomain of a custom host and keeps protocol and port', () => {
    withLocation('https://tienda.otro-dominio.com/', () => {
      expect(panelOrigin()).toBe('https://app.otro-dominio.com');
    });
    withLocation('https://otro-dominio.com:8443/', () => {
      expect(panelOrigin()).toBe('https://app.otro-dominio.com:8443');
    });
  });
});
