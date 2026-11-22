# Modelo de Amenazas y Seguridad del Front-End (Sesión 15)

## 1. Introducción y Alcance
Este documento detalla el modelo de amenazas, la estrategia de defensa en profundidad y los controles de seguridad implementados en el front-end de SalePilot (tanto para el panel de administración en `/admin/*` como para la tienda pública y asistente).

## 2. Dominios Permitidos para Conexión (CSP Connect Whitelist)
- **API Backend**: `'self'`, `https://api.salepilot.ai`, `wss://ws.salepilot.ai`
- **Captcha (reCAPTCHA Enterprise / No interactivo)**: `https://www.google.com/recaptcha/`, `https://www.gstatic.com/recaptcha/`
- **Analítica (si aceptada)**: `https://region1.google-analytics.com`, `https://region1.analytics.google.com`
- **Pasarela de Pagos (Hosted Redirect)**: `https://checkout.stripe.com`, `https://pay.payu.com`
- **CDN de Imágenes / Catálogo**: `https://images.unsplash.com`, `https://cdn.shopify.com`, `https://res.cloudinary.com`

---

## 3. Matriz de Amenazas y Mitigaciones

### A. Cross-Site Scripting (XSS)
- **Amenaza**: Inyección de scripts maliciosos a través de nombres de clientes, notas, mensajes de chat o descripciones de productos externas.
- **Mitigación**:
  - Renderizado por defecto de todo texto de usuario como texto plano (React escapa automáticamente).
  - Uso exclusivo del componente `SafeHtml` para descripciones de catálogo externas, aplicando una lista blanca estricta de etiquetas (`p`, `br`, `ul`, `li`, `strong`, `em`, `a`, `img`) y saneamiento de atributos de eventos (`on*`) y protocolos peligrosos (`javascript:`).
  - Integración de una política estricta de **Trusted Types** (`salepilot-safe-html`) requerida por la CSP (`require-trusted-types-for 'script'`).
  - Validación de enlaces externos (`rel="noopener noreferrer"` y restricción estricta de protocolos permitidos: `http`, `https`, `tel`, `mailto`).

### B. Robo de Tokens y Credenciales (Token Theft)
- **Amenaza**: Exfiltración de tokens de sesión mediante XSS o almacenamiento inseguro.
- **Mitigación**:
  - El Access Token de autenticación vive **únicamente en memoria** (estado voluminoso del cliente HTTP/contexto), nunca en `localStorage`, `sessionStorage` ni cookies accesibles por JS.
  - El Refresh Token se almacena en cookies con atributos `HttpOnly`, `Secure` y `SameSite=Strict`.
  - Cero persistencia de PII (datos personales) en el almacenamiento local.

### C. Clickjacking e Inyección de Marcos (Clickjacking / Frame Injection)
- **Amenaza**: Incrustación de la aplicación en sitios maliciosos de terceros para engañar al usuario.
- **Mitigación**:
  - Cabecera CSP y directiva `frame-ancestors 'none'` que impide que la aplicación sea embebida en iframes de otros dominios.

### D. Open Redirect y Redirecciones Abiertas
- **Amenaza**: Redirigir a los usuarios tras la autenticación o checkout a sitios externos maliciosos.
- **Mitigación**:
  - Validación estricta de URLs de redirección (solo rutas internas relativas o dominios explícitos en lista blanca para pasarelas de pago y portales alojados).
  - Rechazo automático de URLs que comiencen con protocolos no seguros o dominios externos no autorizados.

### E. Fuga de Datos entre Tenants en Caché (Cross-Tenant Cache Leak)
- **Amenaza**: Exposición de datos de un negocio a usuarios de otro negocio mediante almacenamiento en caché compartido.
- **Mitigación**:
  - Aislamiento de tenants por ID opacos (`tenantId`, `cartId`, `checkoutId`) con caducidad estricta.
  - Uso de `sessionStorage` únicamente para borradores efímeros e IDs opacos (como `checkoutId` y su clave de idempotencia), eliminados al cerrar la sesión o pestaña.
  - Cero persistencia de entitlements o estado de suscripción en el navegador; la fuente de verdad absoluta es el backend.

### F. Dependencias Comprometidas y Supply Chain Attacks
- **Amenaza**: Inclusión de paquetes npm maliciosos con vulnerabilidades de seguridad.
- **Mitigación**:
  - Verificación de auditoría de paquetes en CI (`npm audit`).
  - Bloqueo mediante `package-lock.json` obligatorio con versiones fijadas.
  - Generación de SBOM (Software Bill of Materials) y escaneo continuo mediante Dependabot/Renovate.
  - Revisión estricta de licencias y ausencia absoluta de mapas de código fuente públicos (`sourcemap: false`) en compilaciones de producción.

---

## 4. Política de Seguridad de Contenido (CSP) Estricta

```http
default-src 'self';
script-src 'self' https://www.google.com/recaptcha/ https://www.gstatic.com/recaptcha/;
style-src 'self';
img-src 'self' data: https://images.unsplash.com https://cdn.shopify.com https://res.cloudinary.com;
media-src 'self' https://api.salepilot.ai;
font-src 'self';
connect-src 'self' https://api.salepilot.ai wss://ws.salepilot.ai https://region1.google-analytics.com;
frame-src https://www.google.com/recaptcha/;
frame-ancestors 'none';
base-uri 'self';
form-action 'self' https://checkout.stripe.com https://pay.payu.com;
object-src 'none';
require-trusted-types-for 'script';
```

*(Nota: Panel y tienda operan con políticas segregadas donde el panel no requiere conectividad de pasarela ni CDN de catálogo de tienda, y la tienda no requiere herramientas administrativas).*

### Vista previa de apariencia embebida (2026-11-05)

- El editor de apariencia embebe la **tienda real** (`<slug>.<dominio>`) en un `iframe`. El panel permite en `frame-src` `http://*.localhost:*` y `https://*.localhost:*` (desarrollo, cualquier puerto para no romper la vista previa si 3000 está ocupado) y `https://*.salepilot.co` (producción); no se permite un `https:` genérico.
- La respuesta de la tienda para `?preview=appearance` debe permitir el origen del panel en `frame-ancestors` (por ejemplo, `frame-ancestors 'self' https://app.salepilot.co`). El resto de respuestas de la tienda conserva `frame-ancestors 'none'`; el checkout, el pago y las rutas con datos del comprador nunca se pueden embeber. `frame-ancestors` debe ir en la cabecera HTTP: el navegador ignora esa directiva dentro de un `<meta>`.
- El puente `postMessage` acepta solo mensajes del origen del panel y de la ventana del iframe, y solo aplica apariencia y datos públicos del negocio. No modifica la tienda publicada ni requiere sesión del comprador.
- La tienda del iframe no consulta `/store/*` en modo preview: configuración, catálogo, carrito y extensiones se desactivan o se siembran con datos de ejemplo. Por eso la vista previa funciona también para una tienda nueva o en borrador, sin token de servidor. Las imágenes locales se convierten a `data:` antes de enviarse; el CSP de la tienda debe permitir `img-src data:` (ya está en la política base).
- La conversión lee el `File` pendiente con `FileReader`, no con `fetch(blob:)`: el `connect-src 'self'` del panel bloquea los esquemas `blob:` y el `fetch` fallaría, dejando la imagen rota en el iframe. Si no hay `File` (por ejemplo, un `blob:` restaurado sin archivo), la URL se conserva y la vista previa no inventa una imagen.

### Imágenes locales en el editor: `blob:` en `img-src` (2026-11-05)

- El panel agrega `blob:` a `img-src` (`img-src 'self' data: blob: …`). Sin él, el navegador bloquea la miniatura y la vista previa de una imagen (logo, portada, historia) que la persona acaba de elegir y que aún no se sube; se sube al guardar.
- Riesgo acotado: una URL `blob:` solo la crea la propia página para un archivo que la persona eligió (JPG, PNG o WebP de hasta 2 MB, validado antes de crearla) y solo vale en ese origen. No abre ningún origen externo ni permite cargar contenido ajeno. Es una imagen, nunca un script (`script-src` no cambia).
- La tienda pública conserva su `img-src` sin `blob:`. Su esquema de apariencia (`storeAppearanceSchema`) sigue aceptando solo `http(s)`; el esquema que admite `blob:` (`previewAppearanceSchema`) se usa únicamente en la vista previa del editor, y una URL `blob:` nunca se guarda en el servidor: se reemplaza por la URL definitiva al subir.
- Se revisa si la persona o el equipo de seguridad pide restringirlo: la alternativa es subir la imagen al elegirla (en vez de al guardar) y mostrar solo la URL del servidor.

### Audio y video del chat: `media-src` (2026-11-09)

- Sin `media-src`, el navegador cae en `default-src 'self'` y bloquea el audio y el video de un origen externo (error de CSP y `MediaError` 4): el reproductor del chat no cargaba nada que no fuera del mismo origen.
- Se añade `media-src 'self' https://api.salepilot.ai` (el «API Backend» de la sección 1), por decisión de la persona. Nunca un `https:` genérico.
- **Pendiente de confirmar con backend:** los archivos se guardan en R2 con URLs prefirmadas (`docs/backend/decisiones.md`, fila 12). Si el `mediaUrl` apunta al dominio de R2 o al CDN y no a `api.salepilot.ai`, ese origen debe añadirse aquí; con este valor solo se reproduce la media que sirva la propia API.
- La CSP de `index.html` es común al panel, a marketing y a la tienda: la tienda también podría cargar media de ese origen, pero no tiene ningún reproductor ni lo necesita.

---

## 5. Contrato de Seguridad CSRF y Pagos

- **CSRF**: Las peticiones de mutación (`POST`, `PUT`, `DELETE`) emplean cookies `SameSite=Strict` o `SameSite=Lax` combinadas con una cabecera personalizada obligatoria (`X-Requested-With: SalePilot-Client` o token anti-CSRF emitido por el backend), previniendo ataques de falsificación de peticiones en sitios cruzados.
- **Pagos y Trial**: El front nunca procesa, ve ni almacena datos de tarjetas de crédito. Los flujos de pago utilizan exclusivamente redirección a pasarelas alojadas (`hosted_redirect`) validadas contra una lista blanca estricta de URLs. El reloj y los permisos del cliente jamás deciden el estado de la prueba gratuita o la suscripción; el backend autoriza cada acción mediante `entitlements`.

- **CSRF del Control Plane (implementado 2026-11-21)**: el servidor exige `X-Requested-With: SalePilot-Client` en toda mutación `/cp/*` (403 si falta) y, con lista de orígenes configurada, un `Origin` permitido; apps/admin la envía en todas sus peticiones (`shared/api/client.ts`, `refresh.ts`). Ver `docs/backend/decisiones.md`.

### Extensiones de terceros en la tienda (2026-11-05)

- Cada extensión se pinta en un `iframe` con `sandbox="allow-scripts"` (nunca `allow-same-origin`, `allow-top-navigation`, `allow-forms`, `allow-popups` ni `allow-modals`), `referrerpolicy="no-referrer"`, altura fija y solo `https`. La extensión no puede leer cookies, almacenamiento ni el DOM de la tienda, ni abrir otras páginas.
- La CSP de la tienda debe incluir en `frame-src` **solo el dominio exacto** de cada extensión que SalePilot haya revisado y el propietario pueda activar; un dominio nuevo no se activa hasta que se agregue. No hay espacios en el checkout ni en el pago.
- Los logos de marcas y aliados salen del mismo CDN de imágenes de la tienda: agregar ese origen a `img-src`, nunca un `https:` genérico.

---

## 6. Host del Control Plane (`admin.salepilot.co`, 2026-11-18)

Única definición: `apps/admin/security/headers.ts`. En producción el servidor web o el CDN deben enviar **exactamente** estas cabeceras (`frame-ancestors` solo vale como cabecera: en un `<meta>` el navegador lo ignora, por eso el `index.html` compilado no lo lleva).

- `Content-Security-Policy`: `default-src 'self'; script-src 'self' 'sha256-<arranque del tema>'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'; require-trusted-types-for 'script'`. El hash del script en línea se calcula en la compilación (`vite.config.ts`). En desarrollo se relaja a `unsafe-inline` y `ws:` (HMR y MSW); nunca fuera de `npm run dev:admin`.
- `Referrer-Policy: no-referrer`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Cross-Origin-Opener-Policy: same-origin`, `Permissions-Policy` sin cámara, micrófono, geolocalización ni pagos.
- `Strict-Transport-Security: max-age=31536000; includeSubDomains` (sin `preload`) y `Cache-Control: no-store` en la app y los documentos HTML; `/assets/*` (nombre con hash) se cachea un año con `immutable` (2026-11-21).
- `npm run build:admin` genera `dist/_headers` y `dist/security-headers.nginx.conf` desde `securityHeaders()`; el CI los compila y verifica `dist/index.html` contra la CSP. Publicarlas en el hosting real requiere autorización expresa.
- Sin indexación: `X-Robots-Tag: noindex, nofollow, noarchive` y `<meta name="robots">`.
- Cookie de refresh `__Host-cp_refresh` (HttpOnly, Secure, SameSite=Strict): el front nunca la lee. El API y el front deben servirse bajo el mismo sitio (proxy `/api` en el host admin).
- Navegador: solo `app_theme_mode`. Ni tokens, ni contraseñas, ni códigos, ni datos de la cuenta, ni el `mfaToken` (vive en el estado del componente).
