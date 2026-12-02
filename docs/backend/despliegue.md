# Despliegue del API y validación con proveedores reales

Guía operativa (no es una fuente de decisiones: estas viven en `docs/backend/decisiones.md`). Todo lo marcado «PROPUESTA» es ajustable. Nunca pegues un secreto real en el repositorio, en un archivo `.env.example` ni en un chat: van solo en el gestor de secretos de Railway o en un `.env` local (ignorado por git).

## 1. Secretos que se generan

```
npm -w apps/api run keys:generate
```

Imprime, solo por la salida estándar: `JWT_PRIVATE_KEY`, `JWT_PUBLIC_KEY`, `CODE_HASH_SECRET`, `ENCRYPTION_MASTER_KEY`, `JOBS_SECRET` y `META_VERIFY_TOKEN`. Pégalos en Railway y no los guardes en ningún otro lugar, salvo una copia de `ENCRYPTION_MASTER_KEY` en un gestor de contraseñas: **perderla deja ilegibles las credenciales de pasarelas, canales e integraciones de todos los negocios.** Para rotarla: pasa la vigente a `ENCRYPTION_PREVIOUS_KEYS` (`k1:base64`), pon la nueva en `ENCRYPTION_MASTER_KEY` y cambia `ENCRYPTION_KEY_ID`.

## 2. Variables de producción

Con `NODE_ENV=production` el API **no arranca** si falta algo de «Obligatorias» (la configuración nombra las variables, nunca sus valores).

| Grupo | Variables | Notas |
|---|---|---|
| Obligatorias | `MONGODB_URI`, `MONGODB_DB_NAME`, `JWT_PRIVATE_KEY`, `JWT_PUBLIC_KEY`, `CODE_HASH_SECRET`, `ENCRYPTION_MASTER_KEY`, `JOBS_SECRET` | Usuario de Mongo con `readWrite` sobre su base, no `atlasAdmin`. |
| Direcciones | `API_PUBLIC_URL` (https), `APP_BASE_URL` (panel), `STORE_PUBLIC_DOMAIN`, `CORS_ALLOWED_ORIGINS` (https, lista exacta, sin `*`) | El panel y el API deben compartir dominio registrable para la cookie de refresh. |
| Cookies y proxy | `COOKIE_SECURE=true`, `TRUST_PROXY=1` | Número de proxies de confianza delante del API (Railway: 1). La IP real sale de `X-Forwarded-For` y alimenta los límites de frecuencia. `NODE_ENV` es obligatorio: sin él el API no arranca. |
| Correo y captcha | `MAIL_PROVIDER=resend`, `RESEND_API_KEY`, `MAIL_FROM`, `CAPTCHA_PROVIDER=turnstile`, `TURNSTILE_SECRET_KEY` | `log` y `off` están prohibidos en producción. |
| Archivos | `FILE_STORAGE_PROVIDER=r2`, `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`, `FILE_PUBLIC_BASE_URL` | El bucket es privado; las imágenes públicas salen por el CDN o un dominio propio. Recomendado: crear un segundo bucket **sin acceso público ni dominio** y fijar `R2_PRIVATE_BUCKET` (RUT y adjuntos de clientes; solo direcciones temporales firmadas). Los archivos ya guardados en `R2_BUCKET` no se mueven solos: copiarlos antes de cambiar la variable. |
| Google y passkeys | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI` (https), `WEBAUTHN_RP_ID`, `WEBAUTHN_ORIGINS` (https) | `GOOGLE_REDIRECT_URI` = `https://<api>/api/v1/auth/google/callback`. |
| Meta | `META_APP_ID`, `META_APP_SECRET`, `META_VERIFY_TOKEN`, `META_REDIRECT_URI` | Sin las tres primeras la conexión de canales responde 502 y el webhook rechaza todo. La conexión queda ligada a una cookie: `META_REDIRECT_URI` debe estar en el **mismo host** desde el que el panel llama al API (con proxy, `https://<panel>/api/v1/channels/connect/callback`); en otro host termina en `state_mismatch`. |
| Bot | `GEMINI_API_KEY` (+ `GEMINI_MODEL`, `LLM_*` opcionales) | Sin llave el bot no responde y las conversaciones pasan a una persona. |
| Integraciones | `SIIGO_PARTNER_ID`, `SERVIENTREGA_API_URL`, `COORDINADORA_API_URL`, `INTERRAPIDISIMO_API_URL` | Opcionales: cada una activa solo su proveedor. |
| Facturación | `INVOICE_STAMPING_ENABLED` (por omisión `false`) | Apagado, las facturas quedan como borrador pendiente en Siigo o Alegra. Se enciende cuando el mapeo fiscal esté validado con una cuenta real. |

Antes de cambiar el tráfico: `GET /ready` debe responder 200 (comprueba Mongo).

## 3. Trabajos programados (cron de Railway)

El API no tiene planificador interno: un servicio de cron de Railway llama a cada trabajo con `Authorization: Bearer <JOBS_SECRET>`:

```
curl -fsS -X POST -H "Authorization: Bearer $JOBS_SECRET" "$API_PUBLIC_URL/internal/jobs/<nombre>"
```

| Trabajo | Qué hace | Frecuencia (PROPUESTA) |
|---|---|---|
| `queue` | Atiende la cola de reintentos | cada 5 min |
| `bot-recover-unanswered` | Retoma mensajes que el bot no respondió (turno cortado por un reinicio) | cada 5 min |
| `payments-expire-attempts` | Cierra cobros de Wompi vencidos | cada 15 min |
| `orders-cancel-unpaid` | Cancela pedidos sin pago vencidos y devuelve su inventario | cada 60 min |
| `billing-expire-charges` | Cierra los enlaces de cobro de suscripción vencidos | cada 15 min |
| `billing-renewal-notices` | Avisa por correo la renovación del plan (un correo por vencimiento) | 1 vez al día (13:00 UTC) |
| `payments-verify-providers` | Revisa las llaves de Wompi de cada negocio | 1 vez al día |
| `conversations-expire-media` | Borra adjuntos con más de 90 días (decisión 18) | 1 vez al día |
| `catalog-orphan-images` | Borra imágenes sin referencias | 1 vez al día |

Cada llamada responde `{ name, status, result }`; un 401 es el secreto equivocado y un 404 un nombre que no existe. Los trabajos son idempotentes: repetir uno no duplica nada.

**Cómo se programan en Railway (IaC, recomendado).** Los 9 servicios de cron están declarados en `.railway/railway.ts` (imagen `curlimages/curl`, comando, programación UTC y `restartPolicyType: NEVER`). Las variables no se gestionan desde código (`managed: false`): cada servicio lleva `JOBS_SECRET=${{api.JOBS_SECRET}}` y `API_PUBLIC_URL=${{api.API_PUBLIC_URL}}`, referencias al servicio `api`.

```
npm install --no-save railway        # SDK oficial; no entra al package.json
railway config plan                  # debe listar solo servicios cron-*; nunca `api`
railway config apply --yes
railway variables --service cron-<trabajo> --environment staging --set 'JOBS_SECRET=${{api.JOBS_SECRET}}' --set 'API_PUBLIC_URL=${{api.API_PUBLIC_URL}}'   # solo en servicios nuevos
railway cron run --service cron-queue --yes && railway cron list --service cron-queue
```

En Windows, el SDK llama a `railway --version` con el ejecutable de `$_`/PATH y falla con el shim `railway.cmd` (Git Bash pisa `$_`). Desde PowerShell: `$env:_ = "$env:APPDATA
pm
ode_modules@railwaycliinailway.exe"` antes de `railway config plan|apply`.

**Alternativa manual (panel de Railway, un servicio por trabajo):**

1. En el proyecto `salepilot_api`, entorno **staging**: *New → Empty Service*, nombre `cron-<trabajo>` (por ejemplo `cron-queue`).
2. *Settings → Source → Docker Image*: `curlimages/curl:8.10.1`.
3. *Variables*: `JOBS_SECRET=${{api.JOBS_SECRET}}` y `API_PUBLIC_URL=${{api.API_PUBLIC_URL}}` (referencias al servicio `api`: el secreto no se copia ni se pega).
4. *Settings → Deploy → Custom Start Command*: `sh -c 'curl -fsS -X POST -H "Authorization: Bearer $JOBS_SECRET" "$API_PUBLIC_URL/internal/jobs/<trabajo>"'` (con `sh -c`: Railway no usa shell y sin él las variables no se expanden).
5. *Settings → Cron Schedule* (UTC) con la frecuencia de la tabla. Un cron de Railway debe terminar solo: `curl -f` falla con código distinto de 0 si el API responde 4xx/5xx y la ejecución queda marcada como fallida.

`node scripts/jobs.mjs list` imprime los siete bloques (programación y comando) listos para copiar. Para probar un trabajo sin esperar al cron, sin imprimir el secreto:

```
railway run --service api --environment staging node scripts/jobs.mjs run queue
node scripts/jobs.mjs run all      # los siete, con API_URL y JOBS_SECRET en el entorno
```

Una respuesta `HTTP 200` con `"status":"completed"` es éxito; 401 = secreto equivocado; 404 = nombre inexistente (o `JOBS_SECRET` sin definir en el API: sin él las rutas no se registran).

## 4. Webhooks que se registran

- **Meta:** `https://<api>/webhooks/canales/meta`; token de verificación = `META_VERIFY_TOKEN`; el App Secret firma los eventos.
- **Wompi:** `https://<api>/webhooks/pagos/<tenantId>` por negocio (el panel muestra la dirección); el secreto de eventos lo pega cada negocio.
- **Wompi, suscripciones (cuenta de la plataforma):** `https://<api>/webhooks/suscripciones` en el panel de Wompi de SalePilot. Variables del API: `WOMPI_PLATFORM_PUBLIC_KEY`, `WOMPI_PLATFORM_INTEGRITY_SECRET` y `WOMPI_PLATFORM_EVENTS_SECRET` (todas o ninguna; llaves `pub_test_…` = sandbox, `pub_prod_…` = producción). Sin ellas, contratar y renovar responden 503. Los dos servicios de cron nuevos (`billing-expire-charges`, `billing-renewal-notices`) llevan `JOBS_SECRET=${{api.JOBS_SECRET}}` y `API_PUBLIC_URL=${{api.API_PUBLIC_URL}}`.
- **Google:** el callback de OAuth es `GOOGLE_REDIRECT_URI`.

## 5. Validación con proveedores reales

Cada paso se hace con una cuenta de **pruebas** y se marca en `docs/backend/decisiones.md` cuando pasa (de «implementada, sin validar» a «validada»).

**Gemini** (necesita `GEMINI_API_KEY`)
1. Con la llave en un `.env` local, `POST /bot-config/simulate` desde el panel o un token de prueba: debe responder 200 con texto y `sources`.
2. Comprueba que `usage.ai_tokens` de `/billing/entitlements` sube con lo que Google informa (`usageMetadata`).
3. Si responde 4xx: revisa el nombre del modelo (`GEMINI_MODEL`; los modelos se retiran: el 404 dice cuál usar) y que la salida sea JSON (`responseMimeType`). Un 403 `leaked` es una llave expuesta: se revoca y se crea otra. Un 429 es la cuota del plan gratuito y un 503, demanda alta del modelo. Validado el 2026-11-19 con `gemini-3.5-flash-lite`.
4. Pasa a facturación pagada con el primer cliente real (decisión 15).

**Meta (WhatsApp, Messenger, Instagram)**
1. App de Meta en modo desarrollo con un número de prueba de WhatsApp Cloud API; registrar el webhook (sección 4) y suscribir `messages`.
2. Conectar el canal desde el panel (`/channels`): debe volver con `?connected=` y no con `?error=`.
3. Escribir al número: debe crearse contacto, conversación y mensaje; responder desde el panel: estados `sent`, `delivered`, `read`.
4. Adjunto (foto, audio, PDF): se guarda en `{tenantId}/media/` y se ve por la dirección temporal.
5. Contrastar rutas de la Graph API, permisos (`META_SCOPES`) y forma de los eventos con la documentación vigente de la versión configurada en `META_GRAPH_URL`.
6. Mensaje fuera de las 24 horas: debe responder 422 `outside_window` sin llamar a Meta. Las plantillas de WhatsApp se envían a Meta para su aprobación (cuenta de WhatsApp Business real).

**Google y passkeys**
1. Registro e inicio de sesión con Google desde el dominio real (el callback debe coincidir exacto).
2. Passkeys: crear y usar una desde el dominio real (`WEBAUTHN_RP_ID` y `WEBAUTHN_ORIGINS` coinciden con el panel).

**Wompi**
1. Llaves de sandbox en el panel → debe quedar `connected`.
2. Compra con pago en línea de la tienda de prueba; confirmar que el pedido pasa a `paid` solo por el webhook.
3. Reembolso total y parcial; transacción rechazada y vencida.
4. Si `WOMPI_CONFIRM_TRANSACTIONS=true` resultara incompatible con la cuenta real, se apaga: es una defensa, no un requisito de Wompi.

**Alegra y Siigo**
1. Conectar con credenciales de prueba; emitir una factura de un pedido pagado.
2. Siigo: confirmar el `Partner-Id`, el mapeo fiscal (tipo de documento, vendedor, cliente con identificación) y si una factura rechazada se reenvía por la API.
3. Alegra: completar cliente con identificación e impuestos por línea.

**Transportadoras**: no hay documentación pública; primero se pide el manual (sección 6).

## 6. Qué pedir y a quién

- **Transportadoras (Servientrega, Coordinadora, Interrapidísimo):** manual de integración vigente, ambiente de pruebas y cuenta de pruebas; preguntar cuáles son credenciales de la cuenta y cuáles datos de cada envío (origen, división, convenio), cómo se consultan los estados del envío y si hay webhooks.
- **Siigo (`soporteapi.aliados@siigo.com`):** alta de SalePilot como aliado y su `Partner-Id`; si una factura rechazada por la DIAN puede reenviarse por la API y si conserva el consecutivo; documento y vendedor por defecto de la cuenta.
- **Meta, Google, Shopify y WooCommerce:** registrar las aplicaciones de SalePilot (OAuth) para conectar Shopify, WooCommerce, el catálogo de Meta y Google Merchant. Es lo que falta para que `POST /integrations/connect-sessions` deje de responder 502.

## 7. Correo: verificar un dominio en Resend y cambiar `MAIL_FROM`

Con `MAIL_FROM=SalePilot <onboarding@resend.dev>` Resend solo entrega al correo dueño de la cuenta; el resto rebota o no llega. Para enviar a cualquier persona:

1. En Resend → *Domains → Add Domain*: un subdominio de envío (por ejemplo `mail.<dominio>`; aísla la reputación del dominio principal). Región cercana a Railway.
2. Copiar los registros que Resend muestra y crearlos en el DNS del dominio: **SPF** (TXT `send.mail` → `v=spf1 include:amazonses.com ~all`) y **DKIM** (TXT `resend._domainkey.mail`) con los valores exactos del panel; opcional **MX** de rebotes. Añadir **DMARC** (TXT `_dmarc.<dominio>`, empezar con `v=DMARC1; p=none; rua=mailto:<buzón>`) y endurecerlo a `quarantine` cuando los informes salgan limpios.
3. *Verify DNS Records* en Resend. Esperar estado **Verified** (minutos a horas por la propagación).
4. Cambiar la variable en Railway (entorno staging, servicio `api`): `MAIL_FROM="SalePilot <no-reply@mail.<dominio>>"`. El API la lee al arrancar: redesplegar o reiniciar.
5. Probar: registrar una cuenta con un correo ajeno al dueño de Resend y comprobar que llega el código; revisar *Resend → Logs* (entregado / rebotado) y la cabecera del mensaje (`dkim=pass`, `spf=pass`).

No requiere cambios de código. La llave `RESEND_API_KEY` no cambia; si se creó con permiso *Sending access* restringido a un dominio, crearla de nuevo con el dominio verificado.

## 8. Tiendas por subdominio: qué hace falta fuera de `netlify.app`

Hoy, con `salepilot-staging.netlify.app`, solo funciona el panel: cada tienda vive en `<slug>.<STORE_PUBLIC_DOMAIN>` y `netlify.app` no permite comodines propios. Para las tiendas hace falta un **dominio propio** (`<dominio>`):

1. **Netlify:** *Domain management → Add a domain* `<dominio>`; añadir el dominio con comodín `*.<dominio>` (necesita DNS de Netlify: delegar los *nameservers* del dominio a Netlify, o un `CNAME *` hacia `<sitio>.netlify.app` si el DNS externo lo permite) y esperar el certificado comodín (Let's Encrypt, automático con DNS de Netlify). El panel puede quedar en `app.<dominio>` (excluir ese host del comodín: es un dominio explícito del sitio).
2. **Variables del API (Railway, staging):** `STORE_PUBLIC_DOMAIN=<dominio>`; `APP_BASE_URL=https://app.<dominio>`; `CORS_ALLOWED_ORIGINS` con los orígenes exactos del panel (`https://app.<dominio>`) — las tiendas llaman al API por el proxy `/api` de su propio host, sin CORS; `WEBAUTHN_RP_ID=<dominio>` y `WEBAUTHN_ORIGINS=https://app.<dominio>` (el origen debe ser el dominio o un subdominio de `WEBAUTHN_RP_ID`; las passkeys ya registradas con el RP ID anterior dejan de servir: avisar y volver a registrarlas); `GOOGLE_REDIRECT_URI=https://app.<dominio>/api/v1/auth/google/callback` (o la URL pública del API) y registrar la **misma** URI en Google Cloud Console → *Credentials → OAuth client → Authorized redirect URIs*; `META_REDIRECT_URI` en el mismo host del panel.
3. **Variables del front (build de Netlify):** `VITE_PUBLIC_DOMAIN=<dominio>`; reconstruir y desplegar (las `VITE_*` se fijan al compilar).
4. **Cookies:** el refresh es `httpOnly` en el dominio registrable: panel y API deben compartirlo (`app.<dominio>` y proxy `/api` lo cumplen).
5. **R2/CSP:** si el origen de imágenes cambia, ajustar `FILE_PUBLIC_BASE_URL` y la CSP de `netlify.toml` (`img-src`).

Lista de verificación (tras redesplegar API y front):
- [ ] `GET https://api…/ready` responde 200.
- [ ] `https://app.<dominio>` carga el panel; login con contraseña, Google y passkey funcionan.
- [ ] `https://<slug>.<dominio>/` muestra la tienda publicada (no el panel, no 404) con certificado válido.
- [ ] `https://<slug-inexistente>.<dominio>/` responde la página «tienda no disponible», no la de otra tienda.
- [ ] Chat de la tienda: enviar un mensaje; no aparece «Reconectando» durante 2 minutos.
- [ ] Carrito → checkout en la tienda llama a `/api/v1/store/...` por su propio host (pestaña Red) sin errores CORS.
- [ ] Registro de correo llega a una dirección ajena a Resend (sección 7).
- [ ] Una passkey nueva se registra y se usa; Google devuelve al panel sin `redirect_uri_mismatch`.
