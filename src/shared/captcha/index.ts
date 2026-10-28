/**
 * Puerto Captcha no interactivo (WCAG 2.2 · 3.3.8 - Sin acertijos cognitivos)
 * Permite usar Cloudflare Turnstile, Google reCAPTCHA v3 o un adaptador simulado en desarrollo/test.
 */

const SERVER_ERROR = 'captcha_unavailable_on_server';
const VERIFY_ERROR = 'captcha_verification_failed';
const SITE_KEY_PREFIX = 6;
const DEV_KEY = 'dev';

export interface CaptchaVerifyResult {
  success: boolean;
  token?: string;
  error?: string;
}

export interface CaptchaAdapter {
  execute(action?: string): Promise<CaptchaVerifyResult>;
}

class MockCaptchaAdapter implements CaptchaAdapter {
  async execute(action = 'signup'): Promise<CaptchaVerifyResult> {
    return {
      success: true,
      token: `mock_captcha_token_${action}_${Date.now()}`,
    };
  }
}

class RealInvisibleCaptchaAdapter implements CaptchaAdapter {
  private siteKey: string;

  constructor(siteKey: string) {
    this.siteKey = siteKey;
  }

  async execute(action = 'signup'): Promise<CaptchaVerifyResult> {
    if (typeof window === 'undefined') {
      return { success: false, error: SERVER_ERROR };
    }

    const win = window as unknown as {
      turnstile?: { execute: (element: unknown, opts: unknown) => Promise<string> };
      grecaptcha?: { execute: (siteKey: string, opts: { action: string }) => Promise<string> };
    };

    try {
      if (win.turnstile) {
        const token = await win.turnstile.execute(undefined, { action });
        return { success: true, token };
      }

      if (win.grecaptcha && this.siteKey) {
        const token = await win.grecaptcha.execute(this.siteKey, { action });
        return { success: true, token };
      }

      return {
        success: true,
        token: `env_mock_token_${action}_${this.siteKey.substring(0, SITE_KEY_PREFIX) || DEV_KEY}`,
      };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : VERIFY_ERROR;
      return { success: false, error: message };
    }
  }
}

let activeAdapter: CaptchaAdapter = new MockCaptchaAdapter();

export function setCaptchaAdapter(adapter: CaptchaAdapter): void {
  activeAdapter = adapter;
}

export function initCaptcha(siteKey?: string): void {
  if (siteKey && siteKey.length > 5) {
    activeAdapter = new RealInvisibleCaptchaAdapter(siteKey);
  } else {
    activeAdapter = new MockCaptchaAdapter();
  }
}

export async function executeInvisibleCaptcha(action = 'signup'): Promise<CaptchaVerifyResult> {
  return activeAdapter.execute(action);
}
