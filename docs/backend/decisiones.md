# Decisiones del backend (Sesión B0)

Fecha: 2026-10-26 · Actualizado: 2026-11-17 (pipeline de ventas; antes 2026-11-05: modelo de datos de la apariencia; antes 2026-10-27: revisión de costos y escalabilidad; sin Docker, desarrollo desde la nube; suscripciones con Wompi en vez de Stripe) · Ubicación sugerida en el repo: `docs/backend/decisiones.md`

Esta es la **única fuente de verdad de decisiones de APIs y backend**. Las del front y el producto viven solo en `docs/decisiones.md`; no se repiten en otros documentos.

Estados: **Decidido** (confirmado por ti) · **Recomendado** (propuesto, falta tu confirmación) · **Verificar** (dato que debes comprobar en la fuente oficial antes de construir).

## 1. Tabla de decisiones

| # | Decisión | Elección | Estado | Notas |
|---|----------|----------|--------|-------|
| 1 | Contrato | `api/openapi.yaml` en "0.1 acordada" + `docs/contrato-insumos.md` validado | Decidido (confirmado) | El backend implementa el contrato, no lo reinterpreta. Sin esto no se sigue. |
| 2 | Ubicación del backend | `apps/api` dentro del monorepo del front, en la organización de GitHub `salepilot` | Decidido (confirmado 2026-11-18) | Comparte contrato y tipos TypeScript. Repositorio privado. Workspaces de npm (`apps/*`, `packages/*`); los tipos generados de `api/openapi.yaml` viven en `packages/contract` (`@salepilot/contract`). `apps/api` nunca importa de `src/` ni el front de `apps/api` (regla de ESLint). El CI del API corre solo si cambian `apps/api`, `packages`, el contrato o las dependencias. El front sigue en la raíz; moverlo a `apps/web` es un cambio aparte. |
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
| 24 | Políticas por documento | `PATCH /store-settings/policies/{key}` guarda un solo documento y publica una versión inmutable; `PATCH /store-settings/policy-links` guarda los enlaces externos sin crear versión. Ambos usan `policiesVersion` como control de concurrencia (409) y validan 8.000 caracteres y URL http(s) | Propuesto | No exige validar el resto del formulario. La aceptación del checkout sigue apuntando a `documentVersion`. Ver P15 en `docs/decisiones.md`. |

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

## 3B. Modelo de datos: apariencia de la tienda (2026-11-05)

Motor vigente: MongoDB (decisiones 4–8). La apariencia se guarda como un subdocumento flexible, no como una tabla de estilos: el contrato `StoreAppearance` es la forma canónica y el servidor la valida antes de escribir. El borrador y lo publicado viven en el mismo documento de la tienda, con versiones separadas, para que guardar nunca cambie la tienda en vivo.

### Documento `store_settings`

```json
{
  "_id": "st_01J...",
  "tenantId": "tenant_01J...",
  "storeId": "store_01J...",
  "slug": "modas-medellin",
  "appearance": {
    "templateId": "showcase",
    "colors": { "primary": "#1d4ed8", "accent": "#d97706" },
    "fontPairId": "editorial",
    "radius": "sm",
    "density": "comfortable",
    "sections": [
      { "key": "hero", "enabled": true },
      { "key": "featured", "enabled": true },
      { "key": "story", "enabled": true },
      { "key": "categories", "enabled": false },
      { "key": "policies", "enabled": true },
      { "key": "contact", "enabled": false }
    ],
    "content": {
      "heroTitle": "Regalos que se recuerdan",
      "heroSubtitle": "Hechos a mano en Medellín",
      "storyTitle": null,
      "storyBody": null,
      "steps": []
    },
    "logo": null,
    "hero": {
      "url": "https://cdn.salepilot.co/tenant/store/appearance/hero/uuid.webp",
      "alt": "Vitrina de la tienda",
      "width": 1600,
      "height": 900,
      "focalX": 0.5,
      "focalY": 0.4
    },
    "story": null
  },
  "publishedAppearance": { "...": "misma forma, última versión publicada" },
  "appearanceVersion": 12,
  "publishedAppearanceVersion": 9,
  "version": 42,
  "appearanceUpdatedAt": "2026-11-05T15:20:00.000Z",
  "appearanceUpdatedBy": "usr_01J...",
  "appearancePublishedAt": "2026-11-04T18:10:00.000Z",
  "appearancePublishedBy": "usr_01J..."
}
```

- `appearance` es el **borrador**; `publishedAppearance` es lo **único** que lee la tienda pública.
- `appearanceVersion` / `publishedAppearanceVersion` son contadores monótonos de cada cara. `version` sigue siendo el control de concurrencia del documento completo que ya usa el formulario de «Mi tienda».
- Índices: `{ tenantId: 1, storeId: 1 }` único (multitenant desde el inicio); índice secundario `{ tenantId: 1, slug: 1 }` único.
- La forma de `sections` es un arreglo ordenado: el orden es la intención del negocio y se respeta al pintar. Reglas del servidor: mismo conjunto de claves que la plantilla, sin repetidas, y toda sección `required` con `enabled: true`. El orden es libre.
- `content.steps` se limita a 4; los textos y el texto alternativo respetan los máximos del contrato. Las URLs de imagen solo aceptan `https` del CDN propio.
- Si el backend migrara a una base relacional, el equivalente es una tabla `store_appearances(store_id pk, draft jsonb, published jsonb, draft_version int, published_version int, updated_by, published_by, updated_at, published_at)`. No se normalizan colores ni secciones: son valores curados de una lista cerrada y cambian con el producto.

### Imágenes de categoría y líneas de carrito

- `StoreCategory.image` es opcional y tiene la forma `{ url, altText }`; `altText` es obligatorio cuando hay imagen. La imagen se guarda en R2 con la clave `{tenantId}/{storeId}/categories/{categoryId}/{uuid}.{ext}` y se sirve por el CDN. Si falta, la tienda pinta el icono de categoría, nunca un hueco.
- `CatalogCategory.image` usa la misma forma para que el panel pueda gestionarla sin un contrato distinto.
- Cada línea del carrito incluye opcionalmente `imageUrl` y `productSlug`, tomados del producto al agregarlo. Son una foto del momento: permiten pintar la miniatura y enlazar a la ficha sin consultar el producto otra vez; si faltan, el front cae al icono y a `productId`.

### Flujo de guardado y publicación

1. `PATCH /store-settings/appearance` (`{ version, appearance }`, **aprobado 2026-11-05**) valida `appearance` (Zod/JSON Schema + reglas de contraste y secciones), actualiza **solo** `appearance` sin validar datos legales, políticas ni RUT (un 422 de esos campos nunca debe bloquear el diseño; 409 `version_conflict` si la `version` no coincide), sube `appearanceVersion` y `version`, y registra quién y cuándo. No toca `publishedAppearance`.
2. `POST /store-settings/appearance/publish` vuelve a validar el borrador (nunca confía en el cliente), copia `appearance → publishedAppearance`, sube `publishedAppearanceVersion` y `version`, y escribe el evento de auditoría. Si el contraste o las secciones fallan, responde `422 appearance_contrast` con `details.fields`; si el borrador cambió desde que se cargó, el cliente recarga (la UI ya bloquea publicar con cambios sin guardar).
3. La tienda lee `GET /store/config`, que devuelve `publishedAppearance`; mientras no exista, la respuesta usa la apariencia por defecto. La caché del CDN se invalida por `publishedAppearanceVersion` (o ETag), no por el borrador.
4. Imágenes: `POST /store-settings/appearance/images` recibe `multipart/form-data` (`file`, `kind`), valida MIME real y tamaño (JPG/PNG/WebP, máximo 2 MB) en el servidor, elimina metadatos EXIF, guarda en R2 con la clave `{tenantId}/{storeId}/appearance/{kind}/{uuid}.{ext}` y devuelve `url`, `width` y `height`. Cada archivo crea un documento en `store_media` (`tenantId`, `storeId`, `id`, `url`, `fileName`, `width`, `height`, `createdAt`, índice `{ tenantId: 1, storeId: 1, createdAt: -1 }`). `GET /store-settings/appearance/images` alimenta la biblioteca del editor. El `PUT` posterior persiste la URL y el texto alternativo; un trabajo de limpieza borra archivos y documentos huérfanos que no se referencian en ningún borrador ni en lo publicado.
5. Auditoría: colección `appearance_events` con `{ tenantId, storeId, action: 'draft_saved' | 'published', userId, at, draftVersion, publishedVersion }`. Permite reconstruir quién publicó qué y volver a una versión anterior sin mezclar datos de personas.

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

- PROPUESTA, aprobada 2026-11-18: el retorno de Google para una cuenta nueva (o un `GET` de la sesión de alta) entrega el `email` verificado, para que el paso 3 del registro lo muestre y permita corregirlo. Hoy el front salta al paso 3 sin conocer el correo y por eso no muestra la fila del correo.
- PROPUESTA: la sesión de alta expone el paso siguiente y el correo ya verificado, para retomar el registro tras recargar sin pedir otro código (cuenta para el límite de 5 envíos por hora).

## Agenda y reservas (2026-10-31)

- PROPUESTA 0.3.0, aprobada 2026-11-18. Cubre la reserva de servicios del catálogo, necesaria para la plantilla `services` de la tienda y para probar el asistente con servicios. Contrato en `api/openapi.yaml` (secciones «Agenda y reservas» y «Reservas desde la tienda»).
- **El servidor decide.** Calcula la disponibilidad, valida el horario al reservar, toma el cupo de forma atómica, decide el estado y las transiciones, retiene el cupo mientras espera el pago y decide los reembolsos. Ni el front ni el asistente deducen horarios, cupos, plazos ni estados.
- **Panel** (`x-roles` y 402 `feature_not_in_plan` si el plan no incluye reservas): `GET/PUT /bookings/settings` (horario semanal por día ISO, cierres, intervalo, antelación, horizonte, confirmación `automatic`/`manual`, ventana de cancelación y retención de pago; `version` para concurrencia), `GET /bookings/services` y `PUT /bookings/services/{productId}` (duración, margen, cupo por horario, máximo de personas por reserva y `paymentMode`), `GET/POST /bookings`, `GET /bookings/{id}`, `PUT /bookings/{id}/status` y `POST /bookings/{id}/reschedule`. La vista de calendario es la misma lista acotada por `from`/`to`.
- **Tienda pública:** `GET /store/services/{slug}/availability` (solo consulta, máximo 31 días, no retiene), `POST /store/bookings` (con `Idempotency-Key`; 201 o 200 si ya existía), `POST /store/bookings/{id}/access-sessions` (token a cookie httpOnly, igual que los pedidos), `GET /store/bookings/{id}` y `POST /store/bookings/{id}/cancel`. `StoreProductSummary.isBookable` y `StoreProductDetail.booking` (`StoreBookingInfo`) le dicen a la ficha cuándo ofrecer «Reservar».
- **Disponibilidad para el panel:** `GET /bookings/availability` (mismo cálculo que la pública, sin antelación mínima y con `excludeBookingId` para reprogramar). El panel la usa para crear y reprogramar reservas eligiendo entre los horarios que el servidor ofrece.
- **Estados:** `pending_payment` (retiene el cupo `paymentHoldMinutes`; vencido pasa a `expired`), `pending_confirmation` (modo manual), `confirmed`, `completed`, `no_show`, `cancelled`, `expired`. Transiciones válidas descritas en `PUT /bookings/{id}/status`; cualquier otra devuelve 409 `invalid_transition`. La confirmación por pago la hace solo el servidor.
- **Tiempo:** zona fija America/Bogota (sin horario de verano). Los instantes son `date-time` con desfase y las fechas de calendario (`from`, `to`, cierres) son fechas en Bogotá.
- **Asistente:** puede proponer horarios leyendo la misma disponibilidad; la reserva nace solo de una acción explícita de la persona y el asistente nunca la confirma. `conversationId` en la reserva la marca `source: assistant`; el servidor inserta en esa conversación un mensaje `type: booking_event` (`MessageBookingEvent`) y emite `booking.created` / `booking.updated` (`PanelBookingEvent`, sin datos personales) por `GET /events`.
- **Privacidad:** `Booking.contactPhone` sigue el trato de `Order.contactPhone` (el panel lo enmascara según `see_full_pii`). `StoreBooking` no trae datos de otras personas y solo se lee con la sesión de acceso. `acceptedPrivacy` debe ser `true` para reservar (habeas data).
- **Legal Colombia:** el total con impuestos es `totalCop`; la política de cancelación y retracto la escribe el negocio en «Mi tienda → Políticas» y se muestra antes de reservar. `cancellationWindowHours` es solo la regla operativa de la agenda. La IA no inventa texto legal.
- **Códigos de error nuevos:** `slot_unavailable`, `not_enough_capacity`, `outside_booking_window`, `service_not_bookable`, `range_too_large`, `payment_not_configured`, `bookings_outside_new_hours` (con `details.bookingIds`), `invalid_transition`, `cancellation_window_closed` (con `details.cancelDeadline`), `version_conflict`, `reschedule_window_closed` (con `details.rescheduleDeadline`), `reschedule_limit_reached`, `series_slot_unavailable` (con `details.unavailable`), `recurrence_outside_horizon`, `recurrence_requires_on_site_payment`, `recurrence_not_allowed`, `waitlist_disabled`, `slot_available`, `offer_expired`.
- **Reprogramar la persona sola (incluido, por necesidad de las pruebas del negocio):** `POST /store/bookings/{id}/reschedule`. Reglas de la agenda: `rescheduleWindowHours` y `maxReschedulesPerBooking` (0 desactiva la función). `StoreBooking.canReschedule`, `rescheduleDeadline` y `reschedulesRemaining` los calcula el servidor; `StoreBooking.serviceSlug` permite volver a consultar la disponibilidad del servicio para elegir el nuevo horario. Conserva número, servicio, precio y lo ya pagado; con confirmación manual la reserva vuelve a `pending_confirmation`. En una serie solo se mueve esa ocurrencia. Errores: `reschedule_window_closed`, `reschedule_limit_reached`, `slot_unavailable`.
- **Varios profesionales con agenda propia (incluido):** `GET/POST /bookings/professionals` y `PUT /bookings/professionals/{id}` (desactivar con `isActive: false`, que no cancela reservas ya aceptadas). Cada profesional tiene horario propio (o el del negocio si es `null`) y ausencias; el servidor lo intersecta con el horario y los cierres del negocio y atiende una cita a la vez. `BookableService.professionalIds` dice quién hace cada servicio; sin profesionales se usa `capacityPerSlot`. La disponibilidad acepta `professionalId` y cada horario trae `professionalIds` libres; la persona elige uno o deja `null` y el servidor asigna. `Booking` suma `professionalId` y `professionalName`; el listado filtra por `professionalId`.
- **Reservas recurrentes (incluido):** `recurrence` (`weekly` o `biweekly`, de 2 a 12 ocurrencias contando la primera) en `POST /store/bookings` y `POST /bookings`. Se crea todo o nada: si alguna ocurrencia no tiene cupo, 409 `series_slot_unavailable` con `details.unavailable` y no se crea ninguna. Todas deben caer dentro del horizonte (422 `recurrence_outside_horizon`). Solo con servicios que lo permiten (`allowsRecurrence`) y con pago en el lugar o sin cobro por la tienda (422 `recurrence_requires_on_site_payment`, 422 `recurrence_not_allowed`). La respuesta suma `series` con todas las ocurrencias; cada reserva trae `seriesId`, `seriesIndex` y `seriesTotal`. Cancelar: una ocurrencia (`PUT /bookings/{id}/status`), esa y las siguientes (`POST /bookings/series/{seriesId}/cancel`, y `scope: this_and_future` en `POST /store/bookings/{id}/cancel`).
- **Lista de espera (incluido):** `waitlistEnabled` y `waitlistOfferMinutes` en las reglas. La disponibilidad acepta `includeFull` y marca los horarios llenos con `canJoinWaitlist`. `POST /store/services/{slug}/waitlist` (con `Idempotency-Key`) crea la entrada sin retener cupo; al liberarse uno, el servidor se lo ofrece a la primera persona por `waitlistOfferMinutes` y le avisa por su canal; si no responde pasa a la siguiente. La persona acepta (`POST /store/waitlist/{id}/accept`, que crea la reserva con las mismas reglas y devuelve `StoreBookingCreated`) o rechaza (`/cancel`); acceso por token y cookie httpOnly como las reservas. Panel: `GET /bookings/waitlist` y `PUT /bookings/waitlist/{id}/status` (solo `cancelled`). Evento `waitlist.updated` (`PanelWaitlistEvent`, sin datos personales). Con `conversationId` el servidor crea además un mensaje `type: waitlist_event` (`MessageWaitlistEvent`: `joined`, `offered`, `offer_expired`, `booked` o `cancelled`) en esa conversación; el asistente no ofrece ni asigna cupos. Errores: `waitlist_disabled`, `slot_available`, `offer_expired`.
- **Depósitos parciales (incluido):** `paymentMode: deposit` con `depositPercent` (10 a 90). La persona paga en línea el porcentaje al reservar (estados de pago `deposit_pending` y `deposit_paid`) y el saldo en el lugar. `GET /store/services/{slug}/quote` entrega antes de reservar el total con impuestos, el depósito y el saldo (`StoreQuote`), calculados por el servidor, sin cargos ocultos. `Booking` y `StoreBooking` traen `depositCop` y `balanceCop`; `Booking` suma `refundedCop`. Si procede devolver el depósito al cancelar lo decide el servidor según la política que escribe el negocio; la IA no la inventa.
- **Fuera de esta versión (decidido, no pendiente):** que la persona cambie de profesional o de servicio sin cancelar, recurrencia mensual o con fecha de fin y depósitos en reservas recurrentes. Cada uno necesita su propio contrato.
- **Planes y límites (PROPUESTA ajustable, 2026-10-31):** entitlements `bookings` (función), `bookings_month` (límite de reservas creadas por mes; cada ocurrencia de una serie cuenta), `booking.professionals` (límite de profesionales activos) y las funciones `bookings.recurrence`, `bookings.waitlist` y `bookings.deposits`. Valores en el mapa de entitlements de `docs/decisiones.md` (§7): sin `bookings` en Gratuito; Pro 500 reservas por mes y 5 profesionales; Business 3.000 y 25. Al llegar al límite el panel recibe 402 `plan_limit_reached` y la tienda deja de ofrecer horarios nuevos de forma neutra (`isBookable` en `false` y `service_not_bookable`), sin mostrar al público nada del plan. Las reservas ya aceptadas siempre se conservan y se pueden atender, cancelar y consultar. Con la prueba vencida (`trial_expired`) no se aceptan reservas nuevas.
- **Recordatorios y avisos (PROPUESTA ajustable, contrato aparte):** los envía solo el servidor. Un recordatorio 24 horas antes de la cita, por el canal de la conversación de origen (WhatsApp, con plantilla aprobada; el costo de Meta va aparte, al costo) y, si no hay conversación, por correo. Aviso inmediato de cada oferta de la lista de espera por el mismo canal, con su vencimiento (`waitlistOfferMinutes`), y aviso al vencer. Nada de recordatorios intermedios ni insistentes. El texto de cada aviso lo aporta la gente; la IA no inventa textos legales. Más adelante puede añadirse `reminderHoursBefore` a las reglas de la agenda sin cambiar lo demás.
- **Reembolsos (PROPUESTA ajustable; validar con asesoría legal antes de publicarla):** si la persona cancela dentro del plazo `cancellationWindowHours` se devuelve el 100 % de lo pagado (pago total o depósito); si cancela el negocio, siempre el 100 %; fuera del plazo y en inasistencia (`no_show`) no hay reembolso automático; un pago en línea que vence sin completarse (`expired`) no genera cobro. Reprogramar dentro del plazo conserva lo pagado. El reembolso lo ejecuta el servidor por la misma pasarela y medio de pago y el front solo muestra su estado. Reembolso manual fuera de plazo o parcial queda fuera de esta versión y necesita su propio contrato. La política se deriva de `cancellationWindowHours`: no hay otra regla que configurar por ahora.
- Pendiente de backend (ya con propuesta): implementar estos entitlements, los avisos y los reembolsos; confirmar los valores con negocio.

## Patrones de diseño (2026-10-31)

- La API sigue el Pattern-Driven Design definido en `docs/decisiones.md`, sección 1F (única fuente de verdad; aquí no se repite). Para el contrato significa: se define primero en `api/openapi.yaml`, los errores devuelven `requestId` y un código estable, el servidor decide permisos, planes, estados y reglas, y el front solo refleja. Un recurso nuevo con listado y ficha expone lista paginada con búsqueda y filtros, detalle por id, alta y edición, para que encaje en los patrones P1 a P3 del panel.

## Estado y métricas del bot (2026-10-31)

- PROPUESTA 0.3.1, aprobada 2026-11-18. Contrato en `api/openapi.yaml`: `GET/PUT /bot/status` (`active` o `paused`; el PUT es solo owner y admin, 403 para el resto) y `GET /bot/metrics?range=7d|30d|90d` (`conversationsHandled`, `handoffs`, `resolutionRate` de 0 a 1 y `avgResponseSeconds`). Son recursos aparte de `/bot-config` para que pausar no suba la versión de la configuración ni choque con el control optimista `If-Match`. **El servidor decide el efecto de la pausa:** los mensajes nuevos no se responden con IA, se derivan al equipo como traspaso y la conversación recibe el aviso `bot_paused`. El front solo refleja el estado y nunca lo supone antes de la respuesta. Pendiente de backend: implementar los tres endpoints, el aviso `bot_paused` y el cálculo de `resolutionRate` (conversaciones atendidas sin traspaso entre conversaciones atendidas).

## Asesor de compras: identidad y producto por id (2026-11-05)

- PROPUESTA 0.3.2, aprobada 2026-11-18. Contrato en `api/openapi.yaml`.
- **Identidad por tienda:** `StoreSettings` y `StoreSettingsUpdate` suman `assistantDisplayName` (máximo 40) y `assistantWelcomeMessage` (máximo 160), ambos opcionales y escritos por el negocio; la IA no los inventa. `StoreConfig.assistant` suma `displayName`, `welcomeMessage` y `avatarUrl`. El avatar es opcional: `avatarUrl` es un avatar propio si existe; si no, el front usa el logo de la apariencia publicada cuando es cuadrado y, si no encaja, el icono del asistente. La tienda pública solo recibe la versión publicada, nunca el borrador.
- **Producto por id:** `GET /store/products/by-id/{id}` (público, `StoreProductDetail`) hidrata las tarjetas y comparaciones del asistente sin depender del slug. Respeta producto activo y tienda publicada; 404 con `ApiError` (`not_found` o `store_unavailable`). El asistente sigue enviando solo ids; el front hidrata precio, imagen y disponibilidad desde el catálogo real.
- **Tono:** no se duplica en la tienda. La configuración del bot sigue siendo la fuente del tono que aplica el servidor; la identidad pública solo expone nombre, saludo y avatar. Si el negocio quiere cambiar el tono, lo hace en la configuración del bot.
- **Sin mensajes proactivos:** decisión de producto. El asesor se abre solo por acción de la persona (cabecera o ficha); no hay popups automáticos, cuentas regresivas ni urgencia artificial. Si más adelante se quiere un aviso proactivo, necesita su propio contrato y una regla de consentimiento.
- **Analítica:** los eventos `assistant_open`, `assistant_starter_click`, `assistant_quick_reply`, `assistant_add_to_cart`, `assistant_reserve_click` y `assistant_handoff_request` son del front; no cambian el contrato ni envían texto de conversaciones.

## Pagos de la tienda: credenciales por negocio (2026-11-05)

- PROPUESTA 0.2.1, aprobada 2026-11-18. Contrato en `api/openapi.yaml`: `GET /store-settings/payments`, `PUT /store-settings/payments/wompi`, `POST /store-settings/payments/mercadopago/connect-sessions`, `POST /store-settings/payments/{provider}/verify`, `DELETE /store-settings/payments/{provider}` y `PUT /store-settings/payments/manual`. Desarrolla la fila 14 de la tabla de decisiones.
- **Secretos de solo escritura:** las llaves de Wompi (pública, privada, secreto de eventos y secreto de integridad) se reciben una vez por HTTPS, se validan contra Wompi antes de guardarse y se cifran por campo por tenant. Ninguna respuesta las devuelve: solo `keyHint` (últimos 4 de la llave pública), `mode` (`test` o `live`, deducido del prefijo de la llave pública) y `lastVerifiedAt`. Llaves rechazadas: 422 `invalid_credentials` con `details.fields`. Los registros y la auditoría nunca incluyen el cuerpo de estas peticiones.
- **Mercado Pago por OAuth:** el servidor crea la sesión con `state`, guarda los tokens cifrados (con renovación) y devuelve a `/store-settings?tab=payments&connected=mercadopago` o `&error={code}`.
- **Permisos:** conectar, verificar y desconectar una pasarela es solo `owner`; los métodos manuales los edita `owner` o `admin`; `viewer` solo lee. Cada cambio queda en el registro de auditoría con persona y hora, sin valores.
- **Requisito de publicación `payment_method`:** se cumple con una pasarela en estado `connected` o con un método manual activo (transferencia con banco, cuenta y titular, o contra entrega). Una pasarela en `invalid_credentials` no cuenta. Desconectar o desactivar el único método de una tienda publicada la devuelve a borrador.
- **Webhook:** `/webhooks/pagos/:tenantId` con firma validada con el secreto de eventos del tenant; el front muestra esa dirección para pegarla en el panel de la pasarela. El pedido pasa a pagado solo por este webhook, nunca por el retorno del navegador.
- **Verificación periódica (PROPUESTA ajustable):** un trabajo diario en la cola `jobs` revisa las pasarelas conectadas y marca `invalid_credentials` si la pasarela las rechaza.
- Pendiente de backend (ya con propuesta): implementar los endpoints, el cifrado por campo, la verificación diaria y el adaptador de Mercado Pago; confirmar con negocio qué métodos del catálogo (PSE, billeteras, efectivo en corresponsal) se exponen por cada pasarela.

## Webhook propio de integraciones (2026-11-05)

- PROPUESTA 0.2.2, aprobada 2026-11-18. Contrato en `api/openapi.yaml`: `POST /integrations/custom-webhook` (crea; consume el cupo `connectors` y exige la función `connectors.custom_webhook`) y `PUT /integrations/{id}/custom-webhook` (cambia dirección o rota el secreto). `Integration.endpointUrl` devuelve la dirección (no es secreto) y solo se rellena para `custom_webhook`. `POST /integrations/connect-sessions` deja de aceptar `custom_webhook` en la práctica (422): ese proveedor no usa OAuth.
- **Secreto de solo escritura:** el negocio define un secreto de 16 a 128 caracteres; el servidor lo cifra por campo y nunca lo devuelve. Cada envío se firma con HMAC-SHA256 y viaja en `X-SalePilot-Signature`. Al rotarlo, el anterior deja de usarse de inmediato. Los registros y la auditoría nunca incluyen el cuerpo de estas peticiones.
- **Protección SSRF (obligatoria):** solo `https`, máximo 2048 caracteres y dirección pública. Se rechaza `localhost`, loopback, redes privadas, enlace local, `.local`/`.internal` y cualquier nombre que resuelva a ellas (422 `invalid_webhook_url`). La resolución se vuelve a validar en cada envío, sin seguir redirecciones a destinos no públicos, con tiempo de espera corto y sin reenviar el cuerpo a otro host.
- **Reintentos y salud (PROPUESTA ajustable):** reintentos con espera creciente en la cola `jobs`; tras fallos sostenidos la integración pasa a `sync_error` con `lastErrorCode` `provider_unavailable`. `invalid_credentials` se reserva para respuestas 401/403 del servidor del negocio.
- **Permisos:** crear y editar es `owner` o `admin`; los demás roles solo ven la tarjeta. Cada cambio queda en la auditoría con persona y hora, sin valores.
- **Canales y OAuth:** la app de Meta y las apps de Shopify y WooCommerce son de SalePilot (fila 16 de la tabla). Ningún negocio crea apps ni pega tokens de canales.
- Pendiente de backend (ya con propuesta): implementar los endpoints, la firma, la validación SSRF y los reintentos; confirmar con negocio en qué planes se incluye `connectors.custom_webhook`.
- **RUT opcional (aprobado 2026-11-05):** `PUT /store-settings` ya no responde 422 por falta de `rutFileName`/`rutFileUrl` y el requisito `legal_data` no lo exige; el panel solo recuerda subirlo. Pendiente con negocio: si vuelve como requisito para activar pagos o facturación.

## Integraciones de alto impacto: envíos, facturación y catálogo (2026-11-07)

- PROPUESTA 0.3.0, aprobada 2026-11-18. Contrato en `api/openapi.yaml`. `Integration.provider` suma `servientrega`, `coordinadora`, `interrapidisimo` (envíos), `siigo`, `alegra` (facturación), `meta_catalog` y `google_merchant` (catálogo). `Integration.publishedProducts` informa cuántos productos activos publica un canal de catálogo.
- **Cómo se conectan:** Meta y Google por OAuth con `POST /integrations/connect-sessions` (apps de SalePilot, como Shopify). Transportadoras y facturación con `POST /integrations/credentials` y `PUT /integrations/{id}/credentials`: el negocio aporta las credenciales de su cuenta. Son **de solo escritura**: el servidor las valida contra el proveedor (422 `invalid_credentials`), las cifra por campo y nunca las devuelve. El contrato usa tres campos genéricos (`identifier`, `secret`, `accountCode` opcional) y el servidor los traduce a lo que pida cada proveedor; **validar con cada proveedor cuáles son esos campos antes de implementar**.
- **Operaciones sobre el pedido:** `POST /orders/{id}/shipment` (crea la guía; `Order.shipment` con número, enlace de seguimiento y estado) y `POST /orders/{id}/invoice` (emite la factura; `Order.invoice` con número, estado y enlace). Errores: 409 `shipment_exists`, `invoice_exists`, `order_not_eligible`, `integration_not_connected`; 422 `shipment_rejected`, `invoice_rejected` con el motivo en `message`. `trackingNumber` y `carrier` siguen sirviendo para el envío registrado a mano.
- **Reglas:** la guía solo en pedidos confirmados o en preparación; la factura solo con pago aprobado. Los enlaces (`trackingUrl`, `documentUrl`) son `https`. SalePilot no certifica la validez fiscal: la emite y la valida el proveedor; los textos legales los aporta la gente.
- **Plan (PROPUESTA ajustable):** funciones `integrations.shipping`, `integrations.invoicing`, `integrations.catalog.meta` e `integrations.catalog.google` (402 `feature_not_in_plan`); todas consumen el cupo `connectors`. Permisos: crear y editar conexiones, `owner` y `admin`; crear guía, `owner`, `admin` y `agent`; emitir factura, `owner` y `admin`.
- **Catálogo:** solo publica productos activos del catálogo real; no inventa precios ni existencias. Sincronizar reutiliza la acción de sincronización de las integraciones.
- **Mock (solo desarrollo y pruebas):** la clave `credencial-invalida` hace que el proveedor rechace las credenciales; una dirección con «sin cobertura» rechaza la guía y con «sin datos fiscales» rechaza la factura.
- **Factura rechazada (PROPUESTA ajustable, 2026-11-07, reemplaza la decisión anterior de no reintentar):** una factura rechazada no es una factura emitida (según el funcionamiento de la facturación electrónica en Colombia, por confirmar con el proveedor o un contador). El camino común es corregir el dato y reenviarla. `POST /orders/{id}/invoice` acepta el reintento cuando la factura del pedido está `rejected` (no responde 409 `invoice_exists`); el intento rechazado queda en el historial del servidor. Una factura `issued` sigue sin reenvío: un error posterior se corrige con nota crédito o débito, que queda fuera de este alcance. El front muestra el motivo, pide corregir los datos fiscales y ofrece «Reintentar la factura» con la misma elección de proveedor, solo a quien puede emitir (`owner`, `admin`). El front nunca muestra el texto crudo del proveedor.
- **Credenciales por proveedor (2026-11-07):** `credentials` de `POST /integrations/credentials` y `PUT /integrations/{id}/credentials` es ahora `ProviderCredentials` (`oneOf`); el servidor valida que la forma corresponda al proveedor (422 `validation_error`). Se corrige la propuesta 0.3.0 en lugar de abrir otra versión, porque aún no estaba aprobada. Todo es de solo escritura, se cifra por campo y no se devuelve nunca.
  - **Alegra** (`AlegraCredentials`): `email` (correo de la cuenta) y `token` (token de API); el servidor las usa con autenticación básica.
  - **Siigo** (`SiigoCredentials`): `username` (correo del usuario de la API) y `accessKey`. El encabezado `Partner-Id` es de SalePilot como aliado: lo agrega el servidor y el negocio nunca lo escribe.
  - **Transportadoras** (`servientrega`, `coordinadora`, `interrapidisimo`): siguen con la forma genérica `identifier`, `secret`, `accountCode`. PROPUESTA (ajustable) mientras no se valide cada una con su asesor técnico o su documentación oficial.
- **Pendiente de validar con cada transportadora (borrador, no es contrato):** lo que se recibió es de fuentes no oficiales (videos y páginas de terceros) y no debe fijarse sin confirmación.
  - Servientrega: usuario, contraseña, código de facturación y una `clientKey` que se envía en un encabezado.
  - Coordinadora: usuario, contraseña, `idDivision`, `apiKey` y NIT del comercio. `idDivision` parece crítico si el negocio tiene varias bodegas.
  - Interrapidísimo: `idCliente`, `apiKey`, ciudad de origen y una plantilla de dirección de origen validada.
  - Preguntas abiertas: cuáles son credenciales de la cuenta y cuáles son datos de cada envío o de cada sede (por ejemplo, ciudad de origen, división, dirección de origen); y si el contrato debe aceptar más de una división por cuenta.
  - Segunda fuente, tampoco oficial ni con citas (2026-11-07): las dos versiones **no coinciden** en los campos. Servientrega: la primera dice usuario, contraseña, código de facturación y `clientKey`; la segunda, usuario, contraseña, id del cliente y código de convenio. Coordinadora: la primera, usuario, contraseña, `idDivision`, `apiKey` y NIT; la segunda, NIT, usuario, contraseña y cuenta de cobro, con un token que se genera por petición. Interrapidísimo: la primera, `idCliente`, `apiKey`, ciudad de origen y plantilla de dirección; la segunda, API key, usuario y contraseña, y la agencia de origen. Por eso el contrato no fija ningún campo de transportadora hasta tener la documentación oficial o la confirmación de su asesor técnico.
  - Lo que sí coincide entre las fuentes, todavía sin confirmar: separar las credenciales de la cuenta de los datos de cada envío (remitente, origen, dimensiones, valor declarado), y que Coordinadora maneje divisiones dentro de una cuenta. Para Siigo, la segunda fuente describe que el servidor intercambia `username` y `accessKey` por un token (esto es detalle del backend y es coherente con `SiigoCredentials`); para Alegra confirma la autenticación básica con correo y token.
  - **Búsqueda de fuentes (2026-11-07).** Alegra: la documentación oficial (`developer.alegra.com`, leída solo por el extracto del buscador) confirma autenticación básica con correo y token, y que el token se genera en Configuración, «API - Integraciones con otros sistemas»; renovarlo invalida el anterior (dato de un tercero, Apideck). Siigo: las páginas de ayuda oficiales (`siigonube.portaldeclientes.siigo.com`) y el portal `developers.siigo.com` confirman `username` y `access_key`; un administrador las genera en Alianzas, «Mi credencial API». El portal de desarrolladores (`developers.siigo.com/docs/siigoapi/`, leído) detalla el resto; ver «Siigo, según su portal de desarrolladores». Servientrega, Coordinadora e Interrapidísimo: no se halló documentación oficial pública. Solo hay código de terceros (SOAP `GeneracionGuias.asmx` de Servientrega con usuario, contraseña y código de facturación; una librería de Coordinadora con `apiKey`, contraseña, NIT y id de cliente) y un PDF B2B de Interrapidísimo de 2022 alojado por un tercero. Hay que pedir el manual de integración a cada transportadora.
  - **Siigo, según su portal de desarrolladores (leído 2026-11-07):**
    - **Autenticación:** `POST https://api.siigo.com/auth` con `username` y `access_key` en el cuerpo JSON. Responde 201 con `access_token` (JWT), `expires_in: 86400` (24 horas), `token_type: Bearer` y `scope`. El servidor debe renovar el token antes de que venza. La página no explica el valor del encabezado `Authorization` en esa llamada y es incoherente sobre si pide `Partner-Id` ahí: se debe enviar siempre.
    - **Cada petición:** `Authorization` con el token y `Partner-Id`. En las creaciones acepta `Idempotency-Key` opcional (alfanumérico, sin espacios; máximo 30 caracteres en una página y 32 en otra). Conviene usarlo al emitir facturas, para que un reintento por corte de red no duplique el documento.
    - **`Partner-Id` (resuelto):** es el nombre del software o de la aplicación integrada (3 a 100 caracteres alfanuméricos, sin espacios) y lo fija el integrador. «Si estás construyendo una integración para más de una empresa en Siigo Nube, debes enviar el mismo value para todas las empresas». Es uno por aplicación, no uno por negocio; por eso lo agrega el servidor y el negocio nunca lo escribe, y `SiigoCredentials` no necesita `partnerId`. Siigo bloquea a los usuarios de API que no envían un valor real. La página de ayuda al cliente dice que cada administrador registra la aplicación en su cuenta y recibe el `Partner-Id` junto a la llave; no coincide del todo con el portal de desarrolladores. Queda como duda residual para `soporteapi.aliados@siigo.com`, pero prevalece el portal técnico.
    - **Factura electrónica:** `POST /v1/invoices` con `stamp: { send: true }` la envía a la DIAN (por defecto `false`). La respuesta trae `stamp` con `status`, `cufe`, `cude`, `observations` y `errors`. Estados descritos: borrador (guardada, sin CUFE y sin enviar), aceptada por la DIAN y rechazada por la DIAN. Errores relevantes: `invalid_dian_resolution` (resolución vencida o consecutivo agotado), `invalid_date`, `duplicated_document`, `invalid_retentions`, `invalid_document`.
    - **Factura rechazada:** la única indicación es «se debe corregir y enviar nuevamente desde Siigo Nube». **No documentan** que se pueda reenviar por la API, ni si se conserva el número. El campo `number` es opcional y, si se envía, debe ser un consecutivo que no exista en Nube. Consecuencia: reenviar con el mismo endpoint podría crear otro documento (con otro consecutivo) o responder `duplicated_document`. El backend debe confirmarlo con Siigo antes de prometer «mismo número»; el front solo ofrece «Reintentar la factura» y el servidor decide.
  - Factura rechazada: la segunda fuente también dice que se corrige y se reenvía, y que el documento rechazado no estuvo legalmente emitido, por lo que el número se podría conservar. Sigue sin cita; se mantiene como por confirmar con el proveedor o un contador.
- Pendiente de backend: implementar los endpoints, el cifrado, la validación con cada proveedor, el seguimiento del estado del envío y los webhooks de cada transportadora.

## Reglas de compra: envío gratis y compra mínima (2026-11-05)

- **Contrato:** `GET` y `PUT /store-settings/purchase-rules` (solo `owner` escribe; `owner`, `admin` y `viewer` leen). Cuerpo: `freeShippingFromCop` y `minimumOrderCop`, enteros en pesos de 0 a 100.000.000 (PROPUESTA ajustable) o `null` = sin regla. Sin valor por defecto. La tienda pública las recibe en `StoreConfig.purchaseRules`.
- **Envío gratis:** cuando el total del carrito (productos con impuestos, sin envío) alcanza `freeShippingFromCop`, el servidor devuelve `costCop: 0` en todas las opciones de `/store/checkouts/{id}/delivery-options` y calcula así `totalCop` y `shippingCostCop` del pedido. El front no suma ni resta nada.
- **Compra mínima:** el servidor rechaza `POST /store/checkouts` y `POST /store/checkouts/{id}/complete` con `422 minimum_order_not_met` (`details.minimumOrderCop`) si el total del carrito no la alcanza; se vuelve a validar al completar porque el carrito puede haber cambiado.
- **Validación:** montos enteros dentro del rango; si hay ambas reglas, `freeShippingFromCop` debe ser mayor o igual que `minimumOrderCop` (`422 validation_error` con `details.fields`).
- Pendiente de backend: implementar los endpoints, la regla en el cálculo del envío y las dos validaciones; confirmar con negocio el tope y si el umbral debe excluir la entrega exprés.

## Logos, sugerencias de estilo y extensiones de la tienda (2026-11-05)

- **Logos de marcas:** `POST /store-settings/appearance/images` admite `kind: partner` (JPG, PNG o WebP, máximo 2 MB, nunca SVG). `StoreAppearance.partners` guarda hasta 6 `{ name, url, width, height }`; el servidor valida la forma y los límites, no los derechos de marca.
- **Sugerencias de estilo:** `POST /store-settings/appearance/suggestions` (`owner`, `admin`). Entrada `{ prompt }` de 1 a 300 caracteres. Salida: hasta 3 `StoreAppearanceStyle`. **Regla de seguridad del servidor:** la respuesta solo puede contener valores curados válidos (colores con contraste AA, pares tipográficos y plantillas de la lista); el modelo nunca recibe ni devuelve textos del negocio, imágenes, políticas, preguntas ni opiniones. No guarda nada. `402 feature_not_in_plan` si el plan no incluye la IA (propuesta: entitlement `store.appearance.ai`); `422 validation_error` para un `prompt` inválido. Pendiente de backend: el proveedor de IA, el entitlement y el límite de uso por plan.
- **Extensiones:** SalePilot registra y revisa cada extensión (nombre, espacio, `src` https, altura 80–600) y el propietario solo la activa (`PUT /store-settings/extensions/{id}`, `owner`). `GET /store/extensions` es público y devuelve únicamente las activas. Los dominios de `src` deben agregarse a `frame-src` de la CSP de la tienda antes de activarse. Pendiente de backend: el registro de extensiones, la revisión previa y la auditoría de cada activación o apagado (persona y hora).

## Plazo de primera respuesta en conversaciones (2026-11-07)

- **PROPUESTA (ajustable):** `Conversation.responseDueAt` (`date-time`, nullable, opcional) es el límite para que una persona del equipo responda el último mensaje entrante del cliente. El servidor lo calcula como hora del mensaje entrante más el objetivo del negocio; objetivo por defecto 15 minutos, como configuración del servidor (en el mock, `RESPONSE_TARGET_MINUTES` en `src/mocks/fixtures/conversations.ts`). Motivo: referencia habitual de atención por chat, que en las fuentes consultadas es orientativa y no una norma.
- Es `null` cuando no hay respuesta pendiente de una persona: conversación con el bot, cerrada o ya respondida. Cuando el equipo responde, vuelve a `null`.
- El front solo lo muestra (insignia «Responder dentro de…» / «Vencida hace…» en lista, tabla y cabecera del chat). No decide acceso ni asignación con él. Pendiente de backend: cálculo, objetivo configurable por negocio y, más adelante, horario laboral del equipo para no contar horas fuera de servicio.
- **Pruebas pendientes (front), a escribir tras acordar criterios:** `mappers.test.ts` (`responseDueAt` se convierte a `Date` y `null` si falta); `ResponseDueBadge` (no se pinta con `null`; «Responder dentro de…» antes del límite, «Responder ahora» dentro del último minuto, «Vencida hace…» después; texto además del color); lista, tabla y cabecera del chat muestran la insignia solo si hay respuesta pendiente; contraste AA de la insignia en claro y oscuro; recorrido a 360, 640, 768, 1024, 1280 y 1536 px. Cambio de `MessageBubble`: autor y hora en `text-xs` sin `opacity-80`; medir contraste.

## Pipeline de ventas (2026-11-17)

- PROPUESTA 0.4.0 (ajustable), aprobada 2026-11-18. Cierra WS2 del benchmark FullChat: convierte cada conversación en una oportunidad mínima para que el equipo sepa qué hacer sin releer el hilo. Contrato en `api/openapi.yaml` (sección «Pipeline») y patrón «Pipeline» registrado en `docs/decisiones.md` §1F.
- **Entidad `Opportunity`** (nueva, derivada de la conversación, con `tenantId` e índice único `conversationId`): `id`, `conversationId`, `contactId`, `contactName`, `contactPhone` (mismo trato de privacidad que `Order.contactPhone`), `intent`, `signal`, `nextAction`, `status`, `createdAt`, `updatedAt`. El servidor la crea al nacer la conversación; el estado de la oportunidad no se duplica en `Conversation`.
- **Endpoints (panel):** `GET /crm/opportunities` (listado paginado con `cursor`/`limit`, búsqueda por nombre o teléfono del contacto, filtro por `status` e `intent`, orden por `updatedAt` desc) y `GET /crm/opportunities/{id}`. `PUT /crm/opportunities/{id}/status` solo para marcar `lost` (`owner`, `admin`, `agent`); `won` no se escribe desde el panel. 402 `feature_not_in_plan` sin la función.
- **El servidor decide.** Clasifica la `intent`, deriva la `signal`, calcula `nextAction` y transiciona el estado. El front solo refleja; nunca calcula intención, señal, próxima acción ni «ganada/perdida».
- **Intención (`intent`, enum propuesta):** `catalog`, `shipping`, `payment`, `complaint`, `other`. La clasifica el servidor a partir del contenido de la conversación (y del bot cuando exista); no depende del reloj del cliente.
- **Señal (`signal`, enum propuesta):** evidencia que sustenta la intención, derivada por el servidor: `handoff_reason` (de `Conversation.handoffReason`), `tag` (etiquetas del contacto), `unreplied` (respuesta pendiente del equipo) o `none`.
- **Estado (`status`, enum):** `new` → `active` → `won` | `lost`. `won` lo infiere el servidor cuando hay un pedido ligado a la conversación con `paymentStatus: paid`; `lost` se marca manualmente con `PUT /crm/opportunities/{id}/status`. Las transiciones las valida el servidor; una oportunidad `won` no vuelve a `active`.
- **Próxima acción (`nextAction`, enum propuesta):** derivada del estado y del pedido ligado: `reply` (respuesta pendiente), `charge` (pedido con pago pendiente), `await_payment` (enlace de pago emitido) o `none`.
- **Plan (PROPUESTA ajustable):** entitlement `crm.pipeline` (función, Pro+). Sin la función, el panel no expone la superficie de pipeline (402 `feature_not_in_plan`); las conversaciones siguen intactas.
- **Permisos:** leer `owner`, `admin`, `agent`, `viewer`; marcar `lost`, `owner`, `admin`, `agent`.
- **Privacidad:** `contactPhone` enmascarado según `see_full_pii`; el listado no trae texto de mensajes, solo la señal estructurada.
- **Fuera de esta versión (decidido, no pendiente):** puntuación de oportunidad, motivos de pérdida con texto libre, embudo con etapas configurables por negocio, sincronización con un CRM externo y automatizaciones (mover, asignar, avisar). Cada uno necesita su propio contrato.
- Pendiente de backend: implementar los endpoints, la clasificación de intención (proveedor/modelo por configuración), las reglas de estado y la función del plan; confirmar con negocio los valores de la enumeración y el tier.

## Sector del negocio en el perfil inicial (2026-11-17)

- PROPUESTA 0.4.1 (ajustable), aprobada 2026-11-18. Sirve al patrón «Arranque por sector» (P17, `docs/decisiones.md` §1F): sugerir valores iniciales al bot y a la tienda según el tipo de negocio. No cambia permisos, planes ni acceso.
- **Contrato (aditivo):** `PUT /onboarding/profile` acepta el campo opcional `sector`; nuevo `GET /onboarding/profile` (`owner`, `admin`) devuelve lo respondido (`sells`, `alreadySelling`, `sector`; los campos sin responder no vienen). `sells` sigue siendo texto libre y no se reemplaza.
- **Enumeración propuesta de `sector`:** `apparel`, `food`, `beauty_health`, `services`, `tech_home`, `other`. Un valor desconocido se rechaza con 422 al guardar; el front trata un valor desconocido al leer como «sin sector».
- **Dónde se guarda:** en el negocio (tenant), como preferencia del negocio; nunca en el navegador. El servidor no usa `sector` para decidir nada: solo lo devuelve.
- **Pendiente de backend:** persistir el campo, implementar el `GET` y confirmar con negocio la lista de sectores y los valores sugeridos (tono y estructura), que hoy viven en el front como configuración (`SECTOR_PRESETS`).

## Aprobación de las ampliaciones 0.2.x a 0.4.1 (2026-11-18)

Aprobadas por delegación del responsable de producto, todas como **PROPUESTA (ajustable)**; se quitó la marca «pendiente de aprobación» de `api/openapi.yaml` y de este documento. Decisiones que estaban abiertas:

| Tema | Decisión | Motivo |
|---|---|---|
| `connectors.custom_webhook` por plan | Prueba, Pro y Business; no en Gratuito fuera de prueba. Consume el cupo `connectors` | Es una integración avanzada; el cupo ya limita el abuso |
| Métodos de pago por pasarela | Se exponen todos los que la pasarela soporte y el negocio active en Mi tienda (PSE, billeteras, efectivo en corresponsal); el servidor filtra y el front solo lista lo que devuelve | Evita lógica de pasarela en el front |
| Envío gratis: tope y entrega exprés | Se mantiene el tope de 100.000.000 COP y el envío gratis aplica a todas las opciones que devuelva el servidor; si aparece una entrega exprés con cargo aparte, se revisa con un campo nuevo | Evita ampliar el contrato sin necesidad hoy |
| RUT para activar pagos o facturación | Sigue opcional; solo se recuerda | Ya aprobado 2026-11-05; un requisito duro frena el arranque |
| Correo verificado en el alta con Google | El servidor lo entrega en la sesión de alta; el front lo muestra y permite corregirlo | Sin pedir otro código; cuenta para el límite de 5 envíos por hora |
| Enumeraciones de `Opportunity` (`intent`, `signal`, `nextAction`) y tier `crm.pipeline` | Se aceptan tal como están; Pro y Business | Cubren los casos del patrón; ampliar exige contrato aditivo |
| Lista de `sector` y `SECTOR_PRESETS` | Se acepta la lista actual; los valores sugeridos siguen en el front como configuración | Solo sugieren, no deciden |

**Siguen abiertas porque dependen de terceros o de la gente (no se inventan):** campos reales de cada transportadora y de Siigo (validar con cada proveedor), manejo de factura rechazada (proveedor o contador), reembolsos de reservas (asesoría legal), política de retención de datos (legal), precios por plan (negocio) y catálogos de ejemplo.

## Sesión B1: framework y acceso a datos (2026-11-18)

- **Decidido:** Fastify como framework HTTP y driver oficial `mongodb` con Zod en el borde, sin ORM. Detalle, alcance y criterios en `docs/backend/sesiones/B1.md`.
- Motivo: validación por JSON Schema nativa (encaja con `api/openapi.yaml`), control de índices por `tenantId` y un solo `MongoClient` por proceso.

## Sesión B2: errores, contrato y autenticación (2026-11-18)

- **PROPUESTA (ajustable):** acceso de 15 minutos y refresh de 30 días con rotación y revocación por familia; claves EdDSA; argon2id con 19 MiB, 2 pasadas y 1 hilo. Detalle en `docs/backend/sesiones/B2.md`.
- Los códigos de error del API son los del contrato (`validation_failed`, `unauthenticated`, `internal_server_error`, etc.). El catálogo vive en `apps/api/src/shared/errors.ts`.
- `users` es identidad global; la pertenencia a negocios vive en `memberships`. Pendiente de acordar: límite de intentos y 429 en `POST /auth/login` (hoy el contrato solo declara 401 y 422).

## Sesión B3: cambio de negocio y contraseña (2026-11-18)

- **PROPUESTA (ajustable):** política de contraseña nueva de 8 a 128 caracteres con una letra y un número; cambiar la contraseña revoca las demás sesiones. Cambiar de negocio revoca la sesión anterior. Detalle en `docs/backend/sesiones/B3.md`.
- `PUT /auth/password` con `reauthCode` responde 400 `AUTH_CODE_INVALID` hasta que exista el envío de códigos (B4).

## Sesión B4: códigos por correo y restablecer contraseña (2026-11-18)

- Todas las rutas del contrato cuelgan de `servers[0].url` (`/api/v1`) y la cookie de refresh es `__Secure-refresh` con `Path=/api/v1/auth` (corrección de B2; en desarrollo sobre http se llama `refresh`).
- **PROPUESTA (ajustable):** tope diario de 100 correos con código (`OTP_DAILY_BUDGET`, por el plan gratuito de Resend); cuota de 5 por hora y espera de 30 s por correo, compartidas entre acceso con código y recuperación de contraseña; un código nuevo invalida el anterior. Producción exige Resend y Turnstile (la configuración falla al arrancar si no). Detalle en `docs/backend/sesiones/B4.md`.

## Sesión B5: registro (2026-11-18)

- El alta usa la cookie `__Host-signup_session` de un solo uso y 15 minutos que declara el contrato, y es idempotente por los ids asignados al crear la sesión de alta (sin transacciones). Registra la versión de los términos (`TERMS_VERSION`) y la fecha.
- **Pendiente de backend:** la prueba gratuita del alta depende del módulo de planes y entitlements, que aún no existe. Detalle en `docs/backend/sesiones/B5.md`.

## Sesión B6: equipo e invitaciones (2026-11-18)

- **Contrato 0.4.1 (aprobado 2026-11-18, aditivo):** nuevo `POST /team/invitations/accept` (persona con sesión) y `invitationToken` opcional en `POST /auth/signup/complete` (`businessName` pasa a opcional: sin invitación el servidor lo exige con 422). Se declaran las respuestas que faltaban en `/team/*` (402, 403, 404, 409, 422, 429). Códigos nuevos: `already_member`, `invitation_pending`, `invitation_not_pending`, `last_owner`, `self_modification`; el cupo usa `plan_limit_reached` con `details.metric: seats`.
- **El servidor decide.** Nadie invita ni asigna un rol mayor al propio; un admin solo gestiona agentes y visualizadores; nadie cambia su propio rol o estado ni se quita a sí mismo; el rol `owner` no se asigna desde la API; no se quita al último owner activo. En cada operación del equipo el rol y el estado de quien actúa se releen de la base (el token puede estar desactualizado hasta 15 minutos).
- **Eliminar** borra la pertenencia, no la cuenta (`users` es identidad global). Deshabilitar y eliminar cierran las sesiones de la persona en ese negocio.
- **PROPUESTA (ajustable), `TEAM_SEATS_LIMIT=5`:** cupo de integrantes por negocio hasta que exista el módulo de planes; cuentan los integrantes no deshabilitados y las invitaciones pendientes vigentes. El mapa de entitlements de `docs/decisiones.md` propone 5 (Gratuito), 10 (Pro) y 20 (Business). El módulo de planes reemplaza el adaptador de `SeatPolicy`.
- **PROPUESTA (ajustable):** invitación vigente 7 días (`TEAM_INVITATION_TTL_DAYS`), espera de 60 s entre reenvíos (`TEAM_INVITATION_RESEND_COOLDOWN_SECONDS`), rastro de invitaciones vencidas, revocadas o aceptadas de 90 días (TTL en `team_invitations`). El enlace es un valor opaco de 32 bytes del que solo se guarda el SHA-256; reenviar lo reemplaza.
- Detalle, verificación y pendientes en `docs/backend/sesiones/B6.md`.

## Sesión B7: planes, suscripción y entitlements (2026-11-18)

- **El servidor es la fuente de verdad del plan y la prueba.** Los planes, precios, límites y funciones viven solo en `apps/api/src/modules/plans/domain/catalog.ts` (mapa de `docs/decisiones.md` §7). El cupo `seats` de B6 sale ahora del plan; `TEAM_SEATS_LIMIT` se retiró.
- **Prueba:** 3 días, solo al crear un negocio nuevo (no por invitación), con límites del Gratuito y funciones de Pro. Vence por el reloj del servidor al leer, sin job. Negocios anteriores a B7: la prueba cuenta desde la fecha de alta del negocio.
- **PROPUESTA (ajustable), `TRIAL_DATA_RETENTION_DAYS=90`:** los datos se conservan 90 días tras vencer la prueba (rango 60 a 90 de §7). `dataRetentionEndsAt` = vencimiento + 90 días.
- **PROPUESTA (ajustable), `import_rows_per_job`:** 1.000 (Gratuito), 50.000 (Pro), 200.000 (Business). Lo exige el contrato y §7 no lo define.
- **`bookings_month` y `booking.professionals`:** viajan en `Entitlements.limits` (mapa abierto); `Plan.limits` del contrato no los declara y no se cambió el contrato.
- **PROPUESTA (pendiente de aprobación de negocio):** los precios de §7 (Pro 91.000/136.500; Business 260.000/390.000) se implementan como configuración; los totales anuales se calculan con la regla del contrato.
- **`trial_expired` = solo lectura:** el servidor lo aplica con la guarda `requireWritable` en los módulos que la usen. Hoy no se aplica a `/team/*` (decisión de esta sesión); se revisa cuando haya módulos de escritura. Sin exportación tras vencer se aplica en el módulo de exportaciones.
- **Cobros fuera de B7:** checkout, portal y cambio de plan responden 503 hasta conectar Wompi; el webhook será quien escriba `active`, `past_due` y `canceled`. Cancelar y reactivar solo cambian `cancelAtPeriodEnd` y devuelven 409 `no_paid_subscription` sin plan de pago.
- Detalle, verificación y pendientes en `docs/backend/sesiones/B7.md`.

## Sesión B8: endurecimiento de acceso y correo (2026-11-18)

- **Contrato 0.4.2 (aprobado 2026-11-18, aditivo):** `POST /auth/login` declara 429 `AUTH_RATE_LIMITED` con `Retry-After`.
- **PROPUESTA (ajustable), `LOGIN_POLICY`:** 5 contraseñas incorrectas por correo en 15 minutos; igual para correos con y sin cuenta; un acceso correcto reinicia la cuenta. Entrar con código sigue disponible. Costo asumido: se puede bloquear el acceso con contraseña de un correo ajeno por 15 minutos.
- **`reauthCode`:** solo para cuentas sin contraseña, con el código de `password_reset`. Con contraseña, 400 `AUTH_CODE_INVALID`.
- **CORS con credenciales:** lista exacta en `CORS_ALLOWED_ORIGINS`, sin `*`; sin lista no hay CORS; en producción solo `https`. `TRUST_PROXY=true` solo detrás de Railway.
- **El rol vigente manda:** la guarda común relee la pertenencia en cada petición con `x-roles` (una lectura por el índice `{ tenantId, userId }`). Cambios de rol y bajas rigen de inmediato.
- **PROPUESTA (ajustable), `TEAM_INVITATIONS_DAILY_LIMIT=20`:** tope diario de invitaciones (envíos y reenvíos) por negocio. `OTP_DAILY_BUDGET` pasa a contar códigos más invitaciones. Al agotarse, 429 en invitaciones y 503 en códigos.
- Detalle, verificación y pendientes en `docs/backend/sesiones/B8.md`.

## Sesión B9: catálogo e imágenes (2026-11-18)

- **Contrato 0.4.3 (aprobado 2026-11-18, aditivo):** `POST /catalog/products/images` (multipart); CRUD de `/catalog/categories` y `/catalog/collections`; `id` opcional en `CatalogProductVariantInput` para conservar variantes al actualizar.
- **Unidad del dinero:** todos los campos `*Cop` van en **pesos enteros**, sin centavos (como `Plan` y el formato del front con `maximumFractionDigits: 0`). La regla de «centavos» de `docs/contrato-insumos.md` aplica solo a objetos `{ amount, currency }`.
- **Archivos detrás de un puerto:** `FileStorage` con adaptadores intercambiables por configuración (`local` en desarrollo, `memory` en pruebas, S3 o R2 después). Claves `{tenantId}/{carpeta}/{id}.{ext}`; la configuración rechaza `local` en producción. Cambiar de proveedor no toca ningún módulo.
- **Imágenes (decisión de la apariencia de la tienda, ahora general):** JPG, PNG o WebP, máximo 2 MB, formato real validado, EXIF eliminado, lado mayor 2400 px. Se aceptan URL `https` externas o archivos propios; nunca `http` ajeno.
- **PROPUESTA (ajustable), `CATALOG_LIMITS`:** 100 variantes por producto, precio máximo 1.000.000.000 COP, 1.000.000 unidades por variante, 200 productos por acción masiva, búsqueda de hasta 100 caracteres. Rastro de ajustes de inventario: 400 días.
- **Escala:** listados por cursor (nunca `skip`) con índices `(tenantId, …, createdAt, _id)`; ajuste de inventario atómico; SKU y slug únicos por índice. `q` usa regex acotada por negocio; si un negocio supera varios miles de productos se migra a Atlas Search detrás del mismo puerto.
- **El HTML de la descripción se limpia en el servidor** con la lista blanca de `SafeHtml` (el front vuelve a limpiar al pintar).
- **Prueba vencida = solo lectura** también en el catálogo (`requireWritable`).
- Detalle, verificación y pendientes en `docs/backend/sesiones/B9.md`.

## Sesión B10: cimientos de integraciones (2026-11-18)

- **Regla de integraciones:** todas se implementan; credenciales y direcciones base viven en variables de entorno (nunca en el repo). Cada integración se prueba contra un servidor simulado y se marca «implementada, sin validar contra el proveedor» hasta una pasada con cuentas reales.
- **Un solo cliente HTTP** para todos los proveedores: tiempo límite, reintentos con espera exponencial, `POST` solo con idempotencia declarada, sin redirecciones, errores sin dirección, cabeceras ni cuerpo.
- **Cifrado por campo (fila 17):** AES-256-GCM, llave por negocio derivada con HKDF, negocio y campo como datos autenticados, id de llave para rotar. Producción exige `ENCRYPTION_MASTER_KEY`; perderla o cambiarla deja ilegibles los secretos guardados.
- **Cola de trabajos (fila 20):** en Mongo, sin Redis. Reintentos 30 s duplicándose hasta 1 h, 5 intentos (PROPUESTA ajustable en `JOB_POLICY`). Cron de Railway: `POST /internal/jobs/queue` (reintentos) y `POST /internal/jobs/:name` (programados), con `JOBS_SECRET`. Los índices de `jobs` no empiezan por `tenantId` (excepción documentada: la cola es global).
- **Archivos (fila 12):** R2 con bucket privado y `FILE_PUBLIC_BASE_URL` para lo público; URLs prefirmadas de lectura y subida. Producción exige `r2`.
- **PROPUESTA (ajustable):** `FILE_ORPHAN_GRACE_HOURS=24`; la limpieza compara por **clave del archivo**, no por URL, para sobrevivir a un cambio de CDN o dominio.
- **Resend:** `Idempotency-Key` en cada envío. **Turnstile:** falla cerrado y sin reintentos.
- Detalle, verificación y pendientes en `docs/backend/sesiones/B10.md`.

## Sesión B11: Google OAuth y passkeys (2026-11-18)

- **Contrato 0.4.4 (aprobado 2026-11-18, aditivo, solo documental):** `Set-Cookie` de la cookie de enlace `__Host-oauth_state` en `/auth/google/start` y `/auth/google/link`.
- **Google: flujo con PKCE S256, `state` opaco y un solo uso** (guardado hasheado en Mongo, TTL 10 min) **más cookie de enlace al navegador** (evita el login CSRF). `id_token` validado con las llaves públicas de Google (JWKS por el cliente HTTP común, con caché): firma, `iss`, `aud`, `exp`, `nonce` y `email_verified`. El intercambio del código no se reintenta. Sin credenciales, 502 `AUTH_PROVIDER_ERROR`: el proveedor nunca se simula. Marcada «implementada, sin validar contra el proveedor».
- **Una identidad de Google nueva con el correo de una cuenta existente no se vincula sola** (un correo de Workspace no prueba ser el dueño de la cuenta): se entra con otro método y se vincula desde Métodos de acceso. Identidad nueva con correo libre abre la sesión de alta; la cuenta nace ya vinculada, sin contraseña, tras aceptar términos.
- **Métodos de acceso = contraseña, identidades de Google y passkeys.** El código por correo es recuperación y no cuenta. Ninguna operación deja a la cuenta sin método (409 `AUTH_LAST_METHOD`). Una identidad de Google por persona.
- **Passkeys (WebAuthn):** credenciales detectables (`residentKey: required`), atestación `none`, ES256 y RS256. Globales por persona (sin `tenantId`). Desafío de un solo uso con TTL; contador con compare-and-set; contador que no avanza = 401 (se acepta 0 constante para passkeys sincronizadas). Un correo desconocido recibe una credencial señuelo estable, no un error.
- **PROPUESTA (ajustable), `PASSKEY_POLICY`:** desafío de 5 min, máximo 10 passkeys por cuenta, `timeout` de 60 s.
- **PROPUESTA (ajustable), `OAUTH_POLICY`:** `state` y cookie de enlace de 10 min.
- **PROPUESTA (ajustable), `FEDERATED_ACCESS_POLICY`:** 10 fallos por IP en 15 min (Google y passkeys; la ventana no puede superar el TTL de `login_attempts`). Solo se guarda el hash de la IP. Una caída de Google no cuenta.
- **PROPUESTA (ajustable), `WEBAUTHN_USER_VERIFICATION=preferred`** y `GOOGLE_JWKS_CACHE_SECONDS=3600`.
- **RouteKit:** un cuerpo opcional ausente se valida como objeto vacío.
- Detalle, verificación, límites conocidos y pendientes en `docs/backend/sesiones/B11.md`.

## Sesión B12: tienda pública y configuración (2026-11-18)

- **División de B12 (aprobada):** B12 = configuración de la tienda (`/store-settings` base, reglas de compra, pagos manuales, publicar) y lecturas públicas (`/store/config`, categorías, productos, ficha, sugerencias). B12b = carritos y checkout. B12c = pedidos del panel y de la tienda. Los cobros en línea siguen en B13.
- **El host decide el negocio:** `<slug>.<STORE_PUBLIC_DOMAIN>` (producción) o `<slug>.<STORE_LOCAL_DOMAIN>` (local, `localhost` por defecto); el puerto se ignora. Un host desconocido, anidado o ajeno es 404 `store_unavailable`. El `tenantId` nunca viene del cuerpo ni de la consulta. Con `TRUST_PROXY=true` el host real es el de `X-Forwarded-Host`. **Dominios propios del cliente: pendientes** (no hay operación en el contrato ni quién los registre).
- **Tienda no publicada (borrador, suspendida o inexistente):** el mismo 404 `store_unavailable`, sin revelar cuál es. El público ve lo **publicado** (`publishedAppearance`), no el borrador.
- **Slug:** sale del nombre del negocio (sin tildes), único entre todas las tiendas por índice; si está ocupado o es reservado (`app`, `api`, `www`, `admin`…) se le agrega un sufijo corto. Un negocio nuevo recibe su configuración (borrador, sin textos legales) la primera vez que se pide.
- **Control de concurrencia:** `PUT /store-settings` exige la `version` leída; si cambió, 409 `version_conflict`. Cada cambio sube la versión; la versión de las políticas y su fecha solo suben si el texto cambió.
- **Publicar** exige los 6 requisitos (datos legales, revisión legal con fecha, 8 políticas con texto, método de pago, producto visible; la entrega cuenta como cumplida hasta B12b). Si falta alguno, 422 `store_not_ready` con `details.missing`. Los textos legales los aporta la gente: nacen vacíos.
- **PROPUESTA (ajustable), `STORE_LIMITS`:** 24 productos por página (máximo 60), 6 sugerencias, 4 relacionados, «pocas unidades» con 5 o menos en total.
- **Impuesto por producto (contrato 0.4.5, aprobado 2026-11-18, reemplaza la regla anterior por régimen):** cada producto lleva `tax: { kind: 'iva', applies, ratePercentage }`, definido **a mano** por la persona, porque la norma tributaria decide si lleva IVA y a qué tarifa (excluido = `applies: false` con tarifa 0; exento = `applies: true` con 0; de 0 a 100 con hasta 2 decimales). `kind` queda fijo en `iva` para sumar otros impuestos en otros países. El precio del catálogo es siempre el precio final con el impuesto incluido; la ficha calcula el IVA incluido con la tarifa del producto. El régimen del negocio (`taxRegime`) queda solo como dato informativo.
- **Un producto no puede pasar a `active` sin impuesto** (422 en `tax`); los borradores pueden no tenerlo. Omitir `tax` al actualizar lo conserva; `null` lo quita. La activación en masa solo activa los que ya tienen impuesto. **La tienda pública no muestra los productos sin impuesto** (listado, ficha, categorías, sugerencias y «producto visible» para publicar). El impuesto es por producto, no por variante. Edición masiva de impuesto: pendiente.
- **PROPUESTA (ajustable), `DEFAULT_ESTIMATED_DELIVERY`:** «El plazo de entrega se confirma antes de pagar.» hasta que B12b defina opciones de entrega.
- **«Popular» = lo más reciente** hasta que haya ventas (B12c). El orden por precio usa `minPriceCop` (derivado, con índice `{ tenantId, status, minPriceCop, _id }`); el cursor es opaco y por clave (nunca `skip`).
- **Facetas:** por nombre de opción (talla, color…) con el número de productos; se calculan por agregación con tope de 200 valores. `didYouMean` queda en `null`.
- **Categorías públicas:** planas; el `slug` se deriva del nombre y las vacías no se ofrecen.
- **Módulos sin importar internos:** el catálogo entrega su lectura pública por un puerto (`StorefrontReader`) que `compose.ts` conecta con el de la tienda. Variables nuevas: `STORE_PUBLIC_DOMAIN` (obligatoria en producción), `STORE_LOCAL_DOMAIN`, `API_PUBLIC_URL` (obligatoria en producción, https; la ven las pasarelas en el webhook).
- Detalle, verificación y pendientes en `docs/backend/sesiones/B12.md`.

## Sesión B12b: carritos y borrador de checkout (2026-11-18)

- **Contrato 0.4.6 (aprobado 2026-11-18, aditivo):** `GET/PUT /store-settings/delivery-options` (owner y admin; hasta 5 opciones con `id`, `name`, `costCop`, `estimatedDays`, `isEnabled`; cada guardado sube la versión de la configuración y exige `requireWritable`); 409 `out_of_stock` e `insufficient_stock` (`details.available`) y 404 `not_found` en `addCartItem` y `updateCartItem`; documentados 422 `minimum_order_not_met`, 429 con `Retry-After` y `not_found` en carrito y checkout. `delivery_method` exige al menos una opción activa. Tiendas publicadas antes de B12b quedan publicadas sin opciones: no podrán completar compras hasta definirlas.
- **Módulo `cart`** (carritos, borrador, opciones de entrega, métodos de pago, extensiones vacías). Resuelve la tienda y lee el catálogo por puertos conectados en `compose.ts`; `StorefrontReader` gana `findByIds`. `completeCheckout` va en B12c.
- **El servidor decide:** el carrito guarda el precio al agregar; al leer usa el actual y avisa (`price_changed`, `unavailable`, `insufficient_stock`). El stock bloquea agregar y cambiar cantidad, no leer. IVA por línea con la tarifa de cada producto. Las líneas no disponibles se muestran pero no suman (`totalCop` = suma de `totalPriceCop`).
- **PROPUESTA (ajustable), `CART_LIMITS`:** carrito vence a los 30 días sin uso (deslizante, TTL), 50 líneas, 99 unidades por línea; borrador vence a las 2 h del último cambio. Ids de carrito y borrador de 128 bits aleatorios, ligados a la tienda del host (otro host: 404 `not_found`).
- **PROPUESTA (ajustable), `CART_CREATE_RATE_LIMIT`:** 60 por hora por IP, un solo contador compartido entre crear carritos y borradores. Limitador común `shared/rateLimit` (ventana fija, contador atómico con TTL, solo el HMAC de la IP).
- **PROPUESTA (ajustable), `CHECKOUT_LIMITS`:** nombre 2–120, correo 254, dirección 200, ciudad y departamento 100, indicaciones 300; teléfono E.164.
- **Decisiones menores:** el precio guardado de una línea se refresca solo al agregarla o cambiarla; un carrito tiene un solo borrador abierto (pedirlo otra vez devuelve el mismo); `quantity` fuera de 1–99 es 422; `warnings` sin `itemId` (el mensaje lleva el nombre).
- **Datos personales:** el borrador guarda contacto y dirección sin cifrado por campo (2 h, borrado por TTL). Nunca datos de tarjeta. Pagos solo `bank_transfer` y `cash_on_delivery`, y solo si están activos; `policiesVersion` se registra y se valida al completar (B12c).
- Índices TTL de `carts`, `checkouts` y `rate_limits` son de un solo campo (excepción a «empieza por tenantId»; el código además descarta los vencidos por reloj).

## Sesión B12c: contactos, pedidos y completeCheckout (2026-11-18)

- **Contrato 0.4.7 (aprobado 2026-11-18, aditivo):** `completeCheckout` devuelve `orderAccessToken` (sin él el comprador no podría consultar su pedido) y declara sus 409 (`price_changed`, `product_unavailable`, `insufficient_stock`, `out_of_stock`, `policies_changed`), 422 y 404.
- **Módulos nuevos `contacts` y `orders`**; `completeCheckout` vive en `cart` (es su agregado) y crea el pedido por el puerto `OrderPlacer`, que `compose.ts` conecta con `orders`. Ningún módulo importa los internos de otro: `orders` usa contactos, inventario y tienda por puertos.
- **Completar es idempotente por checkout:** índice único `{ tenantId, checkoutId }` en `orders`. Repetir (con cualquier `Idempotency-Key`, obligatoria de 8 a 200 caracteres) devuelve el mismo pedido y el mismo token. Dos peticiones a la vez terminan en un solo pedido y un solo descuento de inventario. Un borrador completado se conserva 30 días (`COMPLETED_CHECKOUT_RETENTION_DAYS`, PROPUESTA ajustable) y el carrito queda vacío.
- **El servidor decide:** valida contacto, dirección, entrega, pago y las dos aceptaciones (422 con `details.fields`); `policiesVersion` debe ser la vigente (409 `policies_changed`); con el catálogo de hoy responde 409 si cambió un precio, una línea no está disponible o falta stock. Para aceptar un precio nuevo el comprador toca la línea del carrito. Compra mínima: 422.
- **Estados iniciales:** el pedido nace `pending_confirmation`; transferencia = `pending`, contra entrega = `pay_on_delivery`. Nada pasa a `paid` sin la pasarela (B13). `conversationId` es `null` (compra directa).
- **Inventario:** descuento atómico por variante (`$inc` con guarda `quantity >= n` en el mismo filtro), sin transacciones; si una línea no alcanza se devuelve lo descontado. Solo productos con inventario controlado. Cancelar un pedido lo devuelve, una sola vez (`stockReleased`). Los ajustes de inventario de compras no dejan rastro en el historial de ajustes del catálogo (pendiente).
- **Número de pedido** `PED-000123`: contador atómico por negocio (puede haber saltos si falla una inserción).
- **Contacto de la tienda:** se busca por teléfono E.164 (índice único `{ tenantId, phoneKey }`); si no existe se crea con `channel: webchat`. Un contacto existente conserva su nombre y su correo solo se completa si estaba vacío. `createContact` desde el panel usa `whatsapp` por defecto.
- **Totales del contacto (5C):** se recalculan completos con una agregación de sus pedidos al cambiar el estado de uno, en la misma petición. Cuentan `paid`/`partially_refunded` y contra entrega `delivered`; no cuentan cancelados ni devueltos. El trabajo de conciliación por cron queda pendiente.
- **Estados del pedido (panel):** transiciones del contrato 0.2.0; 409 `invalid_transition` y `order_conflict` (por `fromStatus`); cancelar solo owner y admin; `trackingNumber` y `carrier` solo al pasar a `shipped`. Escribir exige plan vigente.
- **Consulta sin cuenta:** `orderAccessToken` = HMAC del id del pedido (sin estado, repetible). `access-sessions` lo cambia por una cookie `httpOnly` firmada de 30 minutos (PROPUESTA ajustable, `accessSessionMinutes`), una por pedido. Token inválido o de otra tienda: 404.
- **Supresión (`eraseContactData`):** borra nombre, teléfono, correo, notas y etiquetas del contacto, libera el teléfono, y anonimiza en sus pedidos el nombre, el teléfono, la dirección y las indicaciones; conserva montos, fechas, ciudad y departamento. Los totales del contacto se conservan. Qué más se conserva lo define la gente con asesoría legal.
- **Datos personales de pedidos y contactos sin cifrado por campo** (decisión aprobada): cifrar el teléfono impediría buscar por él.
- **Fuera de B12c:** guía de envío, factura y enlace de pago (B13/B17), avisos `order_event` en el chat y `GET /events`.

## Sesión B13: Wompi y pagos en línea (2026-11-18)

- **Sin cambios de contrato.** El webhook `POST /webhooks/pagos/:tenantId` vive fuera de `/api/v1`, con cuerpo crudo en un contexto de Fastify aparte. Marcada «implementada, sin validar contra el proveedor».
- **Módulo `payments`**; `store`, `cart` y `orders` lo ven solo por puertos que conecta `compose.ts`. `getStorePayments` no estaba registrada y se agrega.
- **Cobro = Web Checkout de Wompi firmado** (secreto de integridad), sin llamada HTTP, sin datos personales en la dirección y con retorno a `{tienda}/order/{id}` (ruta actual del front). Una referencia por intento (`PED-000123-xxxxxxxx`); a lo sumo un intento pendiente por pedido (índice parcial único).
- **Llaves:** pública en claro (viaja en la dirección de cobro); privada, secreto de eventos y de integridad cifrados por campo y negocio. Se valida la forma y que las cuatro sean del mismo modo, y Wompi reconoce la llave pública. Un secreto sin prefijo de modo se acepta. La llave privada se guarda pero hoy no se usa (reembolsos y confirmación de transacciones, pendientes).
- **Webhook:** firma sobre las propiedades que declara el evento, que deben cubrir `transaction.id`, `status` y `amount_in_cents`; cabecera `X-Event-Checksum` si llega; 401 sin firma válida. Idempotente por compare-and-set (intento y pedido). Un pago solo llega a `paid` por aquí. Un rechazo tardío no desaprueba un pago; `VOIDED` solo revierte la misma transacción.
- **`paymentMethodKind` pasa a `hosted_redirect`** cuando un pedido de transferencia se paga en línea con un enlace de pago.
- **PROPUESTA (ajustable), `PAYMENT_POLICY`:** enlace de cobro vigente 24 h; 200 intentos por corrida de expiración; 100 pasarelas por corrida de verificación; cuerpo del webhook hasta 64 KB.
- **PROPUESTA (ajustable):** el nombre del método en la tienda es «Pago en línea» y su texto no promete medios (tarjeta, PSE…): dependen de lo que el negocio active en Wompi. Confirmar con negocio qué se muestra.
- **PROPUESTA (ajustable):** `expired` lo marca un trabajo programado (`payments-expire-attempts`), porque Wompi no avisa del vencimiento; la verificación diaria de llaves (`payments-verify-providers`) cumple la decisión de «Pagos de la tienda». Ambos se disparan con `POST /internal/jobs/:name`.
- **Tienda publicada sin método de pago vuelve a borrador** al desconectar la pasarela, quedar con llaves inválidas o desactivar el último método manual.
- **Mercado Pago:** fuera de B13 (503, sin simular).
- **Mitigaciones:** antes de marcar `paid` o `refunded` se consulta la transacción en Wompi (`WOMPI_CONFIRM_TRANSACTIONS`, por defecto activa); cancelar un pedido cierra sus cobros; un pago sobre un pedido cancelado, un cobro duplicado, un monto distinto o una transacción no confirmada quedan como incidentes (`payment_incidents`, sin datos personales); límite de 300 eventos por minuto y por IP al webhook (PROPUESTA ajustable); desconectar o cambiar llaves cierra los cobros pendientes.
- **Contrato 0.4.8 (aprobado 2026-11-18, aditivo):** `POST /orders/{id}/refund`, `GET /payments/incidents`, `POST /payments/incidents/{id}/refund` y `/resolve`, y `Order.paymentAlert` (solo detalle del panel). Reembolso total, pedido a Wompi con la llave privada del negocio; responde 202 y **no cambia el estado**: el pedido pasa a `refunded` solo cuando Wompi confirma la anulación por su webhook. Idempotente. Solo owner y admin. Los incidentes `paid_on_cancelled` y `duplicate_payment` se reembolsan desde SalePilot; `amount_mismatch` y `unconfirmed` se revisan en la pasarela y se resuelven a mano. Sin datos personales.
- **Pendiente:** validar Wompi con una cuenta real (incluida la anulación y la consulta de transacciones), reembolso parcial (contrato propio) y la pantalla del panel (front). Detalle en `docs/backend/sesiones/B13.md`.

## B13: reembolso parcial y unidad del dinero (2026-11-18)

- **Corrección:** el monto que se cobra y se reembolsa en Wompi va en centavos (`copToCents`); `*Cop` sigue en pesos (B9). Antes de esta corrección B13 habría cobrado 100 veces menos.
- **Contrato 0.4.9 (aprobado, aditivo; ajusta la 0.4.8 aún no publicada):** reembolso total o parcial con motivo e `Idempotency-Key` obligatorios, historial por pedido y resolución del owner. Libro de reembolsos con reserva atómica del tope.
- **Opción más segura elegida donde hay incertidumbre:** el dinero nunca se marca como devuelto por una petición del panel ni por un aviso sin verificar; una pasarela que no responde conserva la reserva y no se reintenta sola; confirmar un parcial es del owner (separación de funciones). Se cambia a automático solo cuando se valide con Wompi cómo informa una anulación parcial.
- **PROPUESTA (ajustable):** 10 reembolsos por pedido, 30 por hora y negocio, motivo de 3 a 200 caracteres.
- **PROPUESTA (ajustable), S1 (2026-11-18):** si hay un reembolso parcial en curso (`requested`) o confirmado sobre la transacción, un evento `VOIDED` de esa transacción se trata como incidente `unconfirmed`: no mueve el estado del pedido ni llama a `markFullyRefunded`. Motivo: aún no se sabe cómo informa Wompi una anulación parcial y no se debe marcar todo como devuelto por un aviso ambiguo. Solo código (`handleWompiEvent`, `RefundStore.hasPartialByTransaction`), sin cambio de contrato. Se retira cuando se valide con una cuenta real. Efecto conocido: «reembolsar el resto» tras un parcial también queda en revisión (el owner lo confirma).

## Cierre de B13: apariencia, imágenes, RUT y pruebas pendientes (2026-11-18)

- **Qué faltaba de verdad:** el contrato declaraba `/store-settings/appearance*`, `uploadStoreRut` y la biblioteca de imágenes, pero el API no los implementaba (solo respondían 404). Se implementaron en `modules/store` (reglas en `domain/appearanceRules.ts`, casos de uso en `application/appearanceUseCases.ts`, almacén en `infrastructure/mongoAppearanceStore.ts`).
- **El servidor valida la apariencia por su cuenta** (el panel solo avisa antes): contraste AA del primario (relleno, texto sobre la superficie y sobre su tinte) y del acento, secciones iguales a las de la plantilla o estructura con las obligatorias encendidas, opiniones solo con la confirmación de que son reales y autorizadas, banners sin precios, descuentos ni urgencia artificial (Ley 1480) e imágenes https o subidas a la tienda (nunca `http`, `data:` ni `javascript:`), con texto alternativo. 422 `appearance_contrast` si falla un color y `validation_failed` en lo demás, con `details.fields` de todas las rutas. Las tablas de secciones espejan las del panel (`src/shared/storefront-theme`).
- **Borrador y publicación:** `PATCH /store-settings/appearance` guarda solo el borrador con control de `version` (409). `POST .../publish` vuelve a validar y crea una **versión inmutable**; se conservan las últimas 10 (PROPUESTA ya aprobada). Restaurar reemplaza el borrador sin publicar. La tienda pública lee siempre `publishedAppearance`.
- **PROPUESTA (ajustable):** la apariencia inicial (`DEFAULT_APPEARANCE`) pasa a las cuatro secciones de la estructura `catalog_grid`; con las once anteriores no habría podido publicarse sin editarla.
- **Imágenes de la apariencia:** `POST /store-settings/appearance/images` (JPG, PNG o WebP; nunca SVG; 2 MB) reutiliza el procesador de imágenes (formato real por los bytes, sin EXIF, lado mayor 2400 px) y registra cada archivo en la biblioteca del negocio (`store_media`, 100 más recientes). `kind` es obligatorio y se valida.
- **RUT privado (ciberseguridad, Ley 1581): contrato modificado.** El RUT es un documento tributario: se guarda en la carpeta privada `{tenantId}/rut/` (la clave admite `pdf` solo ahí) y **nunca** sale por una dirección pública. Tipo por la firma de los primeros bytes (PDF, JPG o PNG), máximo 512 KB, nombre limpiado. Nueva operación `downloadStoreRut` (`GET /store-settings/rut`, solo owner y admin): responde 302 a una dirección temporal de 5 minutos y `Cache-Control: no-store`. `rutFileUrl` es esa dirección estable; `PUT /store-settings` solo la acepta (o vacío) y solo si el negocio subió un RUT. La ruta local de medios de desarrollo no sirve la carpeta `rut`. Subir el RUT no sube `version`: el panel lo sube justo antes de guardar.
- **PROPUESTA (ajustable):** `suggestStoreAppearance` responde con propuestas curadas por palabras clave (sin proveedor de IA conectado) y solo exige poder escribir; cuando se conecte la IA, cobrará `ai_tokens` y exigirá la función del plan con `requireFeature`.
- **Recorrido de ayuda:** `store_appearance_guidance`, una fila por persona y negocio (nunca en el navegador).
- **Banco de pruebas:** `startHarness({ google: true })` levanta un Google simulado (`testing/googleSim.ts`, PKCE verificado, JWKS, `id_token` firmado con tropiezos configurables), `h.files` es un almacenamiento en memoria, `h.upload` envía multipart y `testing/authenticator.ts` es un autenticador WebAuthn ES256 simulado (atestación `none`).
- **Pruebas nuevas:** `auth/http/google.test.ts`, `auth/http/passkeys.test.ts`, `catalog/http/images.test.ts`, `store/http/appearance.test.ts` (apariencia, sugerencias, recorrido, imágenes y RUT) e `infrastructure/files/mediaRoute.test.ts`.
- **Propuesta B14 (canales, conversaciones y eventos):** `docs/backend/sesiones/B14.md`. Añade `completeChannelConnect` al contrato cuando se implemente.

- **Contrato 2026-11-18 · países de venta (PROPUESTA ajustable):** `StoreLegalData` y `StoreConfig.legalData` añaden `sellingCountries` (`CO`, `MX`, `CL`, `PE`, `AR`, `EC`; ausente = `[CO]`), `privacyNoticeUrl` (MX), `complaintsBookUrl` (PE) y `withdrawalButtonUrl` (AR), todos opcionales y solo `https`. **Regla del servidor (pendiente de implementar por quien construye la API):** un país solo se habilita si tiene matriz normativa validada y sus datos base y elementos propios están completos (`422` con `details.missing`); nunca se aceptan pedidos de un país no habilitado. La guía del front vive en `src/shared/commerce/legal.ts` (`getCountryAcceptance`); decide el servidor. Ciberseguridad: enlaces solo `https`. Derecho: borrador de criterio, sujeto a revisión legal humana antes de producción. Tipos regenerados con `npm run gen:api`.

## Sesión B14a: conversaciones, mensajes y avisos en tiempo real (2026-11-18)
- Implementado el primer tramo de B14 (ver `docs/backend/sesiones/B14.md`): módulo `conversations`, entrada idempotente de mensajes del cliente, atención (tomar, asignar, liberar, cerrar), respuesta con ventana de 24 horas de WhatsApp y SSE `GET /events`. Sin cambios de contrato. 430 pruebas del API en verde.
- **PROPUESTA (ajustable):** objetivo de primera respuesta de 15 minutos, mensajes con retención de 90 días y 100 eventos de reanudación por negocio. Quedan pendientes el webhook y el adaptador de Meta, la conexión de canales y los avisos `order_event`.

## Sesión B14b: canales, webhook y adaptador de Meta, avisos de pedidos (2026-11-18)
- **Contrato (decidido):** se añade `completeChannelConnect` (GET `/channels/connect/callback`, público con `x-roles: [public]` y `security: []`, 302 al panel con `?connected={id}` o `?error={ChannelConnectErrorCode}`) y la respuesta 502 `provider_error` a `createChannelConnectSession`. Tipos regenerados (`npm run gen:api`). El front no necesita cambios: la dirección de retorno la visita el navegador y el mock ya simula el retorno a `/channels`.
- **Módulo `channels`:** `listChannels`, `createChannelConnectSession`, `completeChannelConnect`, `updateChannel` y `deleteChannel`. El negocio sale del token (panel) o del canal (webhook), nunca del cuerpo. *(Arquitectura y ciberseguridad.)*
- **Tokens (ciberseguridad):** cifrados por campo (`meta.accessToken`) con la envoltura de B10; no salen en respuestas, en la URL de retorno ni en registros (el token viaja solo en la cabecera `Authorization` del cliente HTTP único, sin reintentos en POST). El `state` es de 256 bits, de un solo uso y de 10 minutos, ligado a negocio y persona; solo se guarda su hash (colección `channel_connect_sessions`, TTL de 1 h para distinguir «venció» de «nunca existió»). Sin cookie de enlace (a diferencia de Google): el panel puede estar en otro dominio y el `state` ya es secreto de un solo uso. Si el cifrado no está configurado, la conexión termina en `provider_unavailable` y no se guarda nada.
- **Cupo (PROPUESTA ajustable):** el cupo `channels` cuenta los canales de Meta (el webchat nace con la tienda y no gasta cupo) y se comprueba al crear la sesión y otra vez en el retorno (carrera o cambio de plan; el 402 se convierte en `?error=plan_limit_reached`). `reconnectChannelId`, o volver a conectar la misma cuenta del mismo negocio, renueva el token sin gastar cupo. Una cuenta (`externalId`, índice único global, excepción documentada a «tenantId primero» porque es la llave de enrutamiento) no se conecta a dos negocios (`access_denied`). El uso del plan (`/billing/entitlements`) ya mide `channels`.
- **Estados del canal (PROPUESTA ajustable):** una persona solo pausa (`disconnected`) y reanuda (`connected`); `needs_attention` lo pone el sistema (Meta responde 190 = `token_expired`; 10 o 200–299 = `permission_revoked`) y solo se sale reconectando. Con el canal en pausa o en atención no se llama a Meta y el mensaje queda `failed` (`channel_disconnected`, `token_expired`…); los mensajes del cliente se siguen guardando. Eliminar un canal conserva las conversaciones y quita la suscripción en Meta (mejor esfuerzo).
- **Webhook (`/webhooks/canales/meta`, fuera del contrato):** GET responde el desafío solo con `META_VERIFY_TOKEN` (comparación en tiempo constante; si no coincide, 403). POST exige `X-Hub-Signature-256` (HMAC-SHA256 con `META_APP_SECRET` sobre el cuerpo crudo, tiempo constante): firma inválida o ausente, 401 sin escribir nada; sin `META_APP_SECRET`, 503. El negocio sale de `phone_number_id` o del id de la página o de la cuenta de Instagram por el índice único; un identificador desconocido, o de otro tipo de canal, responde 200 y se descarta (el registro solo lleva conteos). Se guarda antes de responder: si guardar falla, 500 y Meta reintenta (guardar es idempotente por `providerMessageId`). El mensaje entra por `receiveInbound` (ningún mensaje se pierde, tampoco con la prueba vencida) y la conversación recuerda el `channelId`, así dos números del mismo tipo no se mezclan.
- **Messenger e Instagram (PROPUESTA ajustable):** Meta no entrega teléfono ni nombre: el contacto usa el identificador de la persona con prefijo (`fb:…`, `ig:…`) como «teléfono» y el nombre «Cliente de Messenger» o «Cliente de Instagram»; el nombre del perfil se pide una sola vez por contacto nuevo (B14c). Los ecos de la propia página se ignoran. Adjuntos entrantes: se guarda el tipo y un texto («Imagen recibida»…) y el archivo se descarga a `{tenantId}/media/` (B14c).
- **Estados de entrega:** WhatsApp (`sent`, `delivered`, `read`, `failed`) y Messenger (`delivery.mids` = `delivered`) actualizan `Message.deliveryStatus` por `providerMessageId`; solo avanzan (un aviso tardío o repetido no retrocede; `failed` solo desde `pending` o `sent`). Códigos de Meta a `failureCode` (PROPUESTA ajustable): 131047 y 131053 = `outside_window`; 131026 y 131021 = `undeliverable`; 131051 = `unsupported_type`; 190 = `token_expired`; 10 y 200–299 = `permission_revoked`; lo demás = `provider_error`. La marca de lectura por `watermark` de Messenger e Instagram se aplica en B14c.
- **Envío (adaptador `OutboundSender` de Meta):** reemplaza el sender provisional. WhatsApp acepta el mensaje y queda `pending` con su `wamid`, y pasa a `sent`, `delivered` o `read` por el webhook; Messenger e Instagram quedan `sent` al aceptarlos (Meta no avisa `sent`). Un POST no se reintenta (un reintento podría enviar dos veces); si Meta no responde, el mensaje queda `failed` (`provider_error`) sin perderse. Riesgo anotado: si un aviso de estado llegara antes de guardar el `wamid`, ese aviso se pierde.
- **Avisos de pedidos (cierra el pendiente de B12c y B13):** al crear un pedido, cambiar su estado o cambiar su pago, el servidor emite `order.created`, `order.status_changed` o `payment.confirmed` (solo cuando el pago pasa a pagado; los demás cambios de pago viajan como `order.status_changed` con `kind: payment_changed`) con el esquema `PanelOrderEvent` (sin datos personales) y, si el pedido tiene `conversationId`, un mensaje `system` de tipo `order_event` en ese hilo. Una sola vez por cambio: ya lo garantiza el compare-and-set del pedido y del pago (repetir el webhook de Wompi o el cambio de estado no duplica). El aviso no se envía al cliente, no mueve la conversación en la bandeja ni suma no leídos (PROPUESTA ajustable). Un fallo del aviso no revierte el cambio del pedido. El checkout ata el pedido a la conversación abierta del contacto desde B14c (sin conversación, `conversationId` sigue en `null`).
- **Configuración (variables):** `META_APP_ID`, `META_APP_SECRET`, `META_VERIFY_TOKEN` (mínimo 16 caracteres), `META_OAUTH_URL`, `META_GRAPH_URL`, `META_REDIRECT_URI` (por omisión `API_PUBLIC_URL` + `/api/v1/channels/connect/callback`). Sin app configurada, la conexión responde 502 `provider_error` y el webhook rechaza todo; no se simula.
- **Estado frente al proveedor:** implementada y probada contra Meta simulado por HTTP local (`apps/api/src/testing/metaSim.ts`), **sin validar contra el proveedor**: las rutas de la Graph API, los permisos (`META_SCOPES`) y la forma de los eventos se contrastan con la app de prueba de Meta (decisión 16).
- **Pruebas:** `channels/http/channels.test.ts` (25) y un ajuste en `conversations.test.ts` (WhatsApp ya no sale sin canal conectado). API: 455 pruebas en verde.

## Control Plane (superadministración) — etapa 1: contrato y permisos (2026-11-18)

- **Plano separado (arquitectura):** las operaciones `/cp/*` del contrato son del Control Plane y declaran `x-cp-permission` en lugar de `x-roles`. Valores: un permiso del catálogo de `packages/auth-rbac`, `public` (sin sesión: login, MFA, refresh) o `session` (cualquier sesión del Control Plane). Declarar `x-roles` en una `/cp/*` hace fallar el arranque.
- **Registro seguro por omisión (ciberseguridad):** `listOperations` marca esas operaciones con `plane: 'control'` y `roles: []`; `RouteKit.define` se niega a registrarlas con el guard del panel. Se registran en la etapa 2 con su propio guard (`requireCpSession` + `requirePermission`).
- **Fuente única de roles y permisos:** `packages/auth-rbac` (roles, permisos, matriz, `authorize` con RBAC + ABAC por alcance, límites de suplantación y esquemas de claims). `CpRole` y `CpPermission` del contrato deben coincidir con él; la etapa 2 añade una prueba que lo verifica.
- **Sesión (PROPUESTA, ajustable):** audiencia `cp` distinta de la del panel; MFA TOTP obligatorio; access token de 600 s solo en memoria; refresh rotatorio en cookie `__Host-cp_refresh` (HttpOnly, Secure, SameSite=Strict).
- **Suplantación (PROPUESTA, ajustable):** motivo de 10 a 500 caracteres, máximo 15 min, solo lectura por defecto (`read_write` solo SUPER_ADMIN), claim `act` con quien actúa; no se suplanta una cuenta del Control Plane.
- **Concurrencia e idempotencia:** `Idempotency-Key` en las mutaciones críticas e `If-Match` en borradores de diseño, publicaciones y banderas (409 `version_conflict`).
- **Permisos no concedibles:** `cprole:manage`, `tenant:suspend`, `billing:write`, `flags:write` y `user:role_grant_admin` solo salen del rol SUPER_ADMIN; un permiso extra de esa lista se ignora. `design:publish` no va por defecto en DESIGN_ADMIN (se concede como extra).
- **Auditoría:** `CpAuditEntry` lleva `prevHash` y `hash` (cadena de integridad, append-only); `AUDITED_PERMISSIONS` lista las acciones que deben registrarse.
- **Estado:** solo contrato, tipos regenerados y paquete de permisos. Sin implementación de rutas ni mocks (etapas 2 y 3).

### Control Plane — etapa 2: sesión, guard, auditoría e idempotencia (2026-11-18)

- **Módulo `apps/api/src/modules/controlplane`** (dominio, aplicación, infraestructura y HTTP, como los demás). Implementa `cpAuthLogin`, `cpAuthMfaVerify`, `cpAuthRefresh`, `cpAuthLogout`, `cpAuthMe`, `cpAccountsList`, `cpAccountRoleSet` y `cpAuditList`. El resto de `/cp/*` se registra en las etapas siguientes con `RouteKit.defineControl`, que falla cerrado: solo `public` va sin guard.
- **Sesión (ciberseguridad):** contraseña (argon2id, con contraseña ficticia si el correo no existe) y TOTP (RFC 6238, SHA-1, 6 dígitos, ±1 paso) siempre; el segundo factor se guarda cifrado por campo (`cp.totpSecret`) y un código ya usado no se acepta (`lastTotpStep` atómico). Token de un solo paso de 300 s y 5 intentos. Access token EdDSA con emisor `<JWT_ISSUER>:cp`, audiencia `cp` y `mfa: true`: no sirve en el panel ni al revés. Refresh rotatorio en cookie `__Host-cp_refresh` (`cp_refresh` sin HTTPS), `HttpOnly`, `SameSite=Strict`, `Path=/api/v1/cp/auth`; reutilizar uno ya usado revoca la familia y se audita (`auth.refresh_reuse`).
- **Plazos (PROPUESTA ajustable):** `CP_ACCESS_TOKEN_TTL_SECONDS` 600 y `CP_REFRESH_TTL_HOURS` 8 (vencimiento absoluto: rotar no lo alarga). Límites por IP y por correo en `controlplane/domain/policy.ts`.
- **Guard:** verifica token, relee la cuenta en la base (un cambio de rol o una baja rigen ya) y exige el permiso; el alcance por negocio lo evalúa cada manejador con `requireScope`.
- **Audit Log:** colección `cp_audit` solo de adición (el puerto no ofrece modificar ni borrar), `seq` único que serializa la cadena y `hash = SHA-256(campos + prevHash)`; `findChainBreak` detecta alteraciones. Si una mutación crítica no puede auditarse, falla.
- **Idempotencia:** `Idempotency-Key` obligatorio en mutaciones críticas (`cp_idempotency`, 24 h): mismos datos devuelven el resultado guardado; otros datos, 409 `idempotency_key_reused`; en curso, 409 `request_in_progress`; si falla, la clave se libera. **Concurrencia:** `parseIfMatch` y `assertVersion` (428 sin cabecera, 409 `version_conflict`), listos para borradores y banderas.
- **Cuentas:** sin registro público. La primera se crea con `npm run cp:create-account -w @salepilot/api` (contraseña de 14+ caracteres y llave de cifrado por entorno; imprime el secreto TOTP una vez). Nadie cambia su propio rol; no se concede un permiso no concedible; al cambiar un rol se cierran las sesiones de esa cuenta; no se quita al último SUPER_ADMIN activo.
- **Colecciones `cp_*`:** excepción documentada a «todo índice empieza por `tenantId`»: son globales y solo las lee el plano de control.
- **Pendiente:** un SUPER_ADMIN que pierde el dispositivo del segundo factor no tiene recuperación en el producto; se resuelve volviendo a crear la cuenta con el script (decisión del operador). Valorar códigos de recuperación en una etapa posterior.

### Control Plane — fase 4: `cpMetricsOverview` (2026-11-19)

- **Operación implementada:** `GET /cp/metrics/overview` en `apps/api/src/modules/controlplane` (puerto `CpMetricsStore` + `CpHealthProbe`, caso de uso `getMetricsOverview`, almacén Mongo y ruta). **Sin cambios en el contrato:** `CpMetricsOverview` ya cubría KPIs, serie y `health`; la comparación con el periodo anterior queda fuera (decisión de producto; se añadiría como campo opcional). `contractSync.test.ts` sigue pasando.
- **Seguridad (ciberseguridad, prima):** guard `metrics:read_aggregate`; sin `tenantId` exige alcance **global** (una cuenta limitada a negocios no ve los agregados de toda la plataforma) y con `tenantId` exige además `tenant:read` sobre ese negocio (UI_QA_ADMIN y DEVELOPER no lo tienen). Respuesta con `Cache-Control: private, no-store`.
- **Minimización (Ley 1581):** el puerto solo devuelve conteos por día o totales; ningún identificador, correo ni nombre de personas sale del módulo (una prueba lo comprueba).
- **Validación (422 con el campo):** `from` y `to` son fechas de calendario reales `AAAA-MM-DD`, `from <= to`, `to` no futuro (día de Bogotá según el reloj del servidor) y **máximo 366 días** (`CP_METRICS_POLICY.maxRangeDays`, PROPUESTA ajustable); `status` ∈ `active|trial|suspended`.
- **Cómo se calcula cada KPI (PROPUESTA ajustable, `domain/metrics.ts`).** Los días se cortan en la hora de Bogotá (UTC-5, sin horario de verano).
  - *Usuario activo:* persona con al menos una sesión iniciada o renovada ese día (`refresh_tokens.createdAt`). `dailyActiveUsers` = activos del último día del rango; `monthlyActiveUsers` = personas distintas activas en los 30 días que terminan en `to` (nunca menor que la diaria).
  - *Altas (`newSignups`):* cuentas creadas en el rango (`users.createdAt`); con filtro de negocio o de estado, personas que se unen a esos negocios (`memberships.createdAt`).
  - *Retención (`retentionRate`):* de las personas activas en la ventana anterior de igual duración, la proporción que sigue activa en el rango; 0 si no había base; redondeo a 4 decimales.
  - *Negocios:* estado derivado de la suscripción mientras no exista una suspensión explícita (fase 5): `trial` = en prueba o sin suscripción, `active` = activa, `suspended` = pago vencido, cancelada o prueba terminada. `activeTenants` = `active` + `trial`; `suspendedTenants` = `suspended`; el filtro `status` recorta ambos.
  - *Uso:* `usage.messages` = suma de `series[].messages` (colección `messages`); `usage.orders` = pedidos del rango (`orders.createdAt`).
  - *`health`:* `ok` si la base responde y `down` si no; `degraded` queda para dependencias parciales (colas, proveedores) cuando existan.
- **Rendimiento (límite conocido):** las personas distintas del filtro se resuelven con `distinct` en memoria; si la plataforma supera cientos de miles de personas activas al mes, se pasa a un agregado precalculado por día (colección `cp_metrics_daily`) detrás del mismo puerto, sin cambiar el contrato.

### Control Plane — fase 5: Negocios (2026-11-19)

- **Operaciones implementadas:** `cpTenantsList`, `cpTenantGet`, `cpTenantSuspend` y `cpTenantActivate` en `apps/api/src/modules/controlplane` (puerto `CpTenantStore`, casos de uso `tenantUseCases.ts`, almacén Mongo `mongoTenantStore.ts` y rutas). Guard del contrato (`tenant:read`, `tenant:suspend`), Zod en todo input (query, params, cuerpo y cabecera `Idempotency-Key`), 404 distinto de 403 y alcance por negocio con `requireScope`: una cuenta limitada a negocios solo los ve en el listado (`tenantIds` en el filtro) y recibe 403 en la ficha y en las acciones de otros. `tenant:suspend` es no concedible: solo SUPER_ADMIN.
- **Suspensión explícita (ciberseguridad, prima):** `tenants.suspension` = `{ at, reason, byAccountId, byRole }` (documento del negocio), **no derivada de la suscripción**. Suspender y activar son **atómicos** (`updateOne` condicionado al estado; dos peticiones a la vez: una gana y la otra recibe 409 `tenant_state_conflict`, sin carrera). Motivo de 10 a 500 caracteres sin contar espacios de los extremos (422 con el campo); `Idempotency-Key` obligatoria (`runIdempotent`: la misma clave y los mismos datos devuelven la respuesta guardada sin repetir el efecto ni la auditoría; otros datos, 409). **UN registro de Audit Log por cambio** (`tenant.suspend` / `tenant.activate`, con el motivo y un resumen sin datos de personas ni el nombre del negocio); si la auditoría no puede escribirse, el cambio se revierte y la operación falla. Al suspender se **cierran las sesiones del negocio** (`refresh_tokens.revokedAt`). **Ningún dato se borra; es reversible.** La respuesta nunca trae el id ni el correo de la cuenta que actuó: solo su rol.
- **Estado mostrado (`tenantStatusOf(suspended, subscriptionStatus)`, PROPUESTA ajustable):** `suspended` si hay suspensión explícita; si no, `trial` (sin suscripción, `trialing` o `trial_expired`) o `active` (`active`, `past_due`, `canceled`). Un pago vencido o una suscripción cancelada **ya no suspenden**: solo suspende la plataforma. **Deuda de la fase 4 saldada:** `cpMetricsOverview` (`mongoMetricsStore`: `tenantIdsOf` y `tenantCounts`) usa esta definición y su prueba se ajustó (un negocio con pago vencido cuenta como activo; solo el suspendido explícitamente cuenta como suspendido).
- **Contrato (`api/openapi.yaml`, tipos regenerados con `npm run gen:api`):** `cpTenantsList` suma `sort` (`name|createdAt|usersCount|status`) y `dir` (orden en el servidor, antes de paginar) y el 422; `cpTenantSuspend` y `cpTenantActivate` suman el 409; `CpTenant` suma `suspendedReason`, `suspendedByRole`, `openOrdersCount` y `ownerContactMasked` (y hace obligatorios `suspendedAt` y los nuevos, nulables). **PROPUESTA (ajustable):** 25 por página, máximo 100 (`CP_TENANTS_POLICY`); búsqueda por nombre o slug sin distinguir mayúsculas y **sin interpretar la búsqueda como expresión regular** (se escapa); pedidos abiertos = `pending_confirmation`, `confirmed`, `preparing` y `shipped`.
- **Minimización (Ley 1581):** la lista y la ficha devuelven datos del negocio y cantidades; el correo del propietario sale enmascarado (`m***@dominio`) y el contrato no ofrece revelarlo. Una prueba comprueba que ni el correo completo ni el nombre de una persona salen en la respuesta.
- **Efecto de la suspensión (cambio mínimo, derecho comercial y ciberseguridad):** (1) **panel de negocio:** `issueSession` (punto único de login por contraseña, código, Google, passkey, cambio de negocio y refresh) y la guarda común (`routeKit.createGuard`, vía `MembershipCheck.isTenantSuspended`) responden **403 `account_not_operational`** («Tu cuenta no está operativa por ahora. Contacta a soporte…»), sin motivo ni datos del cambio; (2) **tienda pública:** `resolvePublishedStore` responde **503 `store_suspended`** («Esta tienda está temporalmente no disponible») con `details.seller` (nombre, correo y teléfono de atención que el vendedor ya publica en sus datos legales; nunca datos de personas), después de comprobar que la tienda esté publicada (una tienda en borrador sigue siendo 404 `store_unavailable`: no se revela el estado). Cubre catálogo, carrito y checkout porque todos resuelven la tienda por ese caso de uso. **No se borra nada:** pedidos, pagos y datos siguen intactos y los derechos del consumidor (Ley 1480) siguen vigentes; al reactivar, todo vuelve. El texto del contrato precisa estos dos errores (`AccountNotOperationalError`, `StoreSuspendedError`).
- **Rendimiento (límite conocido):** el listado calcula estado, plan y usuarios con `$lookup` sobre todos los negocios antes de ordenar y paginar; los pedidos abiertos, el slug y el propietario solo se resuelven para la página mostrada. Si la plataforma supera decenas de miles de negocios, se pasa a una colección `cp_tenants_summary` mantenida por eventos detrás del mismo puerto, sin cambiar el contrato.

## Sesión B14c: cierre de B14 (2026-11-18)
- **Adjuntos entrantes (ciberseguridad, Ley 1581).** El adaptador de Meta descarga el archivo con el token del canal: en WhatsApp pide primero los datos del archivo (`GET /{id}`) y luego la dirección que Meta responde (con el token); en Messenger e Instagram usa la dirección del evento, **sin token**. Solo se visitan direcciones `https` de `fbsbx.com`, `fbcdn.net`, `facebook.com`, `cdninstagram.com` y `whatsapp.net` (o el host de la Graph API configurada, que en pruebas es local); sin credenciales en la dirección y sin seguir redirecciones (SSRF). Los tokens nunca viajan a otro host ni se registran. El quién descarga (canales) y el quién guarda (conversaciones) se hablan por un cierre `attachment.load()` que solo se invoca si el mensaje es nuevo: un reintento de Meta no vuelve a descargar.
- **Tipo por bytes y tope (PROPUESTA ajustable).** Se conservan JPG, PNG, WebP, PDF, OGG, MP3, M4A, AAC, AMR, MP4, 3GP y WebM, reconocidos por la firma (`shared/media.ts`); HTML, SVG, ejecutables, comprimidos y el resto no se guardan. Un documento de WhatsApp que no es PDF (por ejemplo Word o Excel) se recibe sin archivo: no se puede distinguir de un ejecutable comprimido sin abrirlo. Una imagen declarada que resulta ser otra cosa se descarta; entre audio y video se acepta lo que dicen los bytes (una nota de voz de Messenger llega como MP4). Tope de 16 MB, cortado por el cliente HTTP al leer (nuevo `maxBytes`, nuevo `HttpResponse.bytes()` y `UpstreamError` de tipo `too_large`, que no se reintenta): se rechaza lo que Meta anuncia como grande y lo que miente sobre su tamaño.
- **Un fallo nunca pierde el mensaje.** Descarga, tipo, tamaño o almacenamiento que fallan dejan el mensaje guardado sin archivo (`mediaUrl` nulo) y el contador de no leídos intacto. Si otro reintento ganó la carrera de guardado, el archivo duplicado se borra.
- **Almacenamiento y vista (decisión 13, como el RUT).** Carpeta privada `{tenantId}/media/{att_…}.{ext}`, una clave nueva por archivo (`STORAGE_KEY_PATTERN` admite las extensiones nuevas). `Message.mediaUrl` guarda la clave y la API responde una dirección temporal de 5 minutos firmada en cada lectura de `listMessages` (`MEDIA_URL_SECONDS`); la clave nunca sale y solo se firma si empieza por el `tenantId` del mensaje. La ruta local de desarrollo no sirve la carpeta `media` (como `rut`): en desarrollo el panel no ve los adjuntos; en producción los firma R2.
- **Retención (Ley 1581, decisión 18).** Los mensajes caducan por TTL a los 90 días; el trabajo programado `conversations-expire-media` borra los archivos con más de 90 días (cursor guardado, 5000 archivos por corrida, solo `{tenantId}/media/`). **Pendiente externo:** programarlo en el cron de Railway junto con los otros (`POST /internal/jobs/conversations-expire-media`).
- **Nombre de perfil (PROPUESTA ajustable).** `findOrCreateContact` acepta `resolveName`, que solo se invoca cuando el contacto es nuevo (una llamada por contacto, sin reintentos): Messenger pide `name,first_name,last_name` e Instagram `name,username`. El nombre se limpia (sin caracteres de control, máximo 80). Si Meta falla, el canal está en pausa o en atención, o no trae nada, el contacto nace con «Cliente de Messenger» o «Cliente de Instagram»; un contacto que ya existe no se vuelve a consultar. Un fallo nunca frena el mensaje.
- **Marca de lectura (PROPUESTA ajustable).** `read.watermark` (Messenger, milisegundos) y `read.mid` (Instagram) llevan a `read` los mensajes que enviamos a esa persona por ese canal con `createdAt` hasta ese momento (o hasta el mensaje `mid`). Solo desde `pending`, `sent` y `delivered` (un mensaje `failed` o del sistema no cambia), con un tope de 500 por evento; un `mid` desconocido o un canal ajeno responden 200 y no cambian nada. Se avisa al panel con `conversation.updated`.
- **Pedido y conversación de origen (PROPUESTA ajustable).** Al crear el pedido, el contacto (que se busca por teléfono, como en las conversaciones) aporta su conversación no cerrada con actividad en los últimos 7 días (`ORDER_ORIGIN_WINDOW_DAYS`); si hay varias, la más reciente. El pedido nace con `conversationId` y su aviso `order_event` de creación cae en ese hilo. Un fallo al resolverla deja `conversationId` nulo y la venta sigue. Riesgo anotado: alguien podría comprar con el teléfono de otra persona y dejar avisos internos en su hilo; son mensajes `system` que solo ve el equipo del negocio y no se envían al cliente.
- **Banco de pruebas:** `startHarness` expone `setBotResponder(on)`; `metaSim` sirve archivos (con o sin token, caída, redirección a otro host, tamaño anunciado distinto del real) y perfiles. Pruebas: `channels/http/inboundExtras.test.ts` (15), `shared/media.test.ts` y `channels/domain/inboundRules.test.ts` (unitarias) y un caso en `mediaRoute.test.ts`.
- **Estado frente al proveedor:** implementado y probado contra Meta simulado, **sin validar contra el proveedor**: las rutas de la Graph API (datos del archivo, perfil) y la forma de `read` se contrastan con la app de prueba de Meta (decisión 16).

## Sesión B15: configuración, estado y métricas del bot (2026-11-18)
Detalle en `docs/backend/sesiones/B15.md`. El contrato ya cubría la sesión; solo se declaró el 422 de `updateBotConfig` y se documentó que guarda y publica (tipos regenerados; el front no cambia).
- **Módulo `bot` (arquitectura).** Una fila por negocio (`bot_configs`, `_id` = `tenantId`) con borrador, publicado, estado y los contadores `revision` (borrador) y `publishedRevision` (publicado); versiones inmutables en `bot_config_versions` (las últimas 10, PROPUESTA ya aprobada para la apariencia). El bot en vivo lee solo lo publicado. Cada guardado, restauración o publicación del borrador exige la versión que la persona vio (409 `version_conflict`); publicar usa la del borrador que validó. `PUT /bot-config` guarda y publica de una vez y compara `If-Match` con la versión **publicada** (sin cabecera aplica sin control, como declara el contrato); responde el `ETag`.
- **Validación (ciberseguridad y derecho).** Forma al guardar el borrador (límites de texto, horarios sin franjas cruzadas ni horas al revés, fechas especiales únicas, zonas horarias IANA reales, atajos `/minúsculas` únicos, plantillas con nombre de Meta), completitud al publicar o hacer `PUT` (bienvenida, respaldo, traspaso, horarios y devolución de llamada coherentes). Todo con `details.fields`. Los textos se limpian y las listas se normalizan. **El estado de una plantilla de WhatsApp no lo decide quien guarda:** una nueva queda `pending` y una conocida conserva el suyo.
- **Configuración inicial (PROPUESTA ajustable).** Atiende siempre, traspaso activo con tres palabras, `maxDiscountPercentage` 0, sin políticas de envío ni devolución y el bot **en pausa**: nada atiende hasta que owner o admin lo active. Las políticas y los descuentos los declara el negocio; el servidor no los inventa.
- **`BotState.isActive` (arquitectura).** Es verdadero solo si el negocio tiene el bot activo **y** hay quien responda (`BotResponder.available()`). Hasta B16 no lo hay (`compose.ts` pasa `available: () => false`): el estado se guarda y se refleja, pero toda conversación nace `waiting_agent` y ningún mensaje queda sin atender. Con B16 el cambio es el respondedor en `compose.ts`. `ComposeOverrides.botResponder` lo enciende en pruebas.
- **Sugerencias (PROPUESTA ajustable).** Propuestas curadas por palabras clave (cercano, formal, breve, alegre, elegante), solo de tono y mensajes; sin guardar nada y sin tocar políticas, descuentos ni límites. Como la apariencia, solo exige poder escribir; con la IA (B16) cobrará `ai_tokens` y exigirá `requireFeature`.
- **Métricas (PROPUESTA ajustable).** Periodo móvil de 7, 30 o 90 días. Un agregado sobre `messages` por conversación (no por mensaje): atendidas = el bot respondió; traspasadas = además escribió una persona del equipo; resolución = (atendidas − traspasadas) ÷ atendidas, a dos decimales y 0 sin actividad; tiempo = promedio, en segundos, de la primera respuesta del bot a cada conversación que empezó el cliente en el periodo. Cuando B16 registre los traspasos con su motivo, «traspasada» se leerá de allí. Los mensajes viven 90 días, así que 90d es el máximo posible.
- **Recorrido de ayuda.** `bot_config_guidance`, una fila por persona y negocio.
- **Plan.** Leer siempre; escribir exige poder escribir (402 `trial_expired`). agent y viewer leen configuración, estado y métricas.
- **Pruebas:** `bot/http/bot.test.ts` (20). API: 496 pruebas en verde (455 + 41 de B14c y B15); typecheck y lint del API y del front en verde, `lint:api` válido.
- **Pendientes que dependen de terceros o de otra sesión:** B16 (`LlmPort` con Gemini, `simulateBotReply`, traspasos con motivo, `/callbacks` y el respondedor que enciende `BotState`) y B17 (integraciones del negocio, guía de envío y factura); envío de plantillas a Meta para su aprobación (cuenta de WhatsApp Business real); validación de Meta, Google, passkeys y Wompi contra proveedores y cuentas reales; cron de Railway para `/internal/jobs` (incluido `conversations-expire-media`); `ENCRYPTION_MASTER_KEY`; `TRUST_PROXY` en Railway (S2); dominio del panel para las cookies y `VITE_API_BASE_URL`; Mercado Pago; dominios propios de las tiendas; `EventBus` compartido con varias instancias.

## Refactorización R1: aislamiento por tenant estructural (2026-11-21)
Sin cambios de esquema ni de contrato. Implementa la decisión de `docs/architecture/target-architecture.md` §3 (hallazgo H-1 de la auditoría).
- **`infrastructure/mongo/tenantCollection.ts` (arquitectura).** `tenantCollection(db, nombre).forTenant(tenantId)` devuelve una vista con las operaciones del driver (`find`, `findOne`, `countDocuments`, `insertOne`, `updateOne/Many`, `replaceOne`, `findOneAndUpdate/Delete`, `deleteOne/Many`, `aggregate`) que antepone `tenantId` a todo filtro (`$and`, el filtro del llamador no lo sustituye), lo fija en toda inserción y reemplazo, y abre toda agregación con `$match: { tenantId }`. Una actualización que escribe, quita o cambia `tenantId` lanza `TenantScopeError`; en una agregación acotada no se admiten `$lookup`, `$graphLookup`, `$unionWith`, `$out` ni `$merge`.
- **Lectura entre negocios (ciberseguridad).** `crossTenantRead(motivo)` es solo de lectura y exige un motivo escrito. Usos aceptados: canal por `externalId` (webhook de Meta), tienda por `slug` (host público), proveedores de pago conectados y intentos de pago vencidos (trabajos programados).
- **Colecciones globales (PROPUESTA (ajustable)).** La lista pedida (usuarios, trabajos, limitador de tasa) no alcanza: la identidad previa al inicio de sesión y el control plane consultan sin conocer el negocio. `GLOBAL_COLLECTIONS` declara, de forma cerrada: `users`, `tenants`, `auth_codes`, `auth_code_requests`, `login_attempts`, `oauth_states`, `channel_connect_sessions` (el hash del `state` es la credencial), `passkeys`, `webauthn_challenges`, `signup_sessions`, `terms_acceptances`, `jobs`, `job_locks`, `job_state`, `rate_limits`, `counters` (su `_id` ya lleva el negocio y el documento no tiene `tenantId`) y `cp_*`. `PLATFORM_SHARED_COLLECTIONS` (`memberships`, `refresh_tokens`, `subscriptions`, `orders`, `messages`, `team_invitations`) son de negocio: su módulo las abre con `tenantCollection`; `auth`, `controlplane` y los flujos por token de invitación (`findByTokenHash`, `claim`, `release`, tope global de correos) las abren con `globalCollection`. `globalCollection` lanza si el nombre no está declarado; `tenantCollection` lanza si el nombre es global.
- **Lint.** `apps/api/eslint.config.js` prohíbe `db.collection(...)` en `src/**` salvo `tenantCollection.ts`, las pruebas y `src/testing/**`.
- **Repositorios migrados:** catalog (4), cart (2), orders, bot, store (2), channels, conversations, contacts, team, payments, plans; además `auth`, `controlplane`, `jobs` y el limitador pasaron por `globalCollection`.
- **Pruebas:** `infrastructure/mongo/tenantIsolation.test.ts` recorre las 28 colecciones de negocio de los 11 módulos (el tenant B no ve, edita ni borra lo del A; la inserción fija el tenant del alcance) y comprueba los repositorios reales de `cart` y `bot`.

## Refactorización R2: cobertura de CI para apps/* y packages/* (2026-11-21)
Hallazgo H-2. Sin cambios de código de producto.
- **Qué mide el CI ahora (arquitectura).** Además del front (sin cambios), el job `test` corre `apps/admin` y `packages/auth-rbac` con `--coverage`, y el job `api` corre las pruebas del API con `--coverage`. Cada workspace declara su cobertura (v8, `text` y `json-summary`) en su `vitest.config.ts`. `apps/admin` no se ejecutaba en el CI hasta ahora. `packages/contract` (tipos generados) y `packages/ui` (sin pruebas propias) quedan fuera.
- **Umbrales iniciales (PROPUESTA (ajustable)), iguales al valor medido el 2026-11-21 y redondeados hacia abajo.** `apps/admin`: sentencias 83, ramas 70, funciones 77, líneas 88 (medido 83,99 / 70,68 / 77,13 / 88,95). `packages/auth-rbac`: 94 / 95 / 83 / 97 (medido 94,73 / 95 / 83,33 / 97,22). Se suben cuando el equipo lo decida; nunca se bajan sin registrar el motivo.
- **`apps/api`: umbral pendiente de medir.** Las pruebas del API usan Mongo en memoria y `mongod` no arranca en el equipo donde se hizo la refactorización (salida 3221225781: falta el runtime de Visual C++). Por eso el umbral queda en 0 y el CI ya publica el resumen; al primer valor medido en CI se fija el umbral con el mismo criterio.

## Refactorización R3: fronteras por lint en apps/api (2026-11-21)
Hallazgo H-3. Sin cambios de comportamiento, de esquema ni de contrato.
- **Regla (arquitectura).** `eslint-plugin-boundaries` (`boundaries/element-types`, por defecto todo prohibido) con los elementos `domain`, `application`, `infrastructure` y `http` de cada módulo (con el módulo capturado), más `compose`, `http-core` (`src/http`), `infra-core` (`src/infrastructure`), `shared` (`shared` y `config`) y `testing`. `domain` solo importa su propio `domain` y `shared`; `application` su `domain`, su `application` y `shared`; `infrastructure` lo anterior más `infra-core`; `http` su `domain`, su `application`, su `http` y `http-core`. Un módulo no importa los internos de otro: solo `compose.ts` y `testing` los cablean. Un `application` no importa Fastify (`no-restricted-imports`). Las pruebas (`*.test.ts`) quedan fuera de la regla.
- **Excepción aceptada.** `http-core` (`routeKit`) autentica con el módulo `auth`: puede importar su `application` y su `domain` (puerto `AccessTokenService` y `AuthContext`), y `http/server.ts` importa `IMAGE_MAX_BYTES` de `infra-core`.
- **Resolver.** El plugin no resuelve los imports ESM con extensión `.js`: `apps/api/eslint-resolver.cjs` (JavaScript puro, sin binarios nativos) los lleva a su `.ts`. Sin él la regla no detectaba nada.
- **Violaciones que había y cómo se corrigieron (15).** `controlplane/application/guard.ts` (Fastify y `routeKit`) se dividió: `requireScope`, puro, queda en `application/scope.ts` y el guard de Fastify pasa a `controlplane/http/guard.ts`. `Clock` pasa a `shared/clock.ts` (`auth` lo reexporta); `JsonResponse` y `OperationId` a `shared/contractTypes.ts` (`routeKit` los reexporta); `controlplane` declara sus propios puertos `PasswordHasher` y `RefreshTokenFactory` y `CpTokenConfig` (estructuralmente iguales a los de `auth`; `compose.ts` los conecta). `EventBus`, `StoredEvent` y `Listener` pasan de `conversations/infrastructure` a `conversations/application/ports`, y `OrderNotice` de `orders/application/ports` a `orders/domain/types` (ambos se reexportan donde ya se importaban).
- **Prueba de la regla.** Un archivo temporal con `domain → application`, `domain → infrastructure`, `application → infrastructure`, `domain → módulo ajeno` y `application → fastify` produjo las 5 violaciones esperadas; se borró.
- **Pruebas:** `controlplane`, `conversations`, `orders`, `auth` y `src/http`: 10 archivos, 188 pruebas en verde (contra `TEST_MONGODB_URI`).

## Refactorización R4: pruebas de aislamiento, permisos, plan e idempotencia (2026-11-21)
Hallazgo H-4. Sin cambios de código de producto. Un archivo `http/isolation.test.ts` por módulo (`orders`, `plans`, `team`, `cart`, `conversations`): 40 pruebas nuevas sobre el banco de pruebas (`startHarness`), con (a) aislamiento (el tenant B no ve, edita ni borra lo del A, tampoco con `x-tenant-id` o `tenantId` en el cuerpo), (b) permisos por rol, (c) guarda de plan (402 `trial_expired`) e (d) idempotencia (cancelaciones, revocaciones y cierres simultáneos; la misma clave de checkout repetida).
- **`team` sin guarda de plan (decisión mantenida).** Con la suscripción cancelada o vencida el propietario sigue pudiendo invitar, cambiar y quitar integrantes. Motivo (arquitectura y derecho): es quien debe resolver la facturación y el equipo no vende; ya estaba registrado («Hoy no se aplica a `/team/*`»). La prueba lo fija; si cambia, se cambia en ambos sitios.
- **Tienda pública sin guarda de plan (decisión registrada).** Con la suscripción cancelada o vencida `POST /store/checkouts/{id}/complete` sigue creando el pedido. Motivo: el estado mostrado del negocio sigue «activo» (`canceled` y `past_due` no bloquean) y el comprador no debe pagar un problema de cobro del negocio; el backend sigue validando precios, inventario e idempotencia. Lo fija `cart/http/isolation.test.ts`.
- **Pruebas:** `orders`, `plans`, `team`, `cart` y `conversations`: 10 archivos, 161 pruebas en verde contra `TEST_MONGODB_URI`.
