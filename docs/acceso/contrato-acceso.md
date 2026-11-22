# Contrato de acceso 0.2 (aprobada)

> **Estado (R13, 2026-11-22):** vigente. D10 ya está en `api/openapi.yaml`; solo `GET /legal/documents` (D2) sigue pendiente.
**Estado:** aprobada el 2026-10-28 (registrada en `docs/decisiones.md`). Ya se pueden regenerar
tipos y mocks. Siguen abiertos `GET /legal/documents`, las invitaciones (D10) y los textos legales
y de correo (sección 10). Fuente técnica: `api/openapi.yaml` (versión `0.2 aprobada`).
**Última actualización:** 2026-10-28.

**Cómo leer este documento.** "DEBE" y "NO DEBE" son obligatorios. Cada regla tiene un identificador
(`D1`, `D2`…) para citarla sin ambigüedad. Si este documento y `api/openapi.yaml` difieren, la
columna "En openapi.yaml" de la sección 9 dice cuál de los dos está atrasado; las reglas de este
documento mandan.

---

## 1. Alcance

Acceso a SalePilot: iniciar sesión (contraseña, código por correo, Google), registrarse y crear el
primer negocio, recuperar y gestionar la contraseña, vincular métodos de acceso, cambiar de negocio
y el perfil inicial del negocio (onboarding). Fuera de alcance: cobro, equipo (salvo la aceptación
de invitaciones, D10) y la tienda pública.

## 2. Parámetros únicos

Un solo valor para cada parámetro; no hay variantes por pantalla.

| Parámetro | Valor | Quién lo aplica |
|---|---|---|
| Código de un solo uso | 6 dígitos numéricos; vigencia 10 min; 5 intentos; sirve una vez | API |
| Reenvío de código | cada 30 s por correo; máximo 5 envíos por correo por hora, igual para correos existentes e inexistentes | API |
| Captcha | obligatorio en `otp/request`, `signup` y `forgot-password` (D3) | API valida; front obtiene el token (invisible, WCAG 2.2 · 3.3.8) |
| Contraseña | mínimo 8 caracteres, al menos una letra y un número; el servidor es la autoridad y responde `422` por campo (D11) | API; el front valida lo mismo para guiar |
| Access token | en el cuerpo de la respuesta, solo en memoria del front; vigencia `expiresIn` (propuesto: 900 s) (D7) | API emite; front renueva con `/auth/refresh` antes de que venza |
| Cookie de refresco | `__Secure-refresh`; `Path=/api/v1/auth`; `Secure; HttpOnly; SameSite=Lax`; sin `Domain`; `Max-Age=604800` (7 días, rotativa; vida absoluta propuesta: 30 días) (D6) | API |
| Cookie de registro | `__Host-signup_session`; `Path=/`; `Secure; HttpOnly; SameSite=Lax`; sin `Domain`; `Max-Age=900`; un solo uso | API |
| Inactividad | aviso a los 13 min y cierre a los 15 min sin actividad, decidido por el front con `POST /auth/logout` (D8) | Front |
| País y moneda | v1: `CO` y `COP` (ISO 3166-1 y 4217); el servidor aplica el valor por defecto y rechaza otro | API |

Los valores "propuesto" de vigencia son parámetros técnicos que backend confirma al firmar; el
front **no los fija**: lee `expiresIn` de cada respuesta.

## 3. Operaciones

| Operación | Cambio | ¿Incompatible? | Consumidor |
|---|---|:-:|---|
| `POST /auth/login` | Se mantiene. Mismo error para correo inexistente y contraseña incorrecta | No | Front, Acceso (correo y contraseña) |
| `POST /auth/otp/request` | Nuevo. Captcha. `202` neutral | n/a | Front, Código de acceso |
| `POST /auth/otp/verify` | Nuevo. Inicia sesión: access token en el cuerpo, refresh en cookie | n/a | Front, Código de acceso |
| `POST /auth/signup` | Modificado: solo `email` + `captchaToken`; `202` neutral (D2) | **Sí** (cuerpo y status `200`→`202`) | Front, Registro (correo) |
| `POST /auth/signup/verify` | Nuevo. Verifica el código y emite la cookie de registro | n/a | Front, Registro (código) |
| `POST /auth/signup/complete` | Nuevo. Crea usuario, negocio, owner y prueba; exige `acceptTerms: true`; inicia sesión. Acepta la cookie de registro por código o por Google | n/a | Front, Registro (datos y términos) |
| `POST /auth/verify-email` | **Retirado** (lo reemplaza `signup/verify`) | **Sí** | Front, enlace heredado |
| `POST /auth/resend-verification` | **Retirado** (lo reemplaza `signup`) | **Sí** | Front, reenvío heredado |
| `GET /auth/google/start` | Nuevo. `intent=login\|signup` | n/a | Front, Acceso y Registro |
| `GET /auth/google/callback` | Nuevo. Valida OAuth y redirige sin tokens en la URL | n/a | Front, Retorno de acceso |
| `POST /auth/forgot-password` | Modificado: añade `captchaToken`; `202` neutral; envía enlace y código en el mismo correo (D3) | **Sí** (`200`→`202`) | Front, Olvidé mi contraseña |
| `POST /auth/reset-password` | Modificado: acepta `token` (enlace) **o** `email`+`code`, más `newPassword` | No | Front, Restablecer contraseña |
| `POST /auth/refresh` | Se mantiene; responde `accessToken` y `expiresIn` | No | Front, inicio de sesión y retorno de Google |
| `POST /auth/logout` | Se mantiene | No | Front, menú de cuenta e inactividad |
| `GET /auth/me` | Modificado: añade membresías, negocio activo, métodos, identidades y estado de onboarding | No (aditivo) | Front, inicio, selector y Métodos de acceso |
| `POST /auth/switch-tenant` | Nuevo. Token para otro negocio de la persona | n/a | Front, selector de negocio |
| `PUT /auth/password` | Nuevo. Establece o cambia contraseña con `currentPassword` **o** `reauthCode` | n/a | Front, Métodos de acceso |
| `POST /auth/google/link` | Nuevo. Inicia la vinculación (autenticado) | n/a | Front, Métodos de acceso |
| `DELETE /auth/identities/{id}` | Nuevo. Quita una identidad salvo la última | n/a | Front, Métodos de acceso |
| `PUT /onboarding/profile` | Nuevo. Perfil inicial del negocio | n/a | Front, Onboarding |
| `POST /team/invitations/accept` | **Nuevo (D10)**. Acepta una invitación estando autenticado | n/a | Front, Aceptar invitación |
| `GET /legal/documents` | **Nuevo (D2)**. Versión y enlaces de términos y privacidad vigentes | n/a | Front, Registro |

Roles (`x-roles`): `public` para las operaciones públicas; `owner, admin, agent, viewer` para las
autenticadas; `/onboarding/profile` solo `owner, admin`. `signup/complete` es `public` pero DEBE
presentar la cookie de registro.

## 4. Flujos

**4.1 Acceso con contraseña.** `POST /auth/login` → access token + cookie. Error: siempre
`401 unauthenticated` con el mismo mensaje.

**4.2 Acceso con código.** `otp/request {email, purpose:"login", captchaToken}` → `202`. Luego
`otp/verify {email, code, purpose:"login"}` → sesión (igual que 4.1). Si el correo no tiene cuenta
la respuesta de `request` es idéntica y no llega ningún correo. El código no distingue correcto de
incorrecto en el tiempo de respuesta.

**4.3 Registro por código (3 pasos).** (1) `signup {email, captchaToken}` → `202`. (2)
`signup/verify {email, code}` → `204` + cookie `__Host-signup_session`. (3) `signup/complete
{fullName, businessName, acceptTerms:true, password?}` → `201` + sesión; consume la cookie. Repetir
el paso 3 con la misma cookie NO DEBE crear un segundo negocio (idempotente).

**4.4 Registro con Google.** `google/start?intent=signup` → Google → `google/callback`. Cuenta
nueva ⇒ cookie de registro + redirección `new/google_signup_required`; el front lleva al paso 3
(datos del negocio y términos). El callback NO crea la cuenta.

**4.5 Acceso con Google.** `google/start?intent=login` → callback. Identidad Google conocida, o
correo verificado de una cuenta existente (D5) ⇒ cookie de refresco + `ok/login`; el front llama a
`/auth/refresh` para obtener el access token. Cuenta nueva ⇒ igual que 4.4.

**4.6 Recuperar contraseña.** `forgot-password {email, captchaToken}` → `202`; un único correo con
enlace y código. Luego `reset-password` con `{token, newPassword}` (enlace) o `{email, code,
newPassword}` (código). No inicia sesión: la persona entra después por 4.1 o 4.2.

**4.7 Establecer o cambiar contraseña (autenticado).** Con contraseña: `PUT /auth/password
{currentPassword, newPassword}`. Sin contraseña (se registró con código o Google): primero
`forgot-password` con su propio correo (envía código), luego `PUT /auth/password {reauthCode,
newPassword}`.

**4.8 Vincular y quitar Google.** `google/link {returnTo}` → URL de Google; el retorno es
`ok/identity_linked`. `DELETE /auth/identities/{id}`; si es el último método ⇒ `409
AUTH_LAST_METHOD`.

**4.9 Cambiar de negocio.** `switch-tenant {tenantId}` → nuevo access token. Tras el éxito el
front DEBE: reemplazar el token, vaciar la caché de datos y reconectar el canal en tiempo real
(D9).

**4.10 Invitaciones (D10).** El correo de invitación lleva un `invitationToken` opaco. Persona sin
cuenta: `signup` → `signup/verify` → `signup/complete` con `invitationToken` (no se crea negocio;
`businessName` no se exige; se crea la membresía con el rol invitado). Persona con cuenta: inicia
sesión y llama `POST /team/invitations/accept {invitationToken}`.

## 5. Errores

Cuerpo común: `{ code, message, requestId }`. El front muestra el mensaje en español desde su
catálogo (no el texto del servidor) y el `requestId` cuando existe.

| `code` | Status | Cuándo | Qué hace el front |
|---|:-:|---|---|
| `unauthenticated` | 401 | Credenciales o sesión inválidas | Mensaje genérico; sin pistas sobre el correo |
| `AUTH_CODE_INVALID` | 400 | Código incorrecto, vencido **o con intentos agotados** (D1) | "Código incorrecto o vencido"; ofrece pedir uno nuevo. No cuenta intentos restantes |
| `AUTH_RATE_LIMITED` | 429 | Límite de envíos o intentos. Cabecera `Retry-After` (s) | Deshabilita la acción y cuenta atrás con `Retry-After` |
| `AUTH_CODE_UNAVAILABLE` | 503 | Presupuesto de correo agotado. `Retry-After: 30` | Mensaje de reintentar más tarde; cuenta atrás |
| `CAPTCHA_FAILED` | 400 | El captcha no valida | Reintenta el captcha una vez; si falla, mensaje genérico |
| `AUTH_SIGNUP_SESSION_EXPIRED` | 401 | Cookie de registro vencida o ya usada | Vuelve al paso 1 del registro |
| `AUTH_PROVIDER_ERROR` | 502 | Falla el proveedor OAuth | Mensaje genérico y reintento |
| `AUTH_LAST_METHOD` | 409 | Quitar el último método de acceso | Explica que debe tener otro método antes |
| `validation_failed` | 422 | Campos inválidos (por campo) | Muestra cada mensaje junto a su campo |

Reglas: `AUTH_CODE_INVALID` es idéntico para correcto/incorrecto/vencido para no revelar estado
(D1). Los límites de envío (`AUTH_RATE_LIMITED`) se aplican igual a correos que existen y que no.

## 6. Retorno de Google y rutas del front

`google/callback` redirige a `/acceso/retorno?status=<s>&reason=<r>` con un catálogo **cerrado**.
Nunca incluye tokens, correos, identificadores ni mensajes del proveedor. El front limpia la URL al
leerla; un valor fuera del catálogo se trata como `error/oauth_failed`.

| `status` / `reason` | Significado | Pantalla |
|---|---|---|
| `ok` / `login` | Acceso con Google | Llama `/auth/refresh`; panel o ruta de retorno interna |
| `ok` / `welcome` | Alta con Google completada | Igual, hacia Bienvenida (onboarding) |
| `new` / `google_signup_required` | Cuenta nueva: falta completar | Registro, paso 3 |
| `ok` / `identity_linked` | Google vinculado | Métodos de acceso, aviso de éxito |
| `error` / `oauth_failed` | Falla general | Acceso, error genérico y reintento |
| `error` / `rate_limited` | Límite temporal | Acceso, aviso de espera sin cifras inventadas |

Rutas del front (se mantienen redirecciones desde las actuales): `/acceso`, `/acceso/codigo`,
`/acceso/retorno`, `/acceso/metodos`, `/registro`, `/recuperar`, `/restablecer`, `/bienvenida`.
`returnTo` solo se acepta como ruta interna relativa; se ignoran `//host`, `javascript:`, URLs
absolutas y rutas con `\`.

## 7. Seguridad

- **Anti-enumeración:** `202` neutral y mismo mensaje en `otp/request`, `signup` y `forgot-password`
  para correos existentes e inexistentes; misma cuota y mismo tiempo de respuesta aproximado.
- **Cookies:** las de la sección 2. Panel y API bajo el mismo dominio registrable (same-site). NO
  se relaja `SameSite`; si el despliegue exige contexto cross-site, se detiene y se revisa.
- **CSRF (D12):** toda mutación que dependa de cookie (`/auth/refresh`, `/auth/logout`,
  `/auth/signup/complete`, `/auth/switch-tenant`, `/auth/google/link`, `DELETE
  /auth/identities/{id}`, `POST /team/invitations/accept`) exige `Content-Type: application/json`,
  la cabecera `X-Requested-With: salepilot` y un `Origin` de la lista permitida; si falta alguno
  responde `403`. Los `GET` no cambian estado. El cliente HTTP añade la cabecera en un solo lugar.
- **CORS:** origen explícito por entorno, `Allow-Credentials: true`, nunca `*`.
- **OAuth:** `state` aleatorio, opaco, de un solo uso y ligado a la intención; se validan emisor,
  audiencia, firma, expiración y `email_verified` del token OIDC. Vincular exige sesión activa.
- **Tokens:** el access token solo vive en memoria; ningún token ni correo viaja en la URL.
- **Desarrollo local:** el panel usa el proxy de Vite al mismo origen; MSW simula las cookies con
  un marcador y nunca guarda tokens.

## 8. Decisiones registradas

| Id | Decisión | Estado |
|---|---|---|
| D1 | Un solo error de código (`AUTH_CODE_INVALID`) para incorrecto, vencido o intentos agotados; al llegar a 5 intentos el código se invalida | Propuesta |
| D2 | Los términos se aceptan **solo** en `signup/complete` (`acceptTerms: true`); `signup` no lleva términos. El servidor registra versión, fecha y método (código o Google). `GET /legal/documents` entrega versión y enlaces; si falla, el registro queda bloqueado | Propuesta; textos pendientes de legal |
| D3 | Captcha obligatorio en `otp/request`, `signup` y `forgot-password` | Propuesta |
| D4 | Misma cuota y misma respuesta para correos existentes e inexistentes | Aprobada |
| D5 | Google con un correo que ya tiene cuenta: se vincula y se inicia sesión (todo correo de cuenta está verificado; se exige `email_verified`). `intent` solo decide el destino de una cuenta Google **nueva** (ambos valores van a `google_signup_required`) | Propuesta |
| D6 | Cookie de refresco `__Secure-refresh`, por persona (no por negocio), rotativa | Propuesta |
| D7 | `expiresIn` (segundos) en toda respuesta que emite un access token | Propuesta |
| D8 | El cierre por inactividad lo decide el front (aviso 13 min, cierre 15 min); el servidor solo aplica las vigencias de D6/D7 | Propuesta |
| D9 | El negocio activo se guarda en la sesión del servidor; `/auth/refresh` devuelve el token del negocio activo | Propuesta |
| D10 | Invitaciones: `invitationToken` en `signup/complete` y `POST /team/invitations/accept` | Propuesta (pendiente de diseño de endpoint) |
| D11 | Contraseña opcional en el alta; política común en `signup/complete`, `reset-password` y `PUT /auth/password` | Propuesta |
| D12 | Protección CSRF: tipo de contenido, cabecera `X-Requested-With`, validación de `Origin` | Propuesta |
| D13 | Recuperación con enlace **y** código en un solo correo, respuesta neutral | Aprobada |
| D14 | Catálogo cerrado de retornos de Google (sección 6) | Aprobada |
| D15 | v1 solo `CO`/`COP`; "otros países de América" se aprueba como v2 sin lista (sección 10) | Aprobada |
| D16 | `sells` es texto libre opcional de hasta 120 caracteres, sin taxonomía; el onboarding tiene estados `not_started`, `in_progress`, `completed` | Propuesta |

## 9. Incompatibilidades y migración

Incompatibles: (1) retiro de `verify-email` y `resend-verification`; (2) nuevo cuerpo y status de
`signup`; (3) `forgot-password` pasa de `200` a `202` y exige captcha; (4) `GET /auth/me` se amplía.

Orden: (a) negocio y técnica firman; (b) backend publica lo nuevo **sin quitar** lo heredado; (c) el
front regenera tipos y mocks, implementa y actualiza pruebas; (d) se retira lo heredado cuando el
front desplegado ya no lo llame. Durante (b)–(d) el front acepta `200` y `202`, y valida `me` con
Zod solo en los campos que usa.

| Decisión | En `openapi.yaml` |
|---|---|
| D1, D4, D13, D14, D15 | Sí |
| D2 (sin términos en `signup`) | Sí |
| D2 (`GET /legal/documents`) | **Pendiente** |
| D3 (`captchaToken` en `forgot-password`) | Sí |
| D5 | Parcial (la descripción de `intent` falta aclararla) |
| D6 (nombre de la cookie) | Sí (ejemplos) |
| D7 (`expiresIn`) | Sí (`AuthSession`, `refresh`, `switch-tenant`) |
| D8, D9, D12 | No aplican al esquema (reglas de comportamiento) |
| D10 | Sí (`POST /team/invitations/accept`) |
| D11, D16 | Parcial |

## 10. Pendientes que sí requieren a una persona

| # | Pendiente | Responsable | Se cierra cuando |
|---|---|---|---|
| P1 | Firma de esta versión 0.2 | Negocio y técnica | Ambas firmas registradas en `docs/decisiones.md` |
| P2 | Textos y versión de Términos y Privacidad (la IA no los redacta) | Legal | Textos publicados con número de versión y fecha; sin ellos el registro público no se abre |
| P3 | Texto del correo de código y de recuperación | Negocio | Textos entregados a backend |
| P4 | Confirmar vigencias (D6/D7) y política de rotación | Backend | Valores fijados en configuración y en `expiresIn` |
| P5 | Invitaciones (D10): hecho en `openapi.yaml`. `GET /legal/documents` (D2): sigue pendiente de diseño y firma | Backend y front | `GET /legal/documents` añadido a `openapi.yaml` y firmado |
| P6 | Reglas CSRF/CORS (D12) acordadas e implementadas | Backend | Seis pruebas en staging: (1) login con código y refresh tras recargar; (2) retorno de Google sin tokens en la URL; (3) logout borra la cookie y el refresh siguiente falla; (4) mutación sin cabecera o con otro `Origin` ⇒ 403; (5) `signup/complete` repetido no duplica el negocio; (6) la cookie de registro vence a los 15 min y se consume una vez |
| P7 | Países de v2: lista, moneda y decimales, impuestos y facturación, pasarela, formato de teléfono, zona horaria, textos legales y plazos de retracto por país, y soporte | Negocio | Lista aprobada; hasta entonces `country`/`currency` quedan en `CO`/`COP`. Antes de v2 el contrato cambia `country` y `currency` de enum a cadenas ISO y el front deriva formatos del negocio activo |

## 11. Entrega del front (en este orden)

| Fase | Entrega | Depende de |
|---|---|---|
| 1 | Cliente HTTP con cabecera anti-CSRF y manejo de `Retry-After`; esquemas Zod de `me` | P1, P6 |
| 2 | Acceso: contraseña, código y "Continuar con Google" | P1 |
| 3 | Registro: correo → código → datos y términos (y alternativa Google) | P1, P2 |
| 4 | Recuperación: enlace o código | P1, P3 |
| 5 | Métodos de acceso: contraseña, vincular y quitar Google | P1 |
| 6 | Selector de negocio | P1 |
| 7 | Onboarding: perfil del negocio | P1 |
| 8 | Aceptar invitaciones | P5 |
| 9 | Retiro del código heredado | paso (d) de la sección 9 |

Criterios de aceptación comunes: textos en el catálogo i18n; errores neutrales que no revelan si el
correo existe; foco en el `<h1>` y estados cargando / error / vacío / sin conexión; usable a 360 px;
campo de código con `autocomplete="one-time-code"` y pegado de 6 dígitos; sin tokens ni correos en
la URL; pruebas con MSW para cada razón de retorno y cada código de error de la sección 5.
