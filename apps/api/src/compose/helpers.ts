import type { AppConfig } from '../config/env.js';
import type { CaptchaPort, MailPort } from '../modules/auth/application/otpPorts.js';
import type { Clock } from '../modules/auth/application/ports.js';
import { createLogMailAdapter, createOffCaptchaAdapter, createResendMailAdapter, createTurnstileAdapter } from '../modules/auth/infrastructure/adapters.js';
import type { GoogleIdentityPort } from '../modules/auth/application/identityPorts.js';
import { createGoogleIdentity, createUnconfiguredGoogle } from '../modules/auth/infrastructure/googleIdentity.js';
import { createR2FileStorage } from '../infrastructure/files/r2FileStorage.js';
import { createLocalFileStorage } from '../infrastructure/files/localFileStorage.js';
import type { FileStorage } from '../shared/files/storage.js';
import type { HttpClient } from '../shared/http/httpClient.js';


export const selectMail = (config: AppConfig, httpFor: HttpFor): MailPort =>
  config.MAIL_PROVIDER === 'resend' && config.RESEND_API_KEY
    ? createResendMailAdapter({
        apiKey: config.RESEND_API_KEY,
        from: config.MAIL_FROM,
        baseUrl: config.RESEND_BASE_URL,
        http: httpFor('Resend'),
      })
    : createLogMailAdapter();

export const selectCaptcha = (config: AppConfig, httpFor: HttpFor): CaptchaPort =>
  config.CAPTCHA_PROVIDER === 'turnstile' && config.TURNSTILE_SECRET_KEY
    ? createTurnstileAdapter({
        secret: config.TURNSTILE_SECRET_KEY,
        verifyUrl: config.TURNSTILE_VERIFY_URL,
        http: httpFor('Turnstile'),
      })
    : createOffCaptchaAdapter();

/** Sin las tres credenciales (solo desarrollo y pruebas), Google responde 502 en lugar de simularse. */
export const selectGoogle = (config: AppConfig, httpFor: HttpFor, clock: Clock): GoogleIdentityPort =>
  config.GOOGLE_CLIENT_ID && config.GOOGLE_CLIENT_SECRET && config.GOOGLE_REDIRECT_URI
    ? createGoogleIdentity({
        clientId: config.GOOGLE_CLIENT_ID,
        clientSecret: config.GOOGLE_CLIENT_SECRET,
        redirectUri: config.GOOGLE_REDIRECT_URI,
        authUrl: config.GOOGLE_AUTH_URL,
        tokenUrl: config.GOOGLE_TOKEN_URL,
        jwksUrl: config.GOOGLE_JWKS_URL,
        issuer: config.GOOGLE_ISSUER,
        jwksCacheSeconds: config.GOOGLE_JWKS_CACHE_SECONDS,
        http: httpFor('Google'),
        clock,
      })
    : createUnconfiguredGoogle();

/** Almacenamiento de archivos según `FILE_STORAGE_PROVIDER`. Para otro proveedor: un adaptador de `FileStorage` aquí. */
export const selectStorage = (config: AppConfig, httpFor: HttpFor): FileStorage =>
  config.FILE_STORAGE_PROVIDER === 'r2' && config.R2_ACCESS_KEY_ID && config.R2_SECRET_ACCESS_KEY && config.R2_BUCKET && config.FILE_PUBLIC_BASE_URL
    ? createR2FileStorage({
        accessKeyId: config.R2_ACCESS_KEY_ID,
        secretAccessKey: config.R2_SECRET_ACCESS_KEY,
        bucket: config.R2_BUCKET,
        accountId: config.R2_ACCOUNT_ID,
        endpoint: config.R2_ENDPOINT,
        publicBaseUrl: config.FILE_PUBLIC_BASE_URL,
        http: httpFor('R2'),
      })
    : createLocalFileStorage({
        dir: config.FILE_LOCAL_DIR,
        publicBaseUrl: config.FILE_PUBLIC_BASE_URL ?? `http://localhost:${config.PORT}/media`,
      });

export type HttpFor = (provider: string) => HttpClient;

/** Piezas sustituibles: las pruebas inyectan un reloj fijo y adaptadores que no salen a la red. */
export interface ComposeOverrides {
  mail?: MailPort;
  captcha?: CaptchaPort;
  clock?: Clock;
  /** Pruebas: almacenamiento en memoria en lugar del disco. */
  files?: FileStorage;
  /** Pruebas: cliente HTTP por proveedor (por ejemplo, con `fetch` apuntando a un servidor simulado). */
  http?: (provider: string) => HttpClient;
  silent?: boolean;
  /** Quién responde por el bot. Sin esto (hasta B16) nadie responde: el estado del bot se guarda pero no atiende. */
  botResponder?: { available(): boolean };
  /** Pruebas: espera a que terminen los envíos en segundo plano. */
  background?: (task: Promise<void>) => void;
}
