import { afterEach, describe, expect, it, vi } from 'vitest';
import { executeInvisibleCaptcha, initCaptcha } from '@/shared/captcha';

const SITE_KEY = '1x00000000000000000000AA';

describe('captcha (Turnstile)', () => {
  afterEach(() => {
    Reflect.deleteProperty(window, 'turnstile');
    initCaptcha();
  });

  it('fails without a token when there is no site key and mocks are not allowed', async () => {
    initCaptcha(undefined, false);
    const result = await executeInvisibleCaptcha('login');
    expect(result.success).toBe(false);
    expect(result.token).toBeUndefined();
  });

  it('uses the simulated adapter only when mocks are allowed', async () => {
    initCaptcha(undefined, true);
    const result = await executeInvisibleCaptcha('login');
    expect(result.success).toBe(true);
  });

  it('returns the Turnstile token and removes the widget', async () => {
    const remove = vi.fn();
    Reflect.set(window, 'turnstile', {
      render: vi.fn((_container: HTMLElement, options: { callback: (token: string) => void; sitekey: string }) => {
        expect(options.sitekey).toBe(SITE_KEY);
        queueMicrotask(() => options.callback('cf-token'));
        return 'widget-1';
      }),
      execute: vi.fn(),
      remove,
    });
    initCaptcha(SITE_KEY, false);
    const result = await executeInvisibleCaptcha('signup');
    expect(result).toEqual({ success: true, token: 'cf-token' });
    expect(remove).toHaveBeenCalledWith('widget-1');
  });

  it('reports a failure when Turnstile raises an error', async () => {
    Reflect.set(window, 'turnstile', {
      render: vi.fn((_container: HTMLElement, options: { 'error-callback': () => void }) => {
        queueMicrotask(() => options['error-callback']());
        return 'widget-2';
      }),
      execute: vi.fn(),
      remove: vi.fn(),
    });
    initCaptcha(SITE_KEY, false);
    const result = await executeInvisibleCaptcha('signup');
    expect(result.success).toBe(false);
    expect(result.token).toBeUndefined();
  });
});
