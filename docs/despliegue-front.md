# Despliegue del front en Netlify (staging)

Guía operativa (las decisiones viven en `docs/decisiones.md`). El API va en Railway: ver `docs/backend/despliegue.md`.

## Cómo encajan las piezas

- El navegador solo habla con **su propio origen**: la CSP exige `connect-src 'self'`. Por eso Netlify reenvía `/api/*` al API de Railway como proxy (`scripts/netlify-redirects.mjs` escribe `dist/_redirects` al construir). Así la cookie de sesión queda en el mismo sitio, sin `SameSite=None`.
- Una sola construcción sirve las tres superficies; la superficie sale del host: `app.<dominio>` (panel), `<dominio>` (landing) y `<slug>.<dominio>` (tiendas). Necesitas un dominio propio con **comodín** (`*.<dominio>`) apuntando al sitio de Netlify. Verifica en Netlify que tu plan admite dominios comodín (suelen exigir DNS de Netlify).
- Las imágenes del catálogo salen del CDN o dominio del bucket: su origen entra a la CSP con `VITE_MEDIA_ORIGIN`.

## Variables en Netlify (Site settings → Environment variables)

| Variable | Valor en staging |
|---|---|
| `API_ORIGIN` | `https://<servicio>.up.railway.app` (sin ruta). Sin ella el build falla a propósito |
| `VITE_API_MOCKING` | `false` (un build de producción nunca lleva mocks) |
| `VITE_APP_ENV` | `staging` |
| `VITE_PUBLIC_DOMAIN` / `VITE_PANEL_SUBDOMAIN` | `stg.ejemplo.co` / `app` |
| `VITE_MEDIA_ORIGIN` | el mismo origen que `FILE_PUBLIC_BASE_URL` del API |
| `VITE_TURNSTILE_SITE_KEY` | clave pública de Turnstile |
| `VITE_AUTH_GOOGLE_ENABLED`, `VITE_AUTH_PASSKEY_ENABLED` | `true` solo si el API ya tiene Google y `WEBAUTHN_*` |
| `VITE_AUTH_2FA_ENABLED` | `true` solo si el API tiene `ENCRYPTION_MASTER_KEY` creada y respaldada |

## Variables del API que deben coincidir

`APP_BASE_URL=https://app.<dominio>`, `CORS_ALLOWED_ORIGINS=https://app.<dominio>`, `STORE_PUBLIC_DOMAIN=<dominio>`, `WEBAUTHN_RP_ID=<dominio>`, `WEBAUTHN_ORIGINS=https://app.<dominio>`, `GOOGLE_REDIRECT_URI=https://app.<dominio>/api/v1/auth/google/callback`, `META_REDIRECT_URI=https://app.<dominio>/api/v1/channels/connect/callback` y `FILE_PUBLIC_BASE_URL` igual a `VITE_MEDIA_ORIGIN`.

**`TRUST_PROXY`:** con Netlify delante de Railway hay dos proxies de confianza, así que usa `TRUST_PROXY=2`. Compruébalo: haz dos peticiones desde redes distintas y verifica que los límites por IP no las mezclan. Con un valor equivocado, todo el tráfico cuenta como una sola IP (o se puede falsear).

## Qué verificar después del primer despliegue

1. `https://app.<dominio>/api/v1/...` responde (por ejemplo, el inicio de sesión) y la cookie `__Secure-refresh` queda con `Path=/api/v1/auth`.
2. Una imagen de producto se ve (si no, `VITE_MEDIA_ORIGIN` no coincide con el CDN).
3. El panel recibe eventos en tiempo real (SSE). El proxy de Netlify tiene límite de duración por respuesta: el panel debe reconectar con `Last-Event-ID`; si ves cortes frecuentes, el tiempo real queda en reintentos.
4. Una tienda en `<slug>.<dominio>` carga la tienda y no el panel.
