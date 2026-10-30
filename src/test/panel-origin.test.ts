// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { marketingOrigin, panelOrigin } from '@/shared/navigation';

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

describe('marketingOrigin', () => {
  it('uses the public domain from the production panel', () => {
    withLocation('https://app.salepilot.co/', () => {
      expect(marketingOrigin()).toBe('https://salepilot.co');
    });
  });

  it('keeps the current origin on the marketing host and on localhost', () => {
    withLocation('https://salepilot.co/terminos', () => {
      expect(marketingOrigin()).toBe('https://salepilot.co');
    });
    withLocation('https://www.salepilot.co/privacidad', () => {
      expect(marketingOrigin()).toBe('https://www.salepilot.co');
    });
    withLocation('http://localhost:3000/', () => {
      expect(marketingOrigin()).toBe('http://localhost:3000');
    });
    withLocation('http://salepilot.localhost:3000/', () => {
      expect(marketingOrigin()).toBe('http://salepilot.localhost:3000');
    });
  });

  it('derives the local marketing host from the local panel', () => {
    withLocation('http://app.localhost:3000/', () => {
      expect(marketingOrigin()).toBe('http://salepilot.localhost:3000');
    });
  });

  it('derives the public marketing host from a store', () => {
    withLocation('https://tienda.salepilot.co/', () => {
      expect(marketingOrigin()).toBe('https://salepilot.co');
    });
    withLocation('http://tienda.localhost:3000/', () => {
      expect(marketingOrigin()).toBe('http://salepilot.localhost:3000');
    });
  });

  it('keeps the current origin on cloud previews and IPs', () => {
    withLocation('https://salepilot-abc.run.app/terminos', () => {
      expect(marketingOrigin()).toBe('https://salepilot-abc.run.app');
    });
    withLocation('http://127.0.0.1:3000/', () => {
      expect(marketingOrigin()).toBe('http://127.0.0.1:3000');
    });
  });
});
