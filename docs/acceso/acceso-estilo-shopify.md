# Acceso al panel al estilo Shopify: login, registro y prompts de implementación

Fecha: 2026-10-28 · Ubicación sugerida en el repo: `docs/acceso/acceso-estilo-shopify.md`

**Alcance:** el acceso de las personas que administran un negocio (panel del front + API de autenticación).
**Fuera de alcance:** cuentas de los compradores de la tienda, login con WhatsApp, SSO empresarial.

Este documento hace tres cosas: resume lo que Shopify hace (solo lo que pude verificar), decide qué adoptamos y cómo encaja con el backend que ya diseñamos, y entrega los prompts para ejecutarlo.

---

## 1. Qué hace Shopify (verificado en su documentación)

| Patrón | Qué hace Shopify |
|---|---|
| Correo primero | En el login escribes el correo y pulsas "Continue with email"; después eliges cómo autenticarte. |
| Otros métodos en el mismo lugar | "Log in using a different method": contraseña, código por correo o servicio de terceros. |
| Passkey sin escribir nada | Botón "Sign in with passkey" que abre la lista de passkeys guardadas; también se puede usar la de otro dispositivo escaneando un QR. |
| Servicios externos | Apple, Google y WhatsApp. Facebook ya no admite nuevas conexiones. La cuenta debe tener un correo (para recuperación). Se conectan y desconectan desde el perfil. |
| Segundo paso (2FA) | App autenticadora, SMS, llave de seguridad o aviso en la app móvil. Si hay varios métodos, la persona elige. Hay códigos de recuperación. Passkeys y 2FA son cosas separadas: una no reemplaza a la otra. |
| Passkeys | Solo se crean con el correo ya verificado, desde Seguridad en el perfil. Shopify recomienda una segunda passkey en otro dispositivo. Restablecer la contraseña elimina todas las passkeys. |
| Cuentas de compradores | Sin contraseña: código de 6 dígitos al correo. Si el correo coincide con un perfil, entra; si no, se crea uno. Sesiones de hasta 365 días. |
| Registro | Correo → "Start free trial" → contraseña → 3 preguntas del negocio (dónde vende, si ya vende, qué venderá) → panel. Sin tarjeta durante la prueba. *(Fuente de terceros; las páginas oficiales no detallan estas pantallas.)* |
| Varios negocios | Un selector de tiendas en la barra superior (o lateral en el diseño nuevo). |
| Seguridad exigible | Una organización puede exigir un método de acceso seguro a todo su equipo. |

**Lecciones de ingeniería que Shopify publica sobre passkeys (Shop):** el desafío (challenge) se guarda para la ventana de verificación y se borra al usarlo; piden autenticador de plataforma y credenciales detectables (resident keys); el relleno automático de passkeys en el campo de correo les generó confusión en escritorio cuando la persona no tiene ninguna, y lo siguen afinando.

**Lo que no pude confirmar:** el diseño exacto de la primera pantalla de login, qué hace Shopify cuando el mismo correo ya existe con otro método, y cómo se elige la tienda justo después de entrar. Esos tres puntos los resolvemos con nuestro propio criterio (sección 3).

**Importante:** adoptamos los *patrones*, no su marca ni sus textos, ilustraciones o logotipos.

---

## 2. Qué adoptamos y en qué fase

| Patrón | Decisión | Fase |
|---|---|---|
| Correo primero, una tarea por pantalla | Sí | 1 |
| Entrar con contraseña **o** con código de 6 dígitos al correo | Sí. La contraseña es opcional. | 1 |
| Continuar con Google | Sí | 1 |
| Registro en pasos: correo → código → datos → 3 preguntas | Sí, con prueba sin tarjeta (ya definido en B14) | 1 |
| Selector de negocio | Sí | 1 |
| Pantalla "Métodos de acceso" (conectar/desconectar Google, poner contraseña) | Sí | 1 |
| Passkeys | Sí, **después de comprar el dominio** | 2 |
| 2FA con app autenticadora + códigos de recuperación | Sí | 2 |
| Exigir 2FA a todo el equipo (lo decide el owner) | Sí | 2 |
| Apple | No por ahora. Hasta donde sé exige una cuenta de pago del programa de desarrolladores de Apple; verificarlo antes de decidir. | 3 |
| Facebook | No (Shopify tampoco lo admite para conexiones nuevas) | n/a |
| Login con WhatsApp | No por ahora: cada código sería un mensaje con costo | 3 |
| 2FA por SMS | No: cuesta por mensaje y es el método más débil | n/a |

---

## 3. Decisiones de diseño que cambian lo que ya teníamos

1. **Correo primero vs. "no revelar si una cuenta existe".** El kit (B4) exige respuestas neutrales; el flujo de Shopify tiende a mostrar métodos según la cuenta. Lo resolvemos así: la segunda pantalla es **idéntica para todas las personas** (contraseña, "enviarme un código", "continuar con Google"). El servidor nunca dice si la cuenta existe.
2. **El registro verifica el correo con un código, no con un enlace.** Esto reemplaza `/auth/verify-email` y `/auth/resend-verification` de B4. El tenant se crea **al final** del registro, no antes, para no dejar negocios huérfanos.
3. **Los códigos por correo consumen la cuota de Resend.** El plan gratuito es de 100 correos/día. Si el código es el método principal, ese tope se agota con pocos usuarios y un atacante puede gastarlo a propósito. Mitigación: contraseña y Google primero, código como alternativa; Turnstile antes de enviar; límites por correo y por IP; un presupuesto diario configurable que, al agotarse, oculta la opción de código; pasar a Resend Pro (20 USD) cuando haga falta.
4. **La identidad no es el correo.** Se guarda `(proveedor, subject)` en una colección `identities`. El correo solo sirve para vincular cuando el proveedor lo marca como verificado **y** la cuenta existente también lo está.
5. **Contraseña opcional.** Un usuario puede existir sin `passwordHash`. "Olvidé mi contraseña" le ofrece un código.
6. **Selector de negocio = nuevo token.** Una persona puede pertenecer a varios negocios (`memberships`). Cambiar de negocio emite un nuevo access token con otro `tenantId`; la familia de refresh recuerda el negocio activo.
7. **Passkeys dependen del dominio.** El identificador del sitio (RP ID) queda fijado al registrar la passkey y no se puede cambiar después; si el dominio cambia, hay que volver a registrarlas. Por eso las passkeys van en la fase 2, con dominio comprado.
8. **Cookies entre front y API.** La cookie de refresh del kit usa `SameSite=Strict` (o Lax). Si el front y la API quedan en sitios distintos (por ejemplo, dos subdominios de Railway), el navegador puede no enviarla. Verificar en staging; la solución limpia es un dominio propio (`app.` y `api.` bajo el mismo dominio).
9. **El contrato cambia de versión.** Estos cambios llevan `api/openapi.yaml` de "0.1 acordada" a **"0.2 propuesta"**. Requiere la aprobación de negocio y técnica antes de que el front regenere tipos y mocks.

---

## 4. Gente: decisiones y cuentas antes de ejecutar

**Decisiones (confirma o cambia cada una; los prompts asumen las recomendadas):**
- [ ] D1. Contraseña opcional en el registro (recomendado: sí, opcional).
- [ ] D2. Código por correo como método de login (recomendado: sí, con presupuesto diario de correos; sugerido 80 al día mientras uses Resend gratis).
- [ ] D3. Google en la fase 1; Apple fuera por ahora.
- [ ] D4. Passkeys y 2FA en la fase 2, después de comprar el dominio.
- [ ] D5. Vincular Google a una cuenta existente automáticamente solo si el correo está verificado en ambos lados.
- [ ] D6. Duración de "mantener sesión" (el refresh): recomendado 30 días. B4 pide decidirlo.
- [ ] D7. Tres preguntas de bienvenida, todas omitibles: qué vende, si ya vende por WhatsApp o redes, y país/moneda (COP por defecto).
- [ ] D8. Aprobar que el contrato pase a 0.2 (negocio y técnica).

**Cuenta de Google (solo la fase 1, sin costo):**
- [ ] Entra a console.cloud.google.com con `salepilot.admin@gmail.com` y crea un proyecto `salepilot-auth`.
- [ ] En la pantalla de consentimiento (tipo Externo) pon el nombre de la app y el correo de soporte; scopes solo `openid`, `email` y `profile`.
- [ ] Crea un cliente OAuth de tipo **Aplicación web**. URI de redirección autorizada: `https://<dirección de la API en Railway staging>/api/v1/auth/google/callback`. Cuando haya dominio, agrega la definitiva.
- [ ] Guarda `GOOGLE_CLIENT_ID` y `GOOGLE_CLIENT_SECRET` en Bitwarden y en las variables de Railway (staging). No los pegues en el chat.
- [ ] Según la documentación de Google, en modo prueba hay un tope de 100 usuarios de prueba y, si solo se piden los datos básicos de identidad, entra cualquier cuenta sin estar en la lista. Al publicar la app, revisa qué te pide Google en ese momento (marca, política de privacidad, dominio); no lo pude confirmar.

**Textos:**
- [ ] Aprobar el correo del código (asunto y cuerpo), el correo "ya tienes una cuenta" y el aviso "conectaste Google".
- [ ] Aprobar los textos de las pantallas y de los errores (los entrega P2).

**Variables nuevas** (agregar a `.env.example` y a Railway; los secretos van vacíos en el repo):
`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `API_PUBLIC_URL`, `FRONT_PUBLIC_URL`, `OTP_PEPPER` (clave aleatoria larga para firmar los códigos), `AUTH_EMAIL_DAILY_BUDGET`.
Fase 2: `WEBAUTHN_RP_ID`, `WEBAUTHN_RP_NAME`, `WEBAUTHN_ORIGINS`. `ENCRYPTION_MASTER_KEY` también pasa a ser necesaria (cifra los secretos de 2FA).

---

## 5. Orden de ejecución

```
P1 Contrato 0.2  →  aprobación de la gente  →  regenerar tipos y mocks del front
        ├── Front:  P2 (UI)  →  P3 (estructura y lógica)  →  P6a (verificación, conversación nueva)
        └── API:    P4 (integraciones y puertos)  →  P5 (flujos)  →  P6b (verificación, conversación nueva)
Integración front + API  →  puerta de salida  →  (con dominio) P7: passkeys y 2FA
```

- El front avanza contra mocks generados del contrato, sin esperar a la API (igual que dice el kit).
- Como B3 y B4 todavía no se han ejecutado, **P5 se ejecuta como complemento de B4** y las colecciones nuevas se agregan a lo que haga B3. Si B3 ya corrió, P5 crea una migración nueva.
- Cada prompt hace un plan de 5 líneas y se detiene ante cualquier cambio que el contrato no permita. Respeta eso: no lo saltes.
- Reemplaza los marcadores `<...>` de los prompts del front por las rutas reales de tu repositorio.

---

## 6. Prompts

### P1. Contrato de acceso (propuesta 0.2) · IA + gente · Opus 5.5

```
Sesión P1: propuesta de cambios al contrato para el acceso al estilo Shopify.
Lee solo api/openapi.yaml (operaciones /auth/*, /team/*, onboarding y la matriz x-roles), docs/contrato-insumos.md (§4 y errores), apps/api/CLAUDE.md y docs/acceso/acceso-estilo-shopify.md (secciones 2 y 3).
Puedes tocar solo: api/openapi.yaml, docs/contrato-insumos.md y docs/acceso/contrato-acceso.md.
No explores fuera de esas rutas. Resume tu plan en 5 líneas y señala decisiones abiertas antes de editar. NO cambies nada que no esté en esta lista: lo que falte, lo propones como decisión abierta.

OBJETIVO
Dejar en el contrato las operaciones, esquemas y errores que necesita el flujo de acceso, marcando la versión como "0.2 propuesta" y listando los cambios incompatibles, para que la gente los apruebe antes de que el front regenere tipos y mocks.

OPERACIONES A PROPONER (revisa cuáles ya existen y reutiliza nombres y convenciones)
Públicas (sin sesión; todas con captcha donde se indica):
- POST /auth/otp/request  {email, purpose: "login", captchaToken}  → 202 siempre, respuesta neutral.
- POST /auth/otp/verify   {email, code, purpose: "login"}  → inicia sesión (igual que /auth/login: access token en el cuerpo y cookie de refresh).
- POST /auth/signup       {email, captchaToken, acceptTerms}  → 202 neutral; envía un código al correo.
- POST /auth/signup/verify {email, code}  → 204; deja una cookie de sesión de registro (httpOnly, caducidad corta, un solo uso).
- POST /auth/signup/complete {fullName, businessName, password?}  → crea usuario, negocio, owner y prueba; inicia sesión.
- GET  /auth/google/start?intent=login|signup  → 302 a Google.
- GET  /auth/google/callback  → 302 al front (/acceso/retorno?status=ok|new|error&reason=...). Nunca tokens en la URL.
- POST /auth/login (existente: contraseña), /auth/refresh, /auth/logout, /auth/forgot-password y /auth/reset-password: se mantienen; forgot-password pasa a ofrecer también el código.
Con sesión:
- GET  /auth/me: agrega memberships [{tenantId, name, role}], activeTenantId, methods {password: boolean, google: boolean}, onboarding {status}.
- POST /auth/switch-tenant {tenantId} → nuevo access token.
- PUT  /auth/password {newPassword, currentPassword? | reauthCode?}  → pone o cambia la contraseña.
- POST /auth/google/link (inicia la vinculación) y DELETE /auth/identities/{id} (no se puede quitar el último método de acceso).
- PUT  /onboarding/profile {sells?, alreadySelling?, country?, currency?}  (si ya existe una operación equivalente, reutilízala).
Se retiran: /auth/verify-email y /auth/resend-verification (las reemplaza el código del registro). Márcalo como cambio incompatible.

REGLAS QUE EL CONTRATO DEBE EXPRESAR
- Códigos: 6 dígitos, vigencia 10 minutos, 5 intentos, reenvío cada 30 segundos, máximo 5 envíos por hora por correo.
- Respuestas neutrales: ninguna respuesta de /auth/otp/request, /auth/signup, /auth/forgot-password revela si el correo existe.
- Errores nuevos en el catálogo { code, message, details?, requestId }: AUTH_CODE_INVALID (código incorrecto o vencido, mismo mensaje), AUTH_RATE_LIMITED (429 con Retry-After), CAPTCHA_FAILED, AUTH_SIGNUP_SESSION_EXPIRED, AUTH_PROVIDER_ERROR, AUTH_LAST_METHOD, AUTH_CODE_UNAVAILABLE (se agotó el presupuesto de correos; el front debe ofrecer contraseña o Google).
- x-roles de cada operación; las públicas lo declaran explícitamente.

ENTREGABLES
1. api/openapi.yaml en "0.2 propuesta" (no "acordada"), con ejemplos de petición y respuesta.
2. docs/acceso/contrato-acceso.md: tabla de cambios (operación, nuevo/modificado/retirado, incompatible sí/no, quién lo consume) y preguntas abiertas.
3. docs/contrato-insumos.md: estados y errores nuevos.

CRITERIOS DE ACEPTACIÓN
- El contrato valida con la herramienta de lint que use el proyecto.
- Ninguna operación de acceso devuelve información que distinga cuentas existentes de inexistentes.
- Cada operación nueva dice quién la consume (front, API) y en qué pantalla.
Muéstrame solo los errores al ejecutar comandos.
```

**Puerta de salida (gente):** [ ] Negocio y técnica aprueban el contrato; cambia a "0.2 acordada". [ ] El front regenera tipos y mocks.

---

### P2. Front: pantallas y componentes (UI) · IA · Sonnet 5.5

```
Sesión P2: interfaz de acceso (login y registro) con patrones tipo Shopify.
Lee solo <CLAUDE.md del front>, docs/acceso/acceso-estilo-shopify.md (secciones 1 a 3), api/openapi.yaml (0.2 acordada), el sistema de diseño y tokens del proyecto y las pantallas actuales de login y registro (ubícalas tú).
Puedes tocar solo: <carpeta del front>/src/features/auth (pantallas y componentes), los textos (i18n) de acceso, los mocks de acceso y sus tests.
No explores fuera de esas rutas. Resume tu plan en 5 líneas y señala decisiones abiertas antes de codificar. Si falta una operación o un campo en el contrato, NO lo inventes: propón el cambio y detente.

OBJETIVO
Un acceso de una sola columna, una tarea por pantalla, que lleve a la persona del correo a su panel con el menor esfuerzo, y que se vea y se sienta como parte del producto (no copies marca, ilustraciones ni textos de Shopify).

PANTALLAS (respeta la convención de rutas y nombres del proyecto)
1. Acceso, paso 1: botón "Continuar con Google", separador "o", campo de correo y botón "Continuar". Enlace "Crear cuenta".
2. Acceso, paso 2 (idéntica para cualquier correo): muestra el correo con "Cambiar", campo de contraseña con mostrar/ocultar, botón "Iniciar sesión", enlace "Enviarme un código por correo" y "Olvidé mi contraseña".
3. Código: seis casillas, mensaje "Enviamos un código a …", cuenta regresiva para reenviar (30 s), enlace "Usar otro método".
4. Selector de negocio (solo si hay más de una membresía): lista con nombre y rol; mantiene el patrón de un selector que luego queda también en la barra superior.
5. Registro, paso 1: correo y Google, aceptación de términos y captcha.
6. Registro, paso 2: código (misma pantalla del punto 3, con textos propios).
7. Registro, paso 3 "Completar": nombre, nombre del negocio, contraseña opcional (con la política del contrato).
8. Bienvenida: las tres preguntas (qué vende, si ya vende por WhatsApp o redes, país y moneda), cada una omitible, y un botón "Ir al panel". Muestra que la prueba no pide tarjeta.
9. Retorno de Google (pantalla de carga) y errores del proveedor.
10. Seguridad → "Métodos de acceso": lista de Contraseña, Google y Passkeys, cada una con su ícono, conectar/desconectar, poner o cambiar contraseña y crear, renombrar o eliminar passkeys. La verificación en dos pasos aparece como "Próximamente", desactivada.

REQUISITOS DE INTERFAZ
- Campo de correo: type="email", autocomplete="username", sin corrección automática. Contraseña: autocomplete="current-password" en el acceso y "new-password" en el registro. Código: inputmode="numeric", autocomplete="one-time-code", acepta pegar los 6 dígitos y se envía solo al completarlos.
- Estados de cada pantalla: cargando, error de validación en línea, error de servidor, límite de intentos (muestra una cuenta regresiva con el Retry-After), código incorrecto o vencido, captcha fallido y opción de código no disponible (AUTH_CODE_UNAVAILABLE: ocultar el envío de código y sugerir contraseña o Google).
- Errores siempre neutrales: nunca "este correo no existe" ni "este correo ya está registrado".
- Accesibilidad: cada campo con etiqueta, errores con aria-live, el foco se mueve al título o al primer campo al cambiar de paso, todo operable con teclado, contraste AA, respeta prefers-reduced-motion.
- Responsive desde 360 px, con margen lateral de 16 px, y respeta el tema claro/oscuro del proyecto.
- Textos en es-CO con el mismo tono del resto de la app; todos en el archivo de textos, ninguno incrustado en componentes.
- Componentes reutilizables (nombres definitivos en `src/features/auth/components`, salvo `AuthLayout`): `AuthLayout` (`src/app/layouts`), `AccessEmailStep` (campo de correo), `AccessPasswordStep` (campo de contraseña con mostrar/ocultar), `OtpInput`, `ResendTimer`, `GoogleAuthSection` (botón de proveedor y separador «o»), `BusinessSwitcher` (selector de negocio), `MethodIcon` (ícono de cada método de acceso: Google, contraseña, código, passkey y verificación en dos pasos) y el indicador de pasos del registro (texto `auth.signup.stepProgress` en `Register`). Sin dependencias nuevas salvo que el proyecto ya las use.

MOCKS Y PRUEBAS
- Mocks de cada operación del contrato 0.2 para los caminos feliz y de error.
- Pruebas de componente de OtpInput, PasswordField y ResendTimer; prueba de accesibilidad automática (axe) por pantalla; capturas por pantalla y estado si el proyecto ya tiene esa herramienta.

CRITERIOS DE ACEPTACIÓN
- Se puede recorrer a mano cada pantalla con los mocks, incluidos los errores.
- Cero errores de accesibilidad automáticos; typecheck, lint y test en verde.
Muéstrame solo los errores al ejecutar comandos.
```

---

### P3. Front: estructura, estado e integración · IA · Sonnet 5.5

```
Sesión P3: estructura y lógica del flujo de acceso en el front.
Lee solo <CLAUDE.md del front>, la nota de P2, docs/acceso/acceso-estilo-shopify.md (sección 3), api/openapi.yaml (0.2 acordada) y el cliente de API y la gestión de sesión actuales (ubícalos tú).
Puedes tocar solo: <carpeta del front>/src/features/auth (estado, rutas, guardas y cliente), la configuración de rutas, el cliente de API generado y sus tests.
No explores fuera de esas rutas. Resume tu plan en 5 líneas y señala decisiones abiertas antes de codificar. Si falta algo en el contrato, NO lo inventes: propón el cambio y detente.

OBJETIVO
Conectar las pantallas de P2 con una lógica de flujo clara, segura y testeable, usando solo tipos generados del contrato.

COMPORTAMIENTO
- Máquina de estados del flujo (unión discriminada o la herramienta que el proyecto ya use; sin dependencia nueva si no existe): correo → método → código | contraseña | proveedor → selector de negocio → onboarding → panel. Cada transición es una función pura con tests.
- El correo escrito se conserva entre pasos solo en memoria o en sessionStorage (dentro de try/catch); nunca tokens ni contraseñas en almacenamiento del navegador. El access token sigue solo en memoria.
- Retorno de Google: la ruta de retorno lee status y reason de la URL, y si es "ok" llama una vez a POST /auth/refresh (con el single-flight actual) para obtener el access token; si es "new" va al paso "Completar" del registro; si es "error" muestra el mensaje por reason. Nunca hay tokens en la URL.
- Redirección posterior al login: acepta returnTo solo si es una ruta relativa interna; todo lo demás se ignora (protección contra open redirect). Con varias membresías pasa por el selector; con onboarding pendiente, por la bienvenida.
- Guardas de rutas: acceso y registro redirigen al panel si ya hay sesión; el panel redirige al acceso si no la hay, conservando returnTo.
- Cambio de negocio: llama a POST /auth/switch-tenant, reemplaza el access token en memoria, limpia la caché de datos del negocio anterior y recarga la vista actual.
- Captcha: componente envoltorio de Turnstile con la clave pública por variable de entorno, que entrega el token al formulario; con la clave de prueba de Cloudflare en desarrollo.
- Errores: un único mapa de code del contrato a mensaje de interfaz. 429: cuenta regresiva con Retry-After y botón deshabilitado. AUTH_CODE_UNAVAILABLE: oculta el envío de códigos.
- Banderas por variable de entorno para ocultar Google y los métodos de fase 2 si no están configurados.
- Los envíos de códigos y de formularios son idempotentes del lado del cliente: un doble clic no manda dos solicitudes.

PRUEBAS
- Unitarias de la máquina de estados y del validador de returnTo (incluye //evil.com, javascript:, URLs absolutas y rutas con barras invertidas).
- De integración con los mocks: registro completo, login con código, login con contraseña, retorno de Google (ok, new, error), cambio de negocio y límite de intentos.
- E2E del camino feliz de registro y de login si el proyecto ya tiene herramienta E2E.

CRITERIOS DE ACEPTACIÓN
- Ningún token, contraseña ni código en localStorage, sessionStorage, URL ni logs (prueba que lo compruebe).
- El flujo funciona con la sesión recargada (el refresh por cookie restaura al usuario).
- typecheck, lint y test en verde.
Muéstrame solo los errores al ejecutar comandos.
```

---

### P4. API: integraciones y puertos · IA + gente · Sonnet 5.5

```
Sesión P4: puertos y adaptadores de la API para el acceso (correo, captcha, Google).
Lee solo apps/api/CLAUDE.md, docs/backend/decisiones.md, docs/acceso/acceso-estilo-shopify.md (secciones 3 y 4), las operaciones /auth/* de api/openapi.yaml (0.2 acordada) y la nota de la última sesión del backend.
Puedes tocar solo: apps/api/src/shared/ports, apps/api/src/shared/adapters (correo, captcha, google), apps/api/src/config, .env.example, docs/backend/integraciones-acceso.md y sus tests.
No explores fuera de esas rutas. Resume tu plan en 5 líneas y señala decisiones abiertas antes de codificar.

OBJETIVO
Que el dominio de acceso (P5) dependa solo de puertos, con adaptador real y de pruebas para cada uno, y que la configuración falle al arrancar si falta algo.

PUERTOS Y ADAPTADORES
- CorreoPort: enviar plantillas tipadas (código de acceso, código de registro, "ya tienes una cuenta", "conectaste Google", restablecimiento). Adaptador Resend (usa la lista de dominios y el remitente configurados; registra messageId, nunca el cuerpo) y adaptador de pruebas que guarda los mensajes en memoria para que los tests lean el código. Plantillas en español, texto plano y HTML, con los textos aprobados por la gente.
- CaptchaPort: verifica el token de Turnstile en el servidor (siteverify) con el secreto de TURNSTILE_SECRET_KEY, valida hostname y expiración. Adaptador de pruebas con las claves de prueba de Cloudflare.
- ProveedorIdentidadPort (Google): construye la URL de autorización con state, nonce y PKCE; intercambia el código por tokens en el servidor; valida el id_token (firma con las claves públicas de Google, iss, aud, exp, nonce) y devuelve {subject, email, emailVerified, name}. Adaptador real y adaptador falso (sin red) para tests. Tokens y secretos nunca se registran.
- PresupuestoCorreoPort: cuenta los correos enviados por día en Mongo (documento por día con TTL) y expone "queda presupuesto" según AUTH_EMAIL_DAILY_BUDGET.

CONFIGURACIÓN
- Validación con Zod al arrancar de: GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, API_PUBLIC_URL, FRONT_PUBLIC_URL, OTP_PEPPER, AUTH_EMAIL_DAILY_BUDGET, RESEND_API_KEY, TURNSTILE_SECRET_KEY. En staging y producción, ausencia = no arranca; en pruebas se usan los adaptadores falsos.
- Actualiza .env.example (sin valores). FRONT_PUBLIC_URL define también la lista de orígenes permitidos (CORS y verificación de Origin).

DOCUMENTO
docs/backend/integraciones-acceso.md: qué hace cada puerto, variables, cómo probarlo en staging, y los pasos manuales de la gente (cuenta de Google, URI de retorno).

CRITERIOS DE ACEPTACIÓN
- Los tests del dominio no hacen llamadas de red.
- Pruebas de contrato de cada adaptador real con respuestas grabadas (incluye un id_token con firma inválida, uno vencido y uno con nonce distinto).
- La API no arranca sin variables obligatorias en staging.
Muéstrame solo los errores al ejecutar comandos.
```

**Puerta de salida (gente):** [ ] Cuenta de Google creada y variables cargadas en Railway (staging). [ ] Textos de correo aprobados. [ ] Decisión sobre Resend (gratis o Pro) tomada.

---

### P5. API: flujos de acceso · IA · Opus 5.5 (complemento de B4)

```
Sesión P5: flujos de acceso al estilo Shopify en la API (complemento de B4).
Lee solo apps/api/CLAUDE.md, docs/backend/decisiones.md, la nota de P4 y de B4 (o B3 si B4 no ha corrido), docs/acceso/acceso-estilo-shopify.md (secciones 3 y 4) y las operaciones de acceso de api/openapi.yaml (0.2 acordada).
Puedes tocar solo: apps/api/src/modules/auth, apps/api/src/modules/team (solo membresías), apps/api/src/modules/onboarding, apps/api/migrations, apps/api/src/shared/security y sus tests.
No explores fuera de esas carpetas. Resume tu plan en 5 líneas y señala decisiones abiertas antes de codificar. Si una operación o un campo no está en api/openapi.yaml, NO lo inventes: propón el cambio y detente.

OBJETIVO
Implementar el contrato 0.2: acceso por correo primero, código de 6 dígitos, Google, registro en pasos, selector de negocio y métodos de acceso, sin debilitar nada de B4 (argon2id, JWT en memoria, refresh rotado, roles).

DATOS (migración nueva, o agrégalo a B3 si aún no corrió)
- users: passwordHash opcional; emailVerifiedAt.
- identities: userId, provider, subject, email, emailVerified, createdAt; índice único (provider, subject) e índice por userId.
- auth_tokens (la colección de B3): nuevos tipos "otp_login", "otp_signup" y "signup_session", con hash (HMAC-SHA256 con OTP_PEPPER), attempts, expiración y TTL. Los códigos y las sesiones de registro nunca se guardan en claro.
- refresh_tokens: la familia guarda activeTenantId.
- onboarding_progress: respuestas de bienvenida y estado.
- Documenta cada colección nueva en docs/backend/modelo-datos.md (campos, índices, TTL, tamaño estimado).

FLUJOS
- POST /auth/otp/request: verifica captcha y presupuesto de correos; responde siempre 202. Si la cuenta existe, envía el código; si no existe, no envía nada, y el tiempo de respuesta debe ser indistinguible (encola el envío en la colección jobs en ambos casos).
- POST /auth/otp/verify: compara el hash en tiempo constante; suma un intento por fallo; al llegar a 5, invalida el código; un código sirve una sola vez. Éxito = misma sesión que /auth/login (access token + cookie de refresh) y registro en audit_log.
- POST /auth/signup: captcha; si el correo ya tiene cuenta, envía el correo "ya tienes una cuenta" en lugar de un código; la respuesta es idéntica en ambos casos.
- POST /auth/signup/verify: valida el código y entrega la cookie de sesión de registro (httpOnly, Secure, SameSite=Lax, Path=/api/v1/auth/signup, 30 minutos, un solo uso).
- POST /auth/signup/complete: exige esa cookie; en una transacción crea usuario (con contraseña argon2id si la envió), negocio, membresía owner, suscripción en prueba (la lógica completa es de B14) y onboarding_progress; inicia sesión. Si algo falla, no queda nada a medias.
- Google: GET /auth/google/start guarda state, nonce y verificador PKCE en una cookie firmada y de corta vida (SameSite=Lax, porque la vuelta desde Google es una navegación entre sitios). GET /auth/google/callback valida state y nonce, y luego: identidad conocida → inicia sesión; sin identidad pero con correo verificado en Google y cuenta existente con correo verificado → crea la identidad, avisa por correo y entra; correo sin cuenta → crea la sesión de registro y redirige a "new". Cualquier error redirige al front con un reason genérico, sin detalles.
- POST /auth/switch-tenant: verifica la membresía, emite un access token con el nuevo tenantId y actualiza activeTenantId en la familia; registra en audit_log.
- GET /auth/me con memberships, activeTenantId, methods y estado de onboarding.
- PUT /auth/password: exige reautenticación reciente (contraseña actual o código); revoca las otras sesiones. DELETE /auth/identities/{id}: devuelve AUTH_LAST_METHOD si sería el último método. POST /auth/google/link: misma validación que el callback, pero sobre la sesión actual.
- POST /auth/forgot-password: ofrece código además del enlace; neutral.
- PUT /onboarding/profile: guarda las tres respuestas, todas opcionales.

SEGURIDAD
- Límites por correo y por IP en códigos, registro y login, con 429 y Retry-After; presupuesto diario de correos: al agotarse, AUTH_CODE_UNAVAILABLE.
- returnTo solo como ruta relativa permitida; el front es el que redirige.
- audit_log: login por código, login por Google, registro completado, vinculación y desvinculación, cambio de contraseña, cambio de negocio.
- Nada sensible en logs: ni códigos, ni tokens, ni correos completos (enmascara).

LÍMITES DEL FREE TIER
Sin escrituras en cada petición autenticada; TTL en códigos, sesiones de registro y contadores; medir el tamaño que añaden las colecciones nuevas.

CRITERIOS DE ACEPTACIÓN
- Tests de integración (con el adaptador de correo de pruebas): registro completo por código, registro con Google, login por código, login por contraseña, login por Google con cuenta existente, cambio de negocio.
- Tests de seguridad: respuestas idénticas para correos existentes e inexistentes (cuerpo, código HTTP y orden de magnitud del tiempo); código reutilizado; 6.º intento; state o nonce incorrectos; sesión de registro reutilizada o vencida; vinculación con correo no verificado rechazada; último método no se puede quitar.
- La matriz x-roles sigue pasando operación por operación.
- typecheck, lint, test y build en verde.
Muéstrame solo los errores al ejecutar comandos.
```

---

### P6a. Verificación del front (conversación nueva) · P6b. Verificación de la API (conversación nueva)

Pega cada uno en una **conversación nueva**: quien escribió el código no se califica a sí mismo.

```
Eres un revisor independiente en una conversación nueva: no escribiste este código. Lee solo
<CLAUDE.md del front>, la nota de P2 y P3, api/openapi.yaml (0.2 acordada) y el diff de la rama
(git diff <rama base>...HEAD). No te fíes de afirmaciones: cada SÍ necesita evidencia ejecutada por ti.
Revisa el front de acceso. Tabla: Punto | ¿Cumple? (SÍ/NO) | Evidencia (comando o archivo:línea).
Si algún punto es NO, NO lo corrijas tú: lista qué falta y dónde.
1. Todos los tipos de API vienen del contrato generado; ninguna llamada ni tipo escritos a mano.
2. Ninguna pantalla distingue cuentas existentes de inexistentes (revisa textos y flujos).
3. El paso 2 del acceso es idéntico para cualquier correo (prueba o captura).
4. Ningún token, contraseña ni código en localStorage, sessionStorage, URL ni logs (prueba).
5. returnTo rechaza URLs externas, //host, javascript: y barras invertidas (tests).
6. El retorno de Google funciona sin tokens en la URL y con el refresh en single-flight.
7. Cambio de negocio limpia la caché del negocio anterior (test).
8. 429 muestra cuenta regresiva con Retry-After; AUTH_CODE_UNAVAILABLE oculta el envío de códigos (tests).
9. OtpInput: pegar 6 dígitos, autocompletado y envío automático (tests).
10. Accesibilidad: axe sin errores por pantalla; foco correcto al cambiar de paso; operable con teclado.
11. Funciona a 360 px y en tema oscuro (capturas).
12. Ningún texto incrustado en componentes; sin marca, logotipos ni textos copiados de Shopify.
13. typecheck, lint, test y build en verde.
```

```
Eres un revisor independiente en una conversación nueva: no escribiste este código. Lee solo
apps/api/CLAUDE.md, la nota de P4, P5 y B4, api/openapi.yaml (0.2 acordada) y el diff de la rama.
No te fíes de afirmaciones: cada SÍ necesita evidencia ejecutada por ti.
Revisa la API de acceso. Tabla: Punto | ¿Cumple? (SÍ/NO) | Evidencia (comando o archivo:línea).
Si algún punto es NO, NO lo corrijas tú: lista qué falta y dónde.
1. Respuestas de /auth/otp/request, /auth/signup y /auth/forgot-password idénticas para correos existentes e inexistentes (cuerpo, código HTTP y tiempo).
2. Códigos solo como hash HMAC con pepper; consulta de muestra en la base; un código sirve una sola vez; el 6.º intento falla.
3. Comparaciones en tiempo constante (muestra el código).
4. Verificación del id_token de Google: firma, iss, aud, exp y nonce; tests con tokens inválidos.
5. state y PKCE obligatorios en el callback; cookie con los atributos correctos (muestra Set-Cookie).
6. Vinculación automática solo con correo verificado en ambos lados; caso contrario, rechazada (test).
7. El registro no deja datos a medias si falla (test de la transacción).
8. La sesión de registro es de un solo uso, vence y no viaja en la URL.
9. Cambio de negocio exige membresía y deja registro en audit_log (test).
10. No se puede quitar el último método de acceso (test).
11. Presupuesto diario de correos: al agotarse, AUTH_CODE_UNAVAILABLE (test).
12. Captcha verificado en el servidor en solicitud de código y registro (test).
13. Nada sensible en logs (busca códigos, tokens y correos completos).
14. Las colecciones nuevas tienen TTL, índices y tamaño documentados en modelo-datos.md.
15. La matriz x-roles y la suite de B4 siguen en verde.
16. typecheck, lint, test y build en verde.
```

**Puerta de salida (gente, después de ambas verificaciones):**
- [ ] Registro completo desde un teléfono real: llega el correo con el código, se crea el negocio y se llega al panel con la prueba activa.
- [ ] Login con código, con contraseña y con Google, con una cuenta real de prueba.
- [ ] Recargar la página mantiene la sesión sin guardar tokens en el navegador.
- [ ] Con dos negocios, el selector funciona y los datos no se mezclan.
- [ ] Revisión del consumo de correos del día en Resend.
→ Todo en SÍ: anota en `docs/backend/decisiones.md` la decisión de acceso y la fecha, y sigue con B4.

---

### P7. Fase 2: passkeys y verificación en dos pasos · IA + gente · Opus 5.5 (solo con dominio comprado)

**Antes (gente):** [ ] Dominio comprado y configurado. [ ] Decidir el RP ID (recomendado: el dominio principal, para que valga en todos los subdominios; no se puede cambiar después sin volver a registrar las passkeys). [ ] `ENCRYPTION_MASTER_KEY` creada y respaldada. [ ] Variables `WEBAUTHN_RP_ID`, `WEBAUTHN_RP_NAME`, `WEBAUTHN_ORIGINS` cargadas.

```
Sesión P7: passkeys (WebAuthn) y verificación en dos pasos con app autenticadora.
Lee solo apps/api/CLAUDE.md, docs/backend/decisiones.md, las notas de P4, P5 y B4, docs/acceso/acceso-estilo-shopify.md (secciones 1 a 3), <CLAUDE.md del front> y las operaciones de acceso de api/openapi.yaml.
Puedes tocar solo: apps/api/src/modules/auth, apps/api/src/shared/security, apps/api/migrations, <carpeta del front>/src/features/auth y api/openapi.yaml (solo para proponer, versión "0.3 propuesta"), y sus tests.
No explores fuera de esas rutas. Resume tu plan en 5 líneas y señala decisiones abiertas antes de codificar. Si falta algo en el contrato, NO lo inventes: propón el cambio y detente hasta que la gente lo apruebe.

OBJETIVO
Agregar un método de acceso sin contraseña (passkey) y un segundo paso opcional (TOTP con códigos de recuperación), sin romper el flujo de la fase 1.

PASSKEYS
- Se crean solo con correo verificado y sesión reciente, desde Seguridad. Sugerir una segunda passkey en otro dispositivo.
- Registro y autenticación con una librería WebAuthn mantenida del lado del servidor; el desafío (challenge) se guarda con caducidad corta y se borra al usarse; credenciales detectables (resident keys) requeridas y autenticador de plataforma preferido; se guarda el contador de firmas y se verifica.
- Login: botón "Iniciar sesión con passkey" en el paso 1 (sin escribir correo) y opción en el paso 2. No rellenes automáticamente passkeys en el campo de correo hasta probarlo en escritorio: Shopify reportó confusión cuando la persona no tiene ninguna.
- Lista de passkeys con nombre, dónde se guardó y fecha de creación; se pueden renombrar y eliminar (nunca la última si es el único método).
- Restablecer la contraseña NO elimina las passkeys, pero sí revoca todas las sesiones. Avisa de ello en la interfaz.

VERIFICACIÓN EN DOS PASOS
- TOTP con secreto cifrado por campo (ENCRYPTION_MASTER_KEY), 10 códigos de recuperación de un solo uso guardados como hash, y confirmación del primer código antes de activar.
- Se pide después del método de acceso, salvo que el acceso haya sido con passkey (la passkey ya es un factor fuerte); documenta esta decisión.
- El owner puede exigir 2FA a todo el equipo; quien no lo tenga activado lo configura en su siguiente acceso.
- Límites de intentos y registro en audit_log de activación, desactivación y uso de códigos de recuperación.

DATOS Y CONTRATO
Colecciones nuevas (passkeys, mfa_totp, recovery_codes, webauthn_challenges con TTL) con índices y tamaño documentados. Operaciones nuevas en el contrato 0.3 propuesta; el front las consume solo cuando la gente las apruebe.

CRITERIOS DE ACEPTACIÓN
- Registro y login con passkey probados con un autenticador virtual; challenge reutilizado y origen o RP ID incorrectos rechazados; contador de firmas regresivo detectado.
- TOTP y códigos de recuperación probados, incluido el bloqueo por intentos.
- Prueba manual en un teléfono real y en un computador con gestor de contraseñas.
- typecheck, lint, test y build en verde.
Muéstrame solo los errores al ejecutar comandos.
```

---

## 7. Riesgos y costos

- **Cuota de Resend (100/día en el plan gratuito):** es el costo oculto del código por correo. Controlado con presupuesto diario, captcha y límites; el paso a Pro cuesta 20 USD al mes.
- **Cookies entre sitios en staging:** si el front y la API no comparten sitio, la sesión puede no mantenerse. Verificar temprano.
- **Cambio de contrato 0.1 → 0.2:** rompe `/auth/verify-email` y `/auth/resend-verification`. Aceptable porque el backend aún no existe; el front regenera mocks.
- **Google en modo prueba:** tope de 100 usuarios de prueba; revisar los requisitos de publicación al salir de beta.
- **Passkeys sin dominio:** quedarían atadas al dominio temporal. Por eso están en la fase 2.
- **Costo nuevo de infraestructura:** ninguno en la fase 1 (Google OAuth no cobra). Fase 2: ninguno.

## 8. Fuentes

- [Iniciar sesión en Shopify](https://help.shopify.com/manual/your-account/logging-in)
- [Servicios de inicio de sesión de Shopify](https://help.shopify.com/en/manual/your-account/logging-in/login-services)
- [Passkeys en Shopify](https://help.Shopify.com/en/manual/your-account/logging-in/passkeys)
- [Verificación en dos pasos al iniciar sesión](https://help.Shopify.com/en/manual/your-account/logging-in/two-step-authentication/two-step-login)
- [Cuentas de clientes de Shopify](https://help.shopify.com/manual/customers/customer-accounts)
- [Cambiar entre tiendas de Shopify](https://help.shopify.com/en/manual/your-account/shopify-admin)
- [Passkeys en los flujos de autenticación de Shop (ingeniería de Shopify)](https://shopify.engineering/supporting-passkeys-in-shop-authentication-flows)
- [Flujo de registro de Shopify (fuente de terceros)](https://avada.io/blog/sign-up-for-shopify/)
- [Google: preparación para producción de OAuth](https://developers.google.com/identity/protocols/oauth2/production-readiness/overview)
- [El RP ID de WebAuthn no se puede cambiar](https://mojoauth.com/blog/webauthn-rp-id-passkey-decision.md)