# Insumos del contrato OpenAPI (Sesión 5)

Documento para la gente. Cada sección trae una **propuesta** que se valida con quien conoce el negocio:
se marca ✅ lo aceptado, se corrige lo que no aplica y se completan los huecos `____`.
Cuando todo esté validado, la Sesión 5 escribe el contrato a partir de este archivo.

Estado del documento: **borrador** → validado por negocio ☐ · validado por técnica ☐ · validado por legal (sección 7) ☐

---

## 1. Convenciones del contrato

| Tema | Propuesta | ✅ / cambio |
|---|---|---|
| Nombres de campos | `camelCase` en inglés (`createdAt`, `orderNumber`); textos visibles siempre en español desde i18n | |
| Valores de enumeraciones | `snake_case` en minúsculas (`waiting_agent`, `cash_on_delivery`) | |
| Ids | `string` opaco con prefijo por entidad: `con_`, `conv_`, `msg_`, `ord_`, `pay_`, `prd_`, `var_`, `cart_`, `chk_`, `usr_`, `ten_` | |
| Número de pedido visible | `orderNumber` corto y legible por negocio (`PED-000123`), distinto del id | |
| Fechas | ISO 8601 en **UTC** con sufijo `At` (`createdAt`, `paidAt`); fechas sin hora como `YYYY-MM-DD` con sufijo `Date` | |
| Booleanos | prefijo `is` / `has` (`isActive`, `hasVariants`) | |
| Listas | `{ items, nextCursor }`, cursor opaco | |
| Errores | `{ code, message, details?, requestId }` | |

## 2. Moneda y zona horaria

| Tema | Propuesta | ✅ / cambio |
|---|---|---|
| Moneda | Solo **COP** en la primera versión; el campo `currency` existe igual para no romper el contrato si se agrega otra | |
| Formato del dinero | `{ amount: integer, currency: "COP" }` con `amount` en **centavos** (`$ 19.900` → `1990000`) | |
| Quién calcula | Precios, impuestos, descuentos, envío y totales los calcula **solo el servidor**; el front muestra | |
| Visualización | `Intl.NumberFormat('es-CO', { style:'currency', currency:'COP', maximumFractionDigits:0 })` | |
| Impuestos | Precio de lista con **impuestos incluidos**; el desglose (`taxAmount`) se informa aparte en carrito, checkout y pedido | |
| Zona horaria de almacenamiento | Todo en UTC | |
| Zona horaria de negocio | Campo `timezone` (IANA) por tenant; por defecto `America/Bogota` (UTC−5, sin horario de verano) | |
| Rangos de métricas | `range=7d` = los últimos 7 **días calendario completos** en la zona del tenant, sin contar hoy; "hoy" se pide aparte | |
| Horarios de atención | Se guardan en hora local del tenant (`"08:00"`–`"18:00"` + días) y el servidor los interpreta con `timezone` | |

## 3. Estados

### 3.1 Conversación (`Conversation.status`)

| Estado | Significado | Quién lo produce |
|---|---|---|
| `bot_active` | El bot atiende | Sistema (al iniciar o al devolver al bot) |
| `waiting_agent` | El bot pidió ayuda humana y nadie la ha tomado | Sistema (disparador de traspaso) o cliente que pide asesor |
| `agent_active` | Un asesor atiende; el bot no responde | Asesor con **Tomar** |
| `closed` | Cerrada; un mensaje nuevo del cliente la reabre como `bot_active` | Asesor, admin u owner con **Cerrar**; o sistema por inactividad (`____` horas) |

Transiciones: `bot_active → waiting_agent → agent_active → (bot_active | closed)`; `bot_active → agent_active` (tomar sin que se pida); `closed → bot_active` (mensaje nuevo). Tomar una conversación que ya tomó otra persona responde **409**.

Campos clave: `id`, `contactId`, `channel` (`whatsapp | instagram | messenger | webchat | store_assistant`), `status`, `assigneeId?`, `unreadCount`, `lastMessageAt`, `lastMessagePreview`, `handoffReason?` (`keyword | repeated_failure | complaint | customer_request`), `whatsappWindowEndsAt?`, `tags[]`.

### 3.2 Mensaje

| Campo | Valores propuestos |
|---|---|
| `direction` | `inbound` (del cliente) · `outbound` |
| `author` | `customer` · `bot` · `agent` · `system` |
| `type` | `text` · `image` · `audio` · `video` · `document` · `location` · `interactive_buttons` · `interactive_list` · `template` |
| `deliveryStatus` (solo outbound) | `pending` · `sent` · `delivered` · `read` · `failed` (con `failureCode`) |

### 3.3 Pedido: estado del pedido y estado del pago **separados**

`Order.orderStatus`

| Estado | Significado |
|---|---|
| `pending_confirmation` | Creado, esperando que el pago o el negocio lo confirmen |
| `confirmed` | Aceptado por el negocio (pagado, o contra entrega aceptado) |
| `preparing` | En alistamiento |
| `shipped` | Despachado (con `trackingNumber?` y `carrier?`) |
| `delivered` | Entregado |
| `cancelled` | Cancelado (con `cancelReason`) |
| `returned` | Devuelto (retracto o devolución) |

`Order.paymentStatus`

| Estado | Significado |
|---|---|
| `pending` | Esperando pago (PSE en proceso, recibo de efectivo, transferencia) |
| `paid` | Pago confirmado por la pasarela o por el negocio |
| `failed` | Rechazado |
| `expired` | El plazo para pagar venció |
| `pay_on_delivery` | Contra entrega: se cobra al entregar |
| `refunded` · `partially_refunded` | Reembolso total o parcial |

Reglas propuestas:
- Pago con pasarela: `pending_confirmation + pending` → `confirmed + paid` cuando llega la confirmación.
- Contra entrega: nace `confirmed + pay_on_delivery`; pasa a `paid` al marcar "cobrado".
- `paid` + cancelación ⇒ el pedido no queda solo `cancelled`: debe pasar por `refunded`.
- Pago `expired` o `failed` sin reintento en `____` horas ⇒ `cancelled` automático (libera stock).

**Etiqueta que ve el panel (Sesión 10)**, derivada de los dos estados:

| Badge | Regla |
|---|---|
| Pendiente de pago | `paymentStatus = pending` |
| Pagado | `paymentStatus = paid` y `orderStatus = confirmed` |
| Contra entrega | `paymentStatus = pay_on_delivery` y no entregado |
| En preparación | `orderStatus = preparing` |
| Enviado | `orderStatus = shipped` |
| Entregado | `orderStatus = delivered` |
| Cancelado | `orderStatus = cancelled` |
| Reembolsado | `paymentStatus ∈ refunded, partially_refunded` |

Quién puede cambiar cada estado del pedido (a mano):

| Transición | owner | admin | agent | viewer |
|---|---|---|---|---|
| confirmar (contra entrega / transferencia) | ✔ | ✔ | ✔ | ✘ |
| preparing → shipped → delivered | ✔ | ✔ | ✔ | ✘ |
| marcar cobrado (contra entrega) | ✔ | ✔ | ✔ | ✘ |
| cancelar | ✔ | ✔ | ✘ | ✘ |
| registrar devolución / reembolso | ✔ | ✔ | ✘ | ✘ |

### 3.4 Otros estados

| Entidad | Estados propuestos |
|---|---|
| Canal | `connected` · `needs_attention` · `disconnected` |
| Integración | `connected` · `syncing` · `sync_error` · `disconnected` |
| Plantilla de WhatsApp | `draft` · `pending_approval` · `approved` · `rejected` · `paused` |
| Miembro del equipo | `active` · `invited` · `disabled`; disponibilidad `available` · `busy` · `offline` |
| Suscripción | `trialing` · `active` · `past_due` · `canceled` · `trial_expired` · `free` (fijo, de la guía) |
| Producto (tienda) | disponibilidad `in_stock` · `low_stock` (solo con dato real) · `out_of_stock` · `backorder` |
| Checkout | `open` · `completed` · `expired` |
| Tienda (`store status`) | `draft` (en preparación) · `published` · `suspended` (por la plataforma, con motivo) |
| Dominio propio | `pending_dns` · `verified` · `failed` |

### 3.5 Acceso y onboarding (propuesta 0.2)

| Entidad / campo | Estados o regla propuesta | ✅ / cambio |
|---|---|---|
| Códigos de acceso, registro y recuperación | 6 dígitos; vencen a los 10 minutos; máximo 5 intentos; reenvío cada 30 segundos; máximo 5 envíos por correo por hora. La cuota se aplica igual a correos existentes e inexistentes | |
| Sesión de registro | Cookie `__Host-signup_session` de 15 minutos: `Secure`, `HttpOnly`, `SameSite=Lax`, `Path=/`, sin `Domain`; se consume al completar el alta correctamente. El negocio y el owner se crean al final del registro | |
| Métodos de acceso | `password` y `google` son booleanos en `/auth/me`, con `methods.identities[]` de ids opacos internos; no se puede eliminar el último método disponible | |
| Membresía y negocio activo | `/auth/me` devuelve `memberships[]` y `activeTenantId`; cambiar de negocio emite un access token nuevo | |
| Alta Google | La cuenta nueva no se crea ni inicia sesión sin consentimiento; el callback emite sesión temporal de alta. `/auth/signup/complete` exige aceptación explícita de términos | |
| Onboarding | `not_started` · `in_progress` · `completed`; `/onboarding/profile` guarda las preferencias iniciales del negocio. En v1: `country=CO`, `currency=COP`; `sells` es texto opcional de máximo 120 caracteres | |
| Cookies entre superficies | Panel y API se despliegan bajo el mismo dominio registrable; cookies `Secure`, `HttpOnly`, `SameSite=Lax`. Verificar flujo y CORS con credenciales en staging; mutaciones autenticadas por cookie requieren protección CSRF | |
| Respuestas neutrales | `/auth/otp/request`, `/auth/signup` y `/auth/forgot-password` responden igual para correos existentes e inexistentes | |

## 4. Roles y permisos por operación (`x-roles`)

Roles: **owner** (dueño, uno o más), **admin**, **agent** (asesor), **viewer** (solo lectura). La tienda es `public`.

| Operación | owner | admin | agent | viewer |
|---|---|---|---|---|
| Ver dashboard y métricas | ✔ | ✔ | ✔ (solo propias) ____ | ✔ |
| Ver conversaciones | ✔ | ✔ | ✔ | ✔ |
| Enviar mensaje, tomar, devolver, cerrar | ✔ | ✔ | ✔ | ✘ |
| Ver teléfono y correo sin máscara | ✔ | ✔ | Solo en conversaciones que atiende ____ | ✘ |
| Ver pedidos y contactos | ✔ | ✔ | ✔ | ✔ |
| Cambiar estado de pedido | ver tabla 3.3 | | | |
| Exportar CSV | ✔ | ✔ | ✘ | ✘ |
| Editar etiquetas y notas de contacto | ✔ | ✔ | ✔ | ✘ |
| Suprimir datos de un contacto | ✔ | ✔ | ✘ | ✘ |
| Ver configuración del bot | ✔ | ✔ | ✔ | ✔ |
| Guardar configuración del bot | ✔ | ✔ | ✘ | ✘ |
| Conectar / desconectar canales e integraciones | ✔ | ✔ | ✘ | ✘ |
| Ver equipo | ✔ | ✔ | ✔ | ✔ |
| Invitar, cambiar rol, eliminar miembro | ✔ | ✔ (no puede crear ni tocar owners) | ✘ | ✘ |
| Cambiar su propia disponibilidad | ✔ | ✔ | ✔ | ✘ |
| Ver configuración de la tienda (Mi tienda) | ✔ | ✔ | ✘ | ✔ |
| Editar configuración de la tienda | ✔ | ✔ | ✘ | ✘ |
| Publicar / despublicar la tienda | ✔ | ✔ | ✘ | ✘ |
| Ver plan y consumo | ✔ | ✔ | ✘ | ✘ |
| Cambiar plan, cancelar, abrir portal de facturación | ✔ | ✘ | ✘ | ✘ |
| Onboarding (ver y marcar pasos) | ✔ | ✔ | ✘ | ✘ |
| Operaciones `/store/*` | público (el negocio se resuelve por el host; host sin negocio = 404 `store_not_found`; tienda en `draft` = solo `/store/config` con su estado) | | | |

Reglas fijas: no se puede quitar al último owner; nadie cambia su propio rol; el tenant sale del token, nunca de un parámetro.

Operaciones de acceso propuestas en `api/openapi.yaml`:

| Operación | `x-roles` |
|---|---|
| `/auth/login`, `/auth/otp/request`, `/auth/otp/verify`, `/auth/signup`, `/auth/signup/verify`, `/auth/signup/complete`, `/auth/google/start`, `/auth/google/callback`, `/auth/forgot-password`, `/auth/reset-password`, `/auth/refresh` | `public` (el registro completo además exige la cookie de sesión de registro) |
| `/auth/logout`, `/auth/me`, `/auth/switch-tenant`, `/auth/password`, `/auth/google/link`, `/auth/identities/{id}` | `owner`, `admin`, `agent`, `viewer` |
| `/onboarding/profile` | `owner`, `admin` |

### Errores de acceso (propuesta 0.2)

Todos usan `{ code, message, details?, requestId }`; `requestId` debe mostrarse en el estado de error. Ningún mensaje de los flujos públicos revela si el correo tiene una cuenta.

| Código | HTTP propuesto | Significado y regla |
|---|---:|---|
| `AUTH_CODE_INVALID` | 400 | Código incorrecto o vencido; el mismo mensaje para ambos casos. |
| `AUTH_RATE_LIMITED` | 429 | Límite alcanzado; incluye `Retry-After` en segundos. |
| `CAPTCHA_FAILED` | 400 | No fue posible validar captcha. |
| `AUTH_SIGNUP_SESSION_EXPIRED` | 401 | Sesión de registro vencida o consumida. |
| `AUTH_PROVIDER_ERROR` | 502 | Error al iniciar o completar autenticación con proveedor. |
| `AUTH_LAST_METHOD` | 409 | No se puede quitar el último método de acceso. |
| `AUTH_CODE_UNAVAILABLE` | 503 (propuesto) | Presupuesto de correos agotado; incluye `Retry-After` (30 segundos propuestos) y el front ofrece contraseña o Google. |

## 5. Prueba gratuita y planes

Se completa en `docs/decisiones.md` → sección 7 (tabla del trial y mapa de entitlements). Para el contrato basta que estén definidos:
- [ ] Duración de la prueba y si hay extensión
- [ ] Qué plan se prueba y qué pasa al vencer (gratuito con límites, días de retención de datos)
- [ ] Límites por plan para `messages_month`, `channels`, `seats`, `connectors`, `ai_tokens` y funciones bloqueadas por plan
- [ ] Comportamiento al 100 % de mensajes (propuesta: el bot deja de responder automáticamente y la conversación pasa a `waiting_agent`; **nunca** se pierden mensajes entrantes)

Valores iniciales sugeridos para discutir (no son una recomendación de precio):

| Métrica | Gratuito | Pro | Business |
|---|---|---|---|
| `messages_month` | ____ | ____ | ____ |
| `channels` | 1 | ____ | ____ |
| `seats` | 1 | ____ | ____ |
| `connectors` | 0 o 1 | ____ | ____ |

## 6. Tienda: datos que hay que traer (no se suponen)

### 6.1 Catálogos reales (2 o 3 negocios distintos)
Por cada uno, un archivo (CSV, export de Shopify/Woo/Odoo o una hoja) con:
- [ ] Árbol de categorías (máximo cuántos niveles: ____)
- [ ] Atributos de producto (marca, material, medidas…) y cuáles se usan como **filtros**
- [ ] Atributos que generan **variantes** (talla, color, presentación…) y si cambian precio, imagen o stock
- [ ] Rango de precios, si hay precio anterior real y con qué regla se muestra
- [ ] Cantidad de productos, imágenes por producto y si hay texto alternativo
- [ ] Si la descripción trae HTML

### 6.2 Entrega

| Método | ¿Aplica? | Costo | Plazo | Cobertura |
|---|---|---|---|---|
| Domicilio propio (misma ciudad) | | | | |
| Transportadora nacional | | | | |
| Recoger en tienda / punto | | | | |
| Otro: ____ | | | | |

Propuesta para la cobertura: departamentos y municipios con **códigos DIVIPOLA del DANE** (`departmentCode`, `municipalityCode`), para no depender de nombres escritos a mano.

### 6.3 Pago
Usar la tabla de `docs/decisiones.md` sección 5 (tipos `hosted_redirect`, `cash_on_delivery`, `bank_transfer`, `cash_voucher`). Para cada uno: pasarela, plazo para pagar antes de vencer (`____` horas) y quién confirma.

### 6.4 Políticas comerciales (las redacta el negocio y las valida el asesor legal)
- [ ] Envíos · [ ] Devoluciones · [ ] Garantía · [ ] Retracto (procedimiento y plazos vigentes desde la fuente oficial) · [ ] Reversión de pagos · [ ] Datos del vendedor (razón social, NIT, dirección, atención/PQR) · [ ] Aviso de privacidad y autorización de datos

## 7. Validación del contrato

| Rol | Persona | Qué revisa | Firma (fecha) |
|---|---|---|---|
| Negocio | ____ | Estados, transiciones, nombres de campos que verá el equipo, roles y permisos, reglas del trial | |
| Técnica (backend) | ____ | Convenciones, paginación, errores, idempotencia, seguridad, que se pueda implementar en Node.js + MongoDB | |
| Legal | ____ | Políticas, datos del vendedor, privacidad, retracto | |

Regla después de "0.1 acordada": todo cambio al contrato se hace por PR que modifica `api/openapi.yaml` y la versión; los cambios que rompen compatibilidad (renombrar o quitar campos, cambiar enumeraciones) requieren aprobación de negocio y técnica.

---

## Bloque para pegar en el prompt de la Sesión 5

Reemplaza la línea `Estados y reglas de negocio confirmados por la gente: <pega aquí>.` por:

```
Estados y reglas de negocio confirmados por la gente: lee docs/contrato-insumos.md (validado por
negocio y técnica) y úsalo como fuente de verdad para convenciones, dinero y zona horaria, estados y
transiciones, permisos por operación (x-roles), datos de la tienda y políticas. Lee también las
secciones 5 y 7 de docs/decisiones.md (pagos y trial) y los catálogos de ejemplo en <ruta>.
Si algo del contrato no está definido ahí, NO lo inventes: márcalo como decisión abierta y pregúntame.
```
