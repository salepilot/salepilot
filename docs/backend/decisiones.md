# Decisiones del backend (Sesión B0)

Fecha: 2026-10-26 · Actualizado: 2026-10-27 (revisión de costos y escalabilidad; sin Docker, desarrollo desde la nube; suscripciones con Wompi en vez de Stripe) · Ubicación sugerida en el repo: `docs/backend/decisiones.md`

Esta es la **única fuente de verdad de decisiones de APIs y backend**. Las del front y el producto viven solo en `docs/decisiones.md`; no se repiten en otros documentos.

Estados: **Decidido** (confirmado por ti) · **Recomendado** (propuesto, falta tu confirmación) · **Verificar** (dato que debes comprobar en la fuente oficial antes de construir).

## 1. Tabla de decisiones

| # | Decisión | Elección | Estado | Notas |
|---|----------|----------|--------|-------|
| 1 | Contrato | `api/openapi.yaml` en "0.1 acordada" + `docs/contrato-insumos.md` validado | Decidido (confirmado) | El backend implementa el contrato, no lo reinterpreta. Sin esto no se sigue. |
| 2 | Ubicación del backend | `apps/api` dentro del monorepo del front, en la organización de GitHub `salepilot` | Decidido (organización) | Comparte contrato y tipos TypeScript. Repositorio privado. |
| 3 | Hosting del API | Railway (plan de pago, siempre encendido) | Decidido | Sin "sueño": los webhooks de WhatsApp y pagos no se retrasan. Facturación por consumo: los límites de uso son del workspace, no del proyecto ni del entorno. Alerta por correo siempre; el límite duro (mínimo 10 USD) apaga todas las cargas del workspace y se evalúa contra el uso estimado del periodo completo. Usarlo solo si el workspace contiene únicamente staging; con producción, solo alertas o un workspace aparte. |
| 4 | Entornos de base de datos | Tres proyectos en Atlas: `dev` y `staging` con clúster M0; `prod` sin clúster hasta tener clientes | Recomendado | Sin Docker (no hay laptop). Un clúster gratuito por proyecto de Atlas. Las pruebas automáticas usan Mongo en memoria. |
| 5 | Clústeres Atlas | `staging`: M0 (Free). `prod`: Flex (solo beta sin cobros reales) o M10 (con pedidos o pagos reales) | Recomendado | M0: 512 MB, ~100 ops/s, 500 conexiones, sin respaldos ni SLA, solo staging. Flex: ~8–30 USD/mes con tope. M10: ~58 USD/mes. Verificar si Flex incluye respaldos. Anotar región y proveedor. |
| 6 | Usuarios de BD | Uno solo para la app (`readWrite` sobre su base, no `atlasAdmin`) y uno de solo lectura para soporte | Recomendado | Contraseñas de 32+ caracteres generadas por gestor. |
| 7 | Acceso por IP | `0.0.0.0/0` si el hosting no da IP fija | Recomendado | Riesgo aceptado, ver sección 2. |
| 8 | Respaldos | `mongodump` semanal automatizado a un bucket R2 separado | Recomendado | Confirmado: los clústeres gratuitos de Atlas no permiten respaldos; la alternativa oficial es `mongodump`. En M10 usar además los respaldos de Atlas. |
| 9 | Tareas programadas | Cron de Railway llamando `POST /internal/jobs/:name`, protegido con secreto | Recomendado | Cubre recordatorios del trial, vencimientos y cancelación de pedidos sin pago. |
| 10 | Correo transaccional | Resend, subdominio `mail.` con SPF, DKIM y DMARC | Recomendado | Plan gratuito: 3.000 correos/mes, tope de 100/día y 1 dominio. Pasar a Pro (20 USD) cuando se supere 100/día. Registrar `messageId` y procesar webhooks de rebote y queja. Adaptador futuro: Amazon SES. |
| 11 | Captcha | Cloudflare Turnstile (el mismo del front) | Decidido | No interactivo. |
| 12 | Archivos | Cloudflare R2 (compatible con S3), bucket privado, URLs prefirmadas | Recomendado | Capa gratuita: 10 GB, 1 M escrituras, 10 M lecturas, sin cobro de salida. Clave con prefijo `{tenantId}/`. Solo metadatos en Mongo. Adjuntos de WhatsApp se descargan y guardan al llegar. |
| 13 | Pagos de suscripciones (tu cuenta) | Wompi con fuentes de pago (cuenta propia, sandbox creado); el calendario de cobros y reintentos lo construimos sobre la cola `jobs` | Decidido | Stripe descartado: no ofrece Colombia como país al registrarse. Alternos detrás de `SuscripcionesPort`: PayU (módulo de suscripciones propio), ePayco, y Paddle si se vende fuera de Colombia. Las tarjetas guardadas viven en el proveedor: migrar con clientes reales obliga a que registren la tarjeta de nuevo. Para activar Wompi: RUT y cuenta Bancolombia, Nequi o A la Mano (verificar). |
| 14 | Pagos de la tienda (cuenta de cada cliente) | Wompi para Colombia; Mercado Pago como segundo adaptador para otros países | Recomendado | Credenciales por tenant cifradas por campo. Webhook `/webhooks/pagos/:tenantId` con firma validada. |
| 15 | Modelo de lenguaje del bot | Gemini Flash vía `LlmPort`; plan gratuito solo en desarrollo | Decidido (criterio: gratis y escalable) | Pasar a facturación pagada con el primer cliente real. Respaldo: OpenRouter o Groq. Modelo por configuración. |
| 16 | WhatsApp | Meta app + número de prueba de WhatsApp Cloud API | Decidido (app de prueba creada) | Propietario de la app: tu cuenta personal de Facebook; agregar `salepilot.admin` como segundo administrador del portafolio. App Secret y token de verificación solo en el gestor y en variables de Railway. Webhook y verificación del negocio, con el dominio. |
| 17 | Gestor de secretos | Variables de entorno de Railway (o Doppler/1Password) | Recomendado | Nunca en el repo ni en el chat. En producción, variables selladas (no se pueden ver ni desellar); en staging, variables normales con valores de prueba. `ENCRYPTION_MASTER_KEY`: se define con el código, y perderla o cambiarla deja ilegibles los datos cifrados. |
| 18 | Retención de datos | Mensajes 90 días, eventos 30 días, auditoría 12 meses | Recomendado | Índices TTL en Mongo. Límite de 0,5 GB en M0. Ajustar según uso real. |
| 19 | Entornos | `dev` en la nube (Atlas M0 + adaptadores de prueba para archivos y correo); `staging` en un entorno aparte de Railway + Atlas M0 con llaves de prueba y datos sintéticos; `prod` aparte | Recomendado | Nunca copiar datos reales a staging. |
| 20 | Cola de trabajos | Colección `jobs` en Mongo con índices, sin Redis | Recomendado | Agregar Redis solo cuando la cola sature. |
| 21 | Cuentas y correo | Correo del proyecto `salepilot.admin@gmail.com`; GitHub: organización `salepilot` (propietario: tu cuenta personal) | Decidido | Registro de cuentas sin contraseñas. Pasar al correo del dominio cuando se compre. Railway sigue en otro correo: mover el proyecto a un workspace propio. |
| 22 | Dónde se desarrolla | Claude Code en la nube desde la app de Claude (plan Pro) sobre el repositorio de GitHub; Codespaces como alternativa gratuita; AI Studio solo para prototipar el front | Decidido (plan Pro) | Sin laptop ni Docker. El repositorio es la fuente de verdad. Verificar que la red de las sesiones permita lo que necesiten (por ejemplo, descargar dependencias). |
| 23 | Precios y facturación (contrato) | El servidor entrega por plan el precio vigente, el precio regular, los meses de lanzamiento y los precios anuales con 20 % de descuento (pesos enteros); la suscripción trae el valor que paga, el próximo valor y la fecha del cambio; el checkout recibe `interval`. La regla de costo y margen vive solo en el backend y nunca se expone | Propuesto | Los 3 meses de lanzamiento se cuentan por suscripción. La prueba es el plan Gratuito de 3 días (`trial_expired` al vencer). Ver `docs/decisiones.md` sec. 7. |

## 2. Riesgos aceptados

- **IP abierta (`0.0.0.0/0`):** mitigado con usuario de mínimos privilegios, contraseña larga, TLS obligatorio y rotación de credenciales cada 90 días.
- **M0 solo en staging:** sin respaldos ni SLA, aceptable porque no contiene datos reales.
- **Flex en producción (si se usa en beta):** puede no incluir respaldos. Mitigación: `mongodump` semanal y paso a M10 con los primeros pedidos o pagos reales.
- **Plan gratuito de Gemini:** el contenido enviado puede usarse para mejorar productos de Google y puede excluir uso comercial. Mitigación: solo datos de prueba hasta pasar a plan pagado.
- **Límites compartidos del proveedor de modelo:** son por proyecto, no por tenant. Mitigación: cola, reintentos con espera creciente y medición de tokens por tenant.
- **Cobro recurrente construido por nosotros:** Wompi no lleva planes ni reintentos de suscripción. Mitigación: cola `jobs`, reintentos con espera creciente, pruebas con el sandbox y `SuscripcionesPort` para cambiar a PayU, ePayco o Paddle.
- **Facturación por consumo en Railway:** el costo puede subir con la carga. Mitigación: alerta por correo; límite duro solo si el workspace contiene únicamente staging (aplica a todo el workspace y puede apagar todo antes de lo esperado, porque se mide contra el uso estimado).

## 3. Principios de diseño

- **Puertos y adaptadores:** `PagosTiendaPort`, `SuscripcionesPort`, `CorreoPort`, `ArchivosPort`, `LlmPort`, `CaptchaPort`. Cada proveedor es un adaptador intercambiable por configuración.
- **Multitenant:** todo documento lleva `tenantId` y todo índice lo incluye. Archivos con prefijo `{tenantId}/`.
- **Dinero:** el dinero de la tienda va a la cuenta de cada cliente; el backend nunca lo toca. El puerto de pagos debe poder evolucionar a pagos con división (marketplace) sin reescribirse.
- **Webhooks:** un pedido o suscripción cambia de estado solo después de validar la firma del webhook.
- **Configuración, no código:** nombres de modelos, regiones, plazos de retención y proveedores salen de variables de entorno.
- **Conexiones a Mongo:** un único cliente reutilizado con pool limitado, e índices con `tenantId` desde el inicio.
- **Infraestructura mínima:** una API sin estado; no agregar Redis ni servicios extra hasta que una métrica lo justifique.

## 4. Costos por etapa (USD al mes, aproximados; confirmar en cada página oficial)

| Etapa | Estimado | Composición |
|-------|----------|-------------|
| Dev | ~0 | Atlas M0, adaptadores de prueba, llaves de prueba, planes gratuitos |
| Staging | ~0–5 | Atlas M0, R2, Resend y Turnstile gratuitos; consumo en Railway |
| Beta (sin cobros reales) | ~15–40 | Railway Hobby + Atlas Flex + dominio |
| Producción con clientes | ~100 + consumo de Railway y del modelo de lenguaje | Railway Pro (20) + Atlas M10 (~58) + Resend Pro (20) + dominio |

Wompi y Meta cobran por uso, no por mensualidad: verificar tarifas vigentes. El dominio cuesta unos 10–15 USD al año (estimado).

## 5. Cuándo subir de nivel

- **Atlas M0 a Flex o M10:** primeros pedidos o cobros reales, o necesidad de respaldos.
- **Atlas Flex a M10:** pagos reales de forma sostenida o cuando Flex limite el rendimiento.
- **Resend Free a Pro:** más de 100 correos al día.
- **Railway Hobby a Pro:** un segundo miembro del equipo, o consumo que supere el crédito de forma sostenida.
- **Modelo de lenguaje gratuito a pagado:** primer cliente real.

## 5B. Importaciones y exportaciones

Decisiones y límites en `docs/decisiones.md` (sección 7B). Lo que el backend debe ofrecer: trabajos asíncronos de exportación (CSV) con URL firmada de corta vida, importación con validación en seco y confirmación, reporte de errores, auditoría, bloqueo de exportación en `trial_expired` y límites por plan.

## 5C. Totales del contacto (decisión 2026-10-29)

`totalOrdersCount` y `totalSpentCop` del contacto son **datos derivados**: la fuente de verdad son los pedidos.

| Tema | Decisión |
|---|---|
| Cálculo | Se **recalculan** desde los pedidos del contacto (consulta agregada `count` + `sum`); nunca se incrementan con `+= 1` o `+= total`. Repetir la operación da el mismo resultado, así que un reintento, un webhook repetido o una importación reintentada no duplican |
| Cuándo | Con un evento por cambio de pedido (crear, cambiar estado, reembolso, importación confirmada), fuera de la petición de la persona. Una importación recalcula una vez cada contacto afectado, no una vez por fila |
| Red de seguridad | Trabajo periódico de conciliación (cron de Railway, `POST /internal/jobs/:name`) que recalcula y repara diferencias |
| Quién | Solo el servidor. El front lo muestra; no lo calcula ni lo envía (tampoco las importaciones) |
| Pedidos importados | Cuentan igual que los demás y con su fecha de creación original |
| Supresión de datos | Pendiente: qué se conserva de los totales tras suprimir un contacto (`/contacts/{id}/erasure`) lo define la gente con asesoría legal |

**Qué pedidos cuentan (PROPUESTA aceptada el 2026-10-29, pendiente de validar con negocio y contabilidad):**
- Cuentan los pedidos con pago confirmado (`paid`) y los de pago contra entrega ya entregados (`pay_on_delivery` con estado `delivered`).
- No cuentan los cancelados (`cancelled`), los devueltos (`returned`) ni los reembolsados totalmente (`refunded`).
- Un pedido con reembolso parcial (`partially_refunded`) cuenta en `totalOrdersCount` y aporta a `totalSpentCop` lo pagado menos lo devuelto.
- `totalOrdersCount` cuenta pedidos que generaron ingreso, no intentos.

**Mocks:** usan una regla simplificada (todo pedido no cancelado) para sus datos de ejemplo y recalculan, no incrementan, los contactos afectados por una importación de pedidos. Ajustarlos a la regla real cuando se defina en el servidor.

## 6. Pendientes antes de cerrar B0

- [x] Confirmar `api/openapi.yaml` en "0.1 acordada" y las firmas en `contrato-insumos.md`.
- [x] Crear la organización de Atlas con el proyecto `dev` y su clúster M0 (sin Docker); anotar región y proveedor.
- [ ] Crear el proyecto `staging` con clúster M0 y el proyecto `prod` sin clúster.
- [ ] Conectar GitHub a Claude Code en la nube y dar acceso a la organización `salepilot`.
- [ ] Crear adaptadores de prueba (archivos en memoria, correo al registro) y pruebas con Mongo en memoria.
- [ ] Crear usuarios de BD y lista de acceso por IP para staging (el de `dev` ya está hecho).
- [ ] Confirmar si Atlas Flex incluye respaldos antes de usarlo en producción.
- [ ] Programar el `mongodump` semanal hacia R2.
- [x] Configurar en Railway: entorno `staging` con variables de prueba y alerta de gasto por correo (sin límite duro, porque el workspace tiene otras apps).
- [x] Crear cuenta de Wompi en modo sandbox para las suscripciones (Stripe descartado).
- [ ] Activar Wompi (cuenta propia) cuando haya dominio: requiere RUT y una cuenta Bancolombia, Nequi o A la Mano (verificar).
- [x] Crear la cuenta de Google AI Studio (llave de prueba) y la de Cloudflare con Turnstile.
- [ ] Crear cuentas de Resend y de Cloudflare R2 cuando se necesiten (pueden pedir tarjeta).
- [x] Crear la app de Meta y el número de prueba de WhatsApp Cloud API.
- [x] Cargar en Railway (staging) las variables de las cuentas ya creadas. Faltan las de R2, Resend y `ENCRYPTION_MASTER_KEY`.
- [ ] Agregar `salepilot.admin` como segundo administrador del portafolio de Meta.
- [ ] Reemplazar `.env.example` del repo por la versión actualizada (sin Stripe; con Wompi y los identificadores de WhatsApp).
- [ ] Comprar el dominio cuando el nombre sea definitivo y antes de activar Wompi y verificar el negocio en Meta.
- [ ] Mover el proyecto de Railway a un workspace propio con el correo del proyecto.
- [ ] Copiar `apps/api/CLAUDE.md` del kit.
- [ ] Confirmar la política de retención de datos.

Siguiente paso: revisar la puerta de salida en `sesion-B0-verificacion.md`.

## Canales e integraciones (2026-10-30)

- `POST /channels/connect-sessions` queda aprobado. Nuevo `reconnectChannelId` opcional: renueva la autorización de un canal que requiere atención sin crear otro ni gastar cupo.
- Nuevo `POST /integrations/connect-sessions` (`provider`, `name`): mismo patrón que canales (el servidor crea la sesión y el state; el front solo redirige). Consume el cupo `connectors`.
- Nuevo `DELETE /channels/{id}`: revoca la autorización con el proveedor; las conversaciones se conservan.
- `Channel` suma `accountLabel` y `statusReason` (`token_expired`, `permission_revoked`, `provider_error`); `Integration` suma `lastErrorCode` (`invalid_credentials`, `rate_limited`, `provider_unavailable`).
- `ChannelConnectErrorCode` documenta los valores de `?error=` al volver del proveedor.
- `GET /channels` y `GET /integrations` aceptan `cursor` y `limit`; todas las operaciones declaran 401, 403, 404 y 422 según corresponda. Los 402 distinguen `plan_limit_reached` y `feature_not_in_plan` (Instagram).
- Pendiente de backend: confirmar los mismos códigos de error y que el servidor valide cupo y funciones del plan en cada conexión.

## Catálogo (2026-10-30)

- Nuevo `GET /catalog/products/{id}`: devuelve el `CatalogProduct` de la ficha y su 404 `not_found`. Lo usa la ruta `/catalog/:id` del patrón Page-level Master-Detail; el mock ya lo implementa y el backend debe replicarlo con el mismo contrato y permisos (`owner`, `admin`, `viewer`).

## Personalización de tienda (2026-10-30)

- Se retiran `GET /api/stores/{store_id}/branding` y `PUT /api/stores/{store_id}/branding`, los esquemas `StoreBranding`, `StoreBrandingTokens` y `StoreBrandingUpdate`, y los campos `logoUrl` y `allowedThemeTokens` de `StoreConfig`. Todas las tiendas usan el tema visual del sistema; el backend no debe devolver ni aceptar tokens de diseño por negocio.

## Pedidos y conversaciones (2026-10-30)

- APROBADA por negocio y técnica (2026-10-30): `Order.conversationId` (nullable; `null` si el pedido llegó directo desde la tienda) y el filtro `contactId` en `GET /orders`.
- `q` de `GET /conversations` busca solo por nombre o teléfono del contacto, no por número de pedido.
- Motivo: el panel enlazaba pedido → conversación y contacto → pedidos con búsquedas por texto que devolvían listas vacías o mezclaban homónimos.
- APROBADA por negocio y técnica (2026-10-30): aviso de sistema en el chat. `Message.type` suma `order_event` y `Message.orderEvent` (esquema `MessageOrderEvent`: `kind` created, status_changed o payment_changed; estado y pago actuales y anteriores). Lo crea el servidor solo en la conversación de origen del pedido (`Order.conversationId`), con `author: system`, y no se envía al cliente por el canal.
- `GET /events` suma `order.status_changed` y define su carga (`PanelOrderEvent`, sin datos personales). Un pedido con conversación emite además `message.created` para el aviso, así que el chat se actualiza con el mecanismo de siempre.
- El front dibuja el aviso con su catálogo de textos a partir de los campos estructurados; `content` queda como respaldo para exportaciones. El bot no confirma ventas: el aviso solo refleja el estado real que calcula el servidor.

## Registro con Google (2026-10-30)

- PROPUESTA, pendiente de aprobación de negocio y técnica: el retorno de Google para una cuenta nueva (o un `GET` de la sesión de alta) entrega el `email` verificado, para que el paso 3 del registro lo muestre y permita corregirlo. Hoy el front salta al paso 3 sin conocer el correo y por eso no muestra la fila del correo.
- PROPUESTA: la sesión de alta expone el paso siguiente y el correo ya verificado, para retomar el registro tras recargar sin pedir otro código (cuenta para el límite de 5 envíos por hora).
