import { z } from 'zod';
import { newId } from '../../../shared/ids.js';
import { UpstreamError, type HttpClient } from '../../../shared/http/httpClient.js';
import type { CaptchaPort, MailPort } from '../application/otpPorts.js';

/** Nombres de rol en los correos; el panel los llama igual («Visualizador» en vez de «viewer»). */
const ROLE_LABELS = { admin: 'administrador', agent: 'agente', viewer: 'visualizador' } as const;

/** Solo para desarrollo: imprime el contenido del correo en la salida de error. La configuración lo prohíbe en producción. */
export const createLogMailAdapter = (): MailPort => {
  const write = (line: string): void => {
    process.stderr.write(`[correo de desarrollo] ${line}\n`);
  };
  return {
    sendOrderReceipt: async ({ to, subject, text }) => {
      write(`Para ${to}: ${subject}\n${text}`);
    },
    sendStoreNotice: async ({ to, subject, text }) => {
      write(`Para ${to}: ${subject}\n${text}`);
    },
    sendPlatformNotice: async ({ to, subject, text }) => {
      write(`Para ${to}: ${subject}\n${text}`);
    },
    sendLoginCode: async ({ to, code, expiresInMinutes }) => {
      write(`Para ${to}: código de acceso ${code} (vence en ${expiresInMinutes} min)`);
    },
    sendSignupCode: async ({ to, code, expiresInMinutes }) => {
      write(`Para ${to}: código de registro ${code} (vence en ${expiresInMinutes} min)`);
    },
    sendPasswordReset: async ({ to, code, resetUrl, expiresInMinutes }) => {
      write(`Para ${to}: restablecer contraseña. Enlace ${resetUrl} o código ${code} (vence en ${expiresInMinutes} min)`);
    },
    sendTeamInvitation: async ({ to, inviterName, businessName, role, acceptUrl, expiresInDays }) => {
      write(`Para ${to}: ${inviterName} te invita a ${businessName} como ${ROLE_LABELS[role]}. Enlace ${acceptUrl} (vence en ${expiresInDays} días)`);
    },
  };
};

export interface ResendOptions {
  apiKey: string;
  from: string;
  /** `https://api.resend.com` o un servidor simulado. */
  baseUrl: string;
  http: HttpClient;
}

/**
 * Envío por la API de Resend. Los errores solo conservan el estado HTTP: la respuesta puede traer datos personales.
 * Cada envío lleva `Idempotency-Key`, así reintentar tras un error de red o un 5xx nunca duplica el correo.
 */
export const createResendMailAdapter = (options: ResendOptions): MailPort => {
  const url = `${options.baseUrl.replace(/\/+$/, '')}/emails`;
  const send = async (to: string, subject: string, text: string): Promise<void> => {
    const response = await options.http.request({
      method: 'POST',
      url,
      headers: {
        authorization: `Bearer ${options.apiKey}`,
        'content-type': 'application/json',
        'idempotency-key': newId('mail'),
      },
      body: JSON.stringify({ from: options.from, to: [to], subject, text }),
      idempotent: true,
    });
    if (!response.ok) {
      throw new UpstreamError('Resend', 'status', response.status);
    }
  };
  return {
    sendOrderReceipt: ({ to, subject, text }) => send(to, subject, text),
    sendStoreNotice: ({ to, subject, text }) => send(to, subject, text),
    sendPlatformNotice: ({ to, subject, text }) => send(to, subject, text),
    sendLoginCode: ({ to, code, expiresInMinutes }) =>
      send(
        to,
        'Tu código de acceso a SalePilot',
        `Tu código es ${code}. Vence en ${expiresInMinutes} minutos. Si no lo pediste, ignora este correo.`,
      ),
    sendSignupCode: ({ to, code, expiresInMinutes }) =>
      send(
        to,
        'Tu código para crear tu cuenta en SalePilot',
        `Tu código es ${code}. Vence en ${expiresInMinutes} minutos. Si no lo pediste, ignora este correo.`,
      ),
    sendPasswordReset: ({ to, code, resetUrl, expiresInMinutes }) =>
      send(
        to,
        'Restablece tu contraseña de SalePilot',
        `Abre este enlace para elegir una contraseña nueva: ${resetUrl}\n\nO usa el código ${code}. Vence en ${expiresInMinutes} minutos. Si no lo pediste, ignora este correo.`,
      ),
    sendTeamInvitation: ({ to, inviterName, businessName, role, acceptUrl, expiresInDays }) =>
      send(
        to,
        `${inviterName} te invita a ${businessName} en SalePilot`,
        `${inviterName} te invitó a unirte a ${businessName} como ${ROLE_LABELS[role]}.\n\nAcepta la invitación aquí: ${acceptUrl}\n\nEl enlace vence en ${expiresInDays} días. Si no esperabas esta invitación, ignora este correo.`,
      ),
  };
};

/** Solo para desarrollo y pruebas: acepta cualquier token. La configuración lo prohíbe en producción. */
export const createOffCaptchaAdapter = (): CaptchaPort => ({ verify: async () => true });

const turnstileResponse = z.object({ success: z.boolean() });

export interface TurnstileOptions {
  secret: string;
  /** Dirección de `siteverify` o un servidor simulado. */
  verifyUrl: string;
  http: HttpClient;
}

/** Cloudflare Turnstile. Falla cerrado: un error de red, de tiempo o una respuesta rara cuentan como captcha no válido. */
export const createTurnstileAdapter = (options: TurnstileOptions): CaptchaPort => ({
  verify: async (token, remoteIp) => {
    try {
      const body = new URLSearchParams({ secret: options.secret, response: token });
      if (remoteIp) {
        body.set('remoteip', remoteIp);
      }
      // Sin reintentos: es una verificación interactiva y la persona espera; un token se verifica una sola vez.
      const response = await options.http.request({ method: 'POST', url: options.verifyUrl, body, retries: 0 });
      return response.ok && turnstileResponse.parse(response.json()).success;
    } catch {
      return false;
    }
  },
});
