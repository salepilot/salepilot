// Shared non-interactive captcha facade (WCAG 2.2 · 3.3.8)
export interface CaptchaVerifyResult {
  success: boolean;
  token?: string | undefined;
}

export async function executeInvisibleCaptcha(): Promise<CaptchaVerifyResult> {
  return { success: true, token: 'mock-captcha-token' };
}
